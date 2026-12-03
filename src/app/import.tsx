import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, View } from 'react-native'
import type { RecordTotals } from '../core/recordTotals'
import { findBackupGist, readGist } from '../core/gist'
import { dbReady } from '../db/client'
import { currentRecords } from '../state/store'
import { isBackupRunning, restoreFile } from '../state/backups'
import { cloudRestoreAccount, isCloudBusy } from '../state/cloudSync'
import type { GistLink } from '../db/backupState'
import { pickOpenSession, settingValue } from '../core/readModel'
import { MESSAGE_MISMATCH, runImport, type ImportResult } from '../db/runImport'
import { getGistToken, setGistToken } from '../platform/secureToken'
import { Banner, Button, Collapsible, ListRow, Screen, Section, Text, TextField, useTheme } from '../ui'

// 문구 A
const INTRO = '이왜들 Gist 백업을 읽어 이 기기에 넣습니다. 토큰은 gist 권한만 있으면 되고, 이 기기의 키체인에만 저장됩니다.'

const confirmReplace = (label: string) =>
  new Promise<boolean>((resolve) => {
    Alert.alert('이 기기의 기록을 교체할까요?', `Gist 백업(${label})으로 이 기기의 기록을 모두 교체합니다.${cloudRestoreAccount() ? ' 동기화하면 계정의 기록도 바뀝니다.' : ''}`, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: '교체', style: 'destructive', onPress: () => resolve(true) },
    ], { onDismiss: () => resolve(false) })
  })

const kg = (n: number) => `${n.toFixed(1)} kg`

function ResultRows({ result }: { result: Extract<ImportResult, { kind: 'result' }> }) {
  const t = useTheme()
  const { before, after } = result
  const lines: { name: string; want: number; got: number; show: (n: number) => string }[] = [
    { name: '세션', want: before.sessions, got: after.sessions, show: String },
    { name: '세트', want: before.sets, got: after.sets, show: String },
    { name: '총 볼륨', want: before.volumeKg, got: after.volumeKg, show: kg },
    { name: '식단 일수', want: before.dietDays, got: after.dietDays, show: String },
  ]
  const counts: [string, keyof RecordTotals][] = [['루틴', 'routines'], ['종목', 'exercises'], ['설정', 'settings'], ['종목 메모', 'exerciseNotes'], ['식단 플랜', 'dietPlans']]
  return (
    <>
      <Section>
        {lines.map((l) => {
          const same = Object.is(l.want, l.got)
          return <ListRow key={l.name} title={l.name} value={`${l.show(l.want)} · ${l.show(l.got)} ${same ? '✓' : '✗'}`} valueTone={same ? 'success' : 'error'} divider={l !== lines[lines.length - 1]} />
        })}
      </Section>
      <Text variant="footnote" tone={result.digestMatch ? 'success' : 'error'} style={{ paddingHorizontal: t.space[4] }}>
        {result.digestMatch ? '내용 지문 일치 ✓' : '내용 지문 불일치 ✗'} · 백업 {result.exportedAtLabel} 기준
      </Text>
      <Section>
        <Collapsible title="테이블별 행 수">
          {counts.map(([name, key], i) => (
            <ListRow key={key} title={name} value={`${before[key]} · ${after[key]}`} divider={i < counts.length - 1} />
          ))}
        </Collapsible>
      </Section>
    </>
  )
}

export default function ImportScreen() {
  const router = useRouter()
  const t = useTheme()
  const [secret, setSecret] = useState('')
  const [saved, setSaved] = useState(false)
  const [changing, setChanging] = useState(false)
  const [running, setRunning] = useState(false)
  const [step, setStep] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  useEffect(() => {
    getGistToken().then((v) => setSaved(!!v), () => setSaved(false))
  }, [])

  const showInput = !saved || changing
  const canRun = !running && (!showInput || secret.trim() !== '' || (saved && !changing))

  async function start() {
    if (isBackupRunning() || isCloudBusy() || pickOpenSession(currentRecords()?.sessions ?? [])) {
      Alert.alert('운동이나 백업을 마친 뒤 가져올 수 있습니다.')
      return
    }
    setResult(null)
    await dbReady
    let link: GistLink | undefined
    const outcome = await runImport({
      input: showInput ? secret : '',
      getStoredToken: getGistToken,
      saveToken: setGistToken,
      findBackupGist: async (token) => {
        const settings = currentRecords()?.settings ?? []
        const known = showInput ? null : settingValue<GistLink | null>(settings, 'nativeGistSync', null)
        return known ? { id: known.id, updatedAt: known.updatedAt } : findBackupGist(token)
      },
      readGist: async (token, id) => {
        const result = await readGist(token, id)
        link = { id: result.info.gistId, updatedAt: result.info.updatedAt, version: result.info.version }
        return result
      },
      sessionCount: () => {
        const tables = currentRecords()
        return Number(Boolean(cloudRestoreAccount())) + (tables?.sessions.length ?? 0) + (tables?.dietDays.length ?? 0) + (tables?.routines.length ?? 0)
      },
      confirmReplace,
      importBackup: (file) => restoreFile(file, link),
      yieldFrame: () => new Promise<void>((r) => requestAnimationFrame(() => r())),
      setStep,
      setRunning,
    })
    setResult(outcome)
    if (outcome.kind === 'result' || outcome.kind === 'cancelled') {
      setSecret('')
      setChanging(false)
      if (outcome.kind === 'result') setSaved(!!(await getGistToken().catch(() => null)))
    }
  }

  return (
    <Screen>
      <Section title="GitHub 토큰">
        {showInput ? (
          <View style={{ padding: t.space[3] }}>
            <TextField
              value={secret}
              onChangeText={setSecret}
              placeholder="토큰 붙여 넣기"
              secureTextEntry
              accessibilityLabel="GitHub 토큰"
              autoCorrect={false}
              autoCapitalize="none"
              spellCheck={false}
              editable={!running}
            />
          </View>
        ) : (
          <>
            <ListRow title="토큰 저장됨" divider={false} />
            <Button title="바꾸기" variant="plain" onPress={() => setChanging(true)} />
          </>
        )}
      </Section>
      <Text variant="footnote" tone="secondary">
        {INTRO}
      </Text>
      <Button title={running ? '가져오는 중…' : '가져오기'} onPress={start} disabled={!canRun} />
      {running ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space[2] }}>
          <ActivityIndicator />
          <Text variant="footnote" tone="secondary">
            {step}
          </Text>
        </View>
      ) : null}
      {result?.kind === 'failed' ? <Banner tone="error" title={result.title} message={result.message} /> : null}
      {result?.kind === 'result' && result.mismatch ? <Banner tone="warning" title={MESSAGE_MISMATCH} /> : null}
      {result?.kind === 'result' ? <ResultRows result={result} /> : null}
      {result?.kind === 'result' && !result.mismatch ? <Button title="닫기" variant="secondary" onPress={() => router.back()} /> : null}
    </Screen>
  )
}
