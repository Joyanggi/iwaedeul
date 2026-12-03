import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Switch, View } from 'react-native'
import { makeBackup, parseBackup, type BackupFile } from '../../core/backup'
import { addDays, parseDateStr, todayLocal, toDateStr } from '../../core/dates'
import { formatPlanLabel } from '../../core/diet'
import { exportMarkdown } from '../../core/exportMarkdown'
import { verifyToken } from '../../core/gist'
import { phaseReadiness } from '../../core/phaseReadiness'
import { buildDietData, pickActiveRoutine, pickOpenSession, settingValue } from '../../core/readModel'
import { A_ECCENTRIC_OPTIONS, COUNT_IN_OPTIONS, DEFAULT_A_ECCENTRIC, DEFAULT_COUNT_IN_SEC } from '../../core/tempo'
import type { DietPlan, Phase } from '../../core/types'
import { validateDietPlan } from '../../core/validateDietPlan'
import { newId } from '../../platform/id'
import { clearGistToken, getGistToken, setGistToken } from '../../platform/secureToken'
import { shareTextFile } from '../../platform/workoutDevice'
import { backUpNow, isBackupRunning, restoreFile, useBackupStatus } from '../../state/backups'
import { AccountPanel } from '../../settings/AccountPanel'
import { cloudRestoreAccount, isCloudBusy, useCloudStatus } from '../../state/cloudSync'
import { currentRecords, saveDietPlan, saveSetting, useRecords } from '../../state/store'
import { Button, Collapsible, Divider, ListRow, Screen, Section, Segmented, Text, TextField, useTheme } from '../../ui'
import { LabeledField } from '../../ui/Fields'
import { JsonInput } from '../../ui/JsonInput'
import { Panel } from '../../ui/Panel'
import type { ThemePreference } from '../../ui/theme'

const themeChoices = ['system', 'light', 'dark'] as const
const volumes = ['normal', 'loud', 'max'] as const

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toDateStr(parseDateStr(value)) === value
}

export default function SettingsScreen() {
  const router = useRouter()
  const t = useTheme()
  const { tables } = useRecords()
  const backup = useBackupStatus()
  const cloud = useCloudStatus()
  const [token, setToken] = useState('')
  const [savingToken, setSavingToken] = useState(false)
  const [tokenStatus, setTokenStatus] = useState('')
  const [bodyWeight, setBodyWeight] = useState<string | null>(null)
  const [from, setFrom] = useState(() => addDays(todayLocal(), -27))
  const [to, setTo] = useState(todayLocal)
  const [stagedBackup, setStagedBackup] = useState<BackupFile | null>(null)
  const [stagedPlans, setStagedPlans] = useState<DietPlan[]>([])
  if (!tables) return <Screen title="설정"><Text>설정을 여는 중입니다.</Text></Screen>
  const all = tables
  const { settings, sessions } = tables
  const routine = pickActiveRoutine(tables.routines, settingValue<string | null>(settings, 'activeRoutineId', null))
  const phase = settingValue<Phase>(settings, 'currentPhase', 0)
  const readiness = routine ? phaseReadiness(sessions, routine, phase, todayLocal()) : undefined
  const theme = settingValue<ThemePreference>(settings, 'themePreference', 'system')
  const usesTempo = settingValue(settings, 'tempoGuide', false)
  const ignoresSilent = settingValue(settings, 'ignoreSilent', false)
  const gistAuto = settingValue(settings, 'gistAutoBackup', false)
  const blocked = Boolean(pickOpenSession(sessions)) || backup.kind === 'running' || cloud.busy
  const lastGistAt = settingValue<string | null>(settings, 'lastBackupAt', null)

  function set(key: string, value: unknown) {
    try { saveSetting(key, value) } catch { Alert.alert('설정을 저장하지 못했습니다.') }
  }

  function share(name: string, content: string) {
    void shareTextFile(name, content).catch(() => Alert.alert('파일을 공유하지 못했습니다.'))
  }

  async function storeToken() {
    const trimmed = token.trim()
    if (savingToken || !trimmed) return
    setSavingToken(true)
    try {
      const account = await verifyToken(trimmed)
      if (account.hasGistScope === false) { setTokenStatus('gist 권한을 가진 토큰을 입력해 주세요.'); return }
      const previous = await getGistToken()
      await setGistToken(trimmed)
      if (previous !== trimmed) set('nativeGistSync', null)
      setToken('')
      setTokenStatus(`${account.login} 계정 토큰을 저장했습니다.`)
    } catch {
      setTokenStatus('토큰을 확인하지 못했습니다. 연결 상태와 gist 권한을 확인해 주세요.')
    } finally { setSavingToken(false) }
  }

  function stageBackup(text: string) {
    setStagedBackup(null)
    const parsed = parseBackup(text)
    if ('problems' in parsed) { Alert.alert('백업 파일을 확인해 주세요.', parsed.problems.slice(0, 4).join('\n')); return }
    setStagedBackup(parsed.file)
  }

  function applyBackup() {
    if (!stagedBackup || blocked || isBackupRunning() || isCloudBusy()) return
    Alert.alert('이 기기의 기록을 복원할까요?', `선택한 백업의 세션·식단·루틴·설정으로 기기의 기록 전체를 교체합니다.${cloudRestoreAccount() ? ' 동기화하면 계정의 기록도 바뀝니다.' : ''}`, [
      { text: '취소', style: 'cancel' },
      { text: '교체', style: 'destructive', onPress: () => {
        try {
          const result = restoreFile(stagedBackup)
          if (!result.ok) { Alert.alert('복원 실패', '기존 기록을 유지했습니다.'); return }
          setStagedBackup(null)
          const { before, after } = result
          Alert.alert('복원 완료', [
            '백업 → 복원 결과',
            `세션 ${before.sessions}건 → ${after.sessions}건`,
            `세트 ${before.sets}개 → ${after.sets}개`,
            `총 볼륨 ${before.volumeKg.toFixed(1)}kg → ${after.volumeKg.toFixed(1)}kg`,
            `식단 ${before.dietDays}일 → ${after.dietDays}일`,
            '내용 지문 일치 ✓',
          ].join('\n'))
        } catch { Alert.alert('복원할 수 없습니다. 앱이 사용하는 기록 상태를 확인해 주세요.') }
      } },
    ])
  }

  function stagePlans(text: string) {
    setStagedPlans([])
    try {
      const value = JSON.parse(text) as DietPlan | DietPlan[] | { plans: DietPlan[] }
      const list = Array.isArray(value) ? value : value && 'plans' in value ? value.plans : [value]
      if (!Array.isArray(list) || !list.length || list.some((p) => !p || !p.name)) throw new Error('식단 플랜 파일 형식을 확인해 주세요.')
      const errors = list.flatMap((p) => validateDietPlan(p).map((error) => `${p.name} · ${error}`))
      if (errors.length) throw new Error(errors.slice(0, 8).join('\n'))
      setStagedPlans(list)
    } catch (e) { Alert.alert('식단 플랜을 열지 못했습니다.', e instanceof Error ? e.message : undefined) }
  }

  function applyPlans() {
    try {
      const ids = new Set((currentRecords() ?? all).dietPlans.map((p) => p.id))
      const plans = stagedPlans.map((p) => {
        const id = ids.has(p.id) ? `${p.id}-${newId()}` : p.id
        ids.add(id)
        return { ...p, id, kcalLabel: formatPlanLabel(p), isDefault: false }
      })
      saveDietPlan(plans)
      setStagedPlans([])
    } catch { Alert.alert('식단 플랜을 저장하지 못했습니다.') }
  }

  function markdown() {
    if (!routine || !isDate(from) || !isDate(to) || from > to) return
    const latest = currentRecords() ?? all
    const catalog = new Map(latest.exercises.map((e) => [e.id, e]))
    const diet = buildDietData({ plans: latest.dietPlans, rawDays: latest.dietDays, settings: latest.settings, sessions: latest.sessions })
    const chunks = latest.routines.flatMap((r) => {
      const inRange = latest.sessions.filter((s) => s.routineId === r.id && s.date >= from && s.date <= to)
      if (inRange.length === 0 && r.id !== routine.id) return []
      return [exportMarkdown({ sessions: inRange, routine: r, catalog, phase, range: { from, to }, exerciseSettings: latest.exerciseNotes,
        dietPlans: r.id === routine.id ? diet.plans : undefined, dietDays: r.id === routine.id ? diet.days : undefined })]
    })
    share(`iwaedeul-${from}-${to}.md`, chunks.join('\n\n'))
  }

  const toggle = (label: string, value: boolean, onValueChange: (next: boolean) => void, divider = true) => (
    <ListRow title={label} divider={divider} control={<Switch accessibilityLabel={label}
      value={value} onValueChange={onValueChange} trackColor={{ true: t.colors.accent }} />} />
  )

  return <Screen title="설정">
    <Section title="화면">
      <Panel>
        <Segmented label="화면 테마" values={['시스템', '라이트', '다크']} selectedIndex={Math.max(0, themeChoices.indexOf(theme))}
          onChange={(i) => { if (themeChoices[i]) set('themePreference', themeChoices[i]) }} />
      </Panel>
    </Section>
    <Section title="운동 신호">
      {toggle('템포 가이드', usesTempo, (v) => set('tempoGuide', v))}
      <Panel>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>템포 준비 시간</Text>
          <Segmented label="템포 준비 시간" values={COUNT_IN_OPTIONS.map((s) => `${s}초`)} selectedIndex={COUNT_IN_OPTIONS.findIndex((s) => s === settingValue<number>(settings, 'tempoCountInSec', DEFAULT_COUNT_IN_SEC))}
            onChange={(i) => { if (COUNT_IN_OPTIONS[i]) set('tempoCountInSec', COUNT_IN_OPTIONS[i]) }} />
        </View>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>A그룹 이완 시간</Text>
          <Segmented label="A그룹 이완 시간" values={A_ECCENTRIC_OPTIONS.map((s) => `${s}초`)} selectedIndex={A_ECCENTRIC_OPTIONS.findIndex((s) => s === settingValue<number>(settings, 'aEccentricSec', DEFAULT_A_ECCENTRIC))}
            onChange={(i) => { if (A_ECCENTRIC_OPTIONS[i]) set('aEccentricSec', A_ECCENTRIC_OPTIONS[i]) }} />
        </View>
        <View style={{ gap: t.space[1] }}>
          <Text variant="footnote" tone="secondary" strong>운동 신호 볼륨</Text>
          <Segmented label="운동 신호 볼륨" values={['기본', '크게', '최대']} selectedIndex={volumes.findIndex((s) => s === settingValue<string>(settings, 'soundVolume', 'normal'))}
            onChange={(i) => { if (volumes[i]) set('soundVolume', volumes[i]) }} />
        </View>
      </Panel>
      <Divider />
      {toggle('무음에서 운동 신호 재생', ignoresSilent, (v) => set('ignoreSilent', v), false)}
    </Section>
    {routine && <Section title="운동 설정"><Panel>
      <ListRow title={routine.name} value={`Phase ${phase}`} onPress={() => router.push('/routines')} />
      {readiness && <Collapsible title="Phase 조건">
        {readiness.checks.map((c) => <ListRow key={c.label} title={c.label} description={c.detail} value={c.met ? '✓' : '○'} />)}
      </Collapsible>}
      {readiness?.to !== null && readiness?.to !== undefined && <Button title={`Phase ${readiness.to}(으)로 전환`} variant="secondary" disabled={blocked || !readiness.allMet} onPress={() => {
        const next = readiness.to
        if (next === null) return
        Alert.alert(`Phase ${next}(으)로 전환할까요?`, undefined, [
          { text: '취소', style: 'cancel' },
          { text: '전환', onPress: () => {
            set('currentPhase', next)
            set('phaseChangedAt', { ...settingValue(settings, 'phaseChangedAt', {}), [next]: new Date().toISOString() })
          } },
        ])
      }} />}
      <LabeledField label="체중(kg, 보조 무게 계산용)" numeric value={bodyWeight ?? (settingValue<number | null>(settings, 'bodyWeightKg', null)?.toString() ?? '')} onChange={setBodyWeight} />
      {bodyWeight !== null && <Button title="체중 저장" variant="secondary" disabled={bodyWeight.trim() !== '' && !(Number(bodyWeight.replace(',', '.')) > 0 && Number(bodyWeight.replace(',', '.')) <= 500)}
        onPress={() => { set('bodyWeightKg', bodyWeight.trim() ? Number(bodyWeight.replace(',', '.')) : null); setBodyWeight(null) }} />}
    </Panel></Section>}
    <AccountPanel />
    <Section title="Gist 백업">
      {toggle('운동·식단 자동 백업', gistAuto, (v) => set('gistAutoBackup', v))}
      <Panel>
      {lastGistAt && <Text variant="footnote" tone="secondary">마지막 업로드 {lastGistAt.slice(0, 10)}</Text>}
      <Button title="Gist에서 가져오기" variant="secondary" disabled={blocked} onPress={() => router.push('/import')} />
      <Button title="지금 Gist 백업" disabled={blocked || savingToken} onPress={() => { void backUpNow() }} />
      {backup.message && <Text tone={backup.kind === 'error' || backup.kind === 'conflict' ? 'error' : 'secondary'}>{backup.message}</Text>}
      {(backup.kind === 'conflict' || backup.kind === 'error') && <Button title="별도 Gist에 백업" variant="secondary" disabled={blocked} onPress={() => {
        Alert.alert('별도의 Gist에 백업할까요?', '현재 기기 기록으로 새 백업을 만들고 이후 백업을 여기에 연결합니다.', [
          { text: '취소', style: 'cancel' }, { text: '새 Gist에 백업', onPress: () => { void backUpNow(true) } },
        ])
      }} />}
      <Collapsible title="Gist 토큰 관리"><Panel>
        <TextField accessibilityLabel="Gist 토큰" placeholder="gist 권한 토큰" secureTextEntry autoCapitalize="none" autoComplete="off" textContentType="none" value={token} onChangeText={setToken} />
        <Button title={savingToken ? '토큰 확인 중…' : '토큰 확인 후 저장'} disabled={!token.trim() || savingToken || backup.kind === 'running'} onPress={() => { void storeToken() }} />
        {tokenStatus && <Text variant="footnote">{tokenStatus}</Text>}
        <Button title="저장된 토큰 제거" variant="destructive" disabled={savingToken || backup.kind === 'running'} onPress={() => {
          Alert.alert('저장된 토큰을 제거할까요?', undefined, [
            { text: '취소', style: 'cancel' },
            { text: '제거', style: 'destructive', onPress: () => {
              void clearGistToken().then(() => {
                set('gistAutoBackup', false)
                set('nativeGistSync', null)
                setTokenStatus('저장된 토큰을 제거했습니다.')
              }, () => setTokenStatus('토큰을 제거하지 못했습니다.'))
            } },
          ])
        }} />
      </Panel></Collapsible>
    </Panel></Section>
    <Section title="데이터 파일"><Panel>
      <Button title="전체 백업 JSON 내보내기" variant="secondary" onPress={() => share('workout-tracker-backup.json', JSON.stringify(makeBackup(currentRecords() ?? all), null, 2))} />
      <JsonInput title="전체 백업 JSON 복원" onLoad={stageBackup} />
      {stagedBackup && <>
        <Text>{stagedBackup.exportedAt.slice(0, 10)} · 세션 {stagedBackup.sessions.length}건 · 식단 {stagedBackup.dietDays?.length ?? 0}일</Text>
        <Button title="확인 후 복원" disabled={blocked} onPress={applyBackup} />
        <Button title="취소" variant="plain" onPress={() => setStagedBackup(null)} />
      </>}
      <Collapsible title="운동·식단 Markdown 내보내기"><Panel>
        <LabeledField label="시작일(YYYY-MM-DD)" value={from} onChange={setFrom} />
        <LabeledField label="종료일(YYYY-MM-DD)" value={to} onChange={setTo} />
        <Button title="Markdown 공유" disabled={!routine || !isDate(from) || !isDate(to) || from > to} onPress={markdown} />
      </Panel></Collapsible>
    </Panel></Section>
    <Section title="식단 플랜 JSON"><Panel>
      <Button title="식단 플랜 내보내기" variant="secondary" onPress={() => share('diet-plans.json', JSON.stringify({ plans: all.dietPlans }, null, 2))} />
      <JsonInput title="식단 플랜 가져오기" onLoad={stagePlans} />
      {stagedPlans.length > 0 && <>
        <Text>{stagedPlans.map((p) => p.name).join(' · ')}</Text>
        <Button title="식단 플랜 추가" onPress={applyPlans} />
        <Button title="취소" variant="plain" onPress={() => setStagedPlans([])} />
      </>}
    </Panel></Section>
  </Screen>
}
