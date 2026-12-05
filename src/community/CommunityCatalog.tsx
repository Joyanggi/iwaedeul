import { useEffect, useState } from 'react'
import { Alert, Keyboard, Linking, View } from 'react-native'
import type { MealFood } from '../core/mealPresets'
import { publicFoodPortion } from '../core/publicFood'
import { newId } from '../platform/id'
import { communityRequest, useCloudStatus } from '../state/cloudSync'
import { Button, Collapsible, LabeledField, ListRow, Panel, Segmented, Text, TextField, useTheme } from '../ui'

type Kind = 'food' | 'exercise'
type Entry = {
  id: string; name: string; nickname: string; author_id: string; mine: boolean; starred: boolean; stars: number
  muscle: string | null; basis: number | null; unit: 'g' | 'mL' | null
  kcal: number | null; protein: number | null; carbs: number | null; fat: number | null
}
type Comment = { id: string; body: string; nickname: string; author_id: string; mine: boolean }
type Draft = { id: string; name: string; muscle: string; basis: string; unit: 'g' | 'mL'; kcal: string; protein: string; carbs: string; fat: string }
type Profile = { nickname: string | null; blocked: { id: string; nickname: string }[] }
const filters = ['all', 'starred', 'mine'] as const
const failure = '사용자 등록 목록에 연결할 수 없어요.'
const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL
const supportPage = 'https://github.com/Joyanggi/iwaedeul/issues'
const nutrientFields = [
  ['kcal', '칼로리 (kcal)'], ['protein', '단백질 (g)'], ['carbs', '탄수화물 (g)'], ['fat', '지방 (g)'],
] as const

const numeric = (value: string) => /^\d+(?:[.,]\d+)?$/.test(value.trim()) ? Number(value.trim().replace(',', '.')) : NaN
const blank = (name = ''): Draft => ({ id: newId(), name, muscle: '', basis: '100', unit: 'g', kcal: '', protein: '', carbs: '', fat: '' })
const catalogList = <T,>(rows: unknown): T[] => {
  if (!Array.isArray(rows)) throw new Error(failure)
  return rows as T[]
}

export function CommunityCatalog(props: {
  kind: Kind
  addFood?: (food: MealFood) => void
  onExercise?: (exercise: { id: string; name: string; muscle: string }) => void
  initial?: Pick<MealFood, 'name' | 'qty' | 'kcal' | 'proteinG' | 'carbsG' | 'fatG'> | { name: string; muscle: string }
  close?: () => void
}) {
  const cloud = useCloudStatus()
  if (cloud.status.kind !== 'active') return <Panel>
    <Text strong>로그인하고 함께 쓰는 목록</Text>
    <Text variant="footnote" tone="secondary">설정에서 로그인하면 사용자 등록과 즐겨찾기를 이용할 수 있어요.</Text>
    {props.close && <Button title="돌아가기" variant="plain" onPress={props.close} />}
  </Panel>
  return <CommunityContent key={cloud.status.email} {...props} />
}

function CommunityContent({ kind, addFood, onExercise, initial, close }: Parameters<typeof CommunityCatalog>[0]) {
  const t = useTheme()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(0)
  const [revision, setRevision] = useState(0)
  const [results, setResults] = useState<{ key: string; entries?: Entry[] }>()
  const [detail, setDetail] = useState<Entry>()
  const [comments, setComments] = useState<Comment[]>()
  const [commentsFailed, setCommentsFailed] = useState(false)
  const [nickname, setNickname] = useState('')
  const [body, setBody] = useState('')
  const [commentId, setCommentId] = useState(newId)
  const [draft, setDraft] = useState<Draft | undefined>(() => {
    if (!initial) return undefined
    const fresh = blank(initial.name)
    if ('muscle' in initial) return { ...fresh, muscle: initial.muscle }
    const basis = /^(\d+(?:[.,]\d+)?)\s*(g|ml)$/i.exec(initial.qty.trim())
    if (!basis) return fresh
    return { ...fresh, basis: basis[1], unit: basis[2].toLowerCase() === 'ml' ? 'mL' : 'g',
      kcal: String(initial.kcal ?? ''), protein: String(initial.proteinG ?? ''),
      carbs: String(initial.carbsG ?? ''), fat: String(initial.fatG ?? '') }
  })
  const [blocked, setBlocked] = useState<Profile['blocked']>([])
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const requestKey = JSON.stringify([kind, query.trim(), filter, revision])
  const active = results?.key === requestKey ? results : undefined
  const selectedId = detail?.id

  useEffect(() => {
    let active = true
    const timeout = setTimeout(() => {
      void communityRequest('list', { p_kind: kind, p_query: query.trim(), p_filter: filters[filter] })
        .then((value) => {
          if (active) setResults({ key: requestKey, entries: catalogList<Entry>(value) })
        }).catch(() => { if (active) setResults({ key: requestKey }) })
    }, 160)
    return () => { active = false; clearTimeout(timeout) }
  }, [kind, query, filter, requestKey])

  useEffect(() => {
    if (!selectedId) return
    let active = true
    void communityRequest('comments', { p_entry: selectedId })
      .then((value) => {
        if (active) { setComments(catalogList<Comment>(value)); setCommentsFailed(false) }
      }).catch(() => { if (active) setCommentsFailed(true) })
    return () => { active = false }
  }, [selectedId, revision])

  useEffect(() => {
    let active = true
    void communityRequest('profile', {}).then((profile) => {
      if (!active || typeof profile !== 'object' || !profile || !('blocked' in profile) || !Array.isArray(profile.blocked)) return
      const { nickname, blocked } = profile as Profile
      setNickname((value) => value || nickname || '')
      setBlocked(blocked)
    }).catch(() => {})
    return () => { active = false }
  }, [revision])

  async function run(action: () => Promise<unknown>, onSuccess?: () => void) {
    if (busy) return
    setBusy(true)
    try {
      await action()
      onSuccess?.()
      setRevision((previous) => previous + 1)
    } catch (error) {
      const message = error instanceof Error && 'kind' in error && error.kind === 'auth'
        ? '설정에서 다시 로그인해 주세요.'
        : '연결 상태와 입력 내용을 확인해 주세요. 링크나 연락처가 들어간 글은 게시할 수 없어요.'
      Alert.alert('요청을 처리하지 못했어요', message)
    } finally { setBusy(false) }
  }

  function action(name: string, target: string, entry?: string) {
    return communityRequest('action', {
      p_action: name, p_target: target, p_entry: entry ?? null,
      p_nickname: name === 'comment' ? nickname.trim() : null, p_body: name === 'comment' ? body.trim() : null,
    })
  }

  function star(item: Entry) {
    void run(() => action(item.starred ? 'unstar' : 'star', item.id), () => {
      if (detail?.id === item.id) setDetail({ ...item, starred: !item.starred, stars: item.stars + (item.starred ? -1 : 1) })
    })
  }

  function moderation(item: Entry | Comment, entry?: string) {
    const isComment = Boolean(entry)
    if (item.mine) {
      Alert.alert(isComment ? '댓글을 삭제할까요?' : '공유를 취소할까요?', undefined, [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => void run(
          () => action(isComment ? 'delete_comment' : 'delete_entry', item.id, entry),
          isComment ? undefined : () => setDetail(undefined),
        ) },
      ])
      return
    }
    Alert.alert(item.nickname, undefined, [
      { text: '취소', style: 'cancel' },
      { text: '신고', onPress: () => void run(() => action(isComment ? 'report_comment' : 'report_entry', item.id, entry),
        isComment ? undefined : () => setDetail(undefined)) },
      { text: '이 사용자 숨기기', style: 'destructive', onPress: () => void run(
        () => action('block', item.author_id), () => setDetail(undefined),
      ) },
    ])
  }

  if (draft) {
    const patch = (part: Partial<Draft>) => setDraft({ ...draft, ...part })
    const basis = numeric(draft.basis)
    const macro = (key: typeof nutrientFields[number][0]) => draft[key].trim() ? numeric(draft[key]) : null
    const values = nutrientFields.map(([key]) => macro(key))
    const valid = Boolean(nickname.trim() && draft.name.trim()) && (kind === 'exercise' ? Boolean(draft.muscle.trim())
      : basis > 0 && basis <= 10000 && values.some((value) => value !== null) &&
        values.every((value, i) => value === null || (value >= 0 && value <= (i === 0 ? 100000 : 10000))))
    return <Panel>
      <Text variant="title3" strong>{kind === 'food' ? '음식 공유' : '운동 공유'}</Text>
      <Text variant="footnote" tone="secondary">이 항목과 닉네임이 다른 로그인 사용자에게 보여요.</Text>
      <TextField accessibilityLabel="공개 닉네임" placeholder="공개 닉네임" value={nickname} onChangeText={setNickname} maxLength={20} />
      <TextField accessibilityLabel="이름" placeholder={kind === 'food' ? '음식 이름' : '운동 이름'} value={draft.name} onChangeText={(name) => patch({ name })} maxLength={80} />
      {kind === 'exercise'
        ? <TextField accessibilityLabel="주 부위" placeholder="주 부위" value={draft.muscle} onChangeText={(muscle) => patch({ muscle })} maxLength={30} />
        : <>
          <Segmented label="분량 단위" values={['g', 'mL']} selectedIndex={draft.unit === 'g' ? 0 : 1}
            onChange={(index) => patch({ unit: index === 0 ? 'g' : 'mL' })} />
          <LabeledField label={`영양 정보 기준량 (${draft.unit})`} numeric value={draft.basis} onChange={(value) => patch({ basis: value })} />
          {nutrientFields.map(([key, label]) =>
            <LabeledField key={key} label={label} numeric value={draft[key]} onChange={(value) => patch({ [key]: value })} />)}
        </>}
      <Button title="사용자 목록에 공개" disabled={!valid || busy} onPress={() => {
        Keyboard.dismiss()
        void run(() => communityRequest('publish', {
          p_id: draft.id, p_kind: kind, p_name: draft.name, p_nickname: nickname.trim(),
          p_muscle: kind === 'exercise' ? draft.muscle : null,
          p_basis: kind === 'food' ? basis : null, p_unit: kind === 'food' ? draft.unit : null,
          p_kcal: kind === 'food' ? macro('kcal') : null, p_protein: kind === 'food' ? macro('protein') : null,
          p_carbs: kind === 'food' ? macro('carbs') : null, p_fat: kind === 'food' ? macro('fat') : null,
        }), () => {
          if (close) { close(); Alert.alert('사용자 목록에 공개했어요.'); return }
          setDraft(undefined); setQuery(''); setFilter(2)
        })
      }} />
      <Button title="취소" disabled={busy} variant="plain" onPress={() => close ? close() : setDraft(undefined)} />
    </Panel>
  }

  if (detail) {
    const portion = detail.basis && detail.unit ? publicFoodPortion({
      id: detail.id, name: detail.name, brand: '', basis: detail.basis, unit: detail.unit, source: '사용자 등록',
      packaged: 0, packageSize: null, serving: null, sourceUrl: null,
      kcal: detail.kcal, proteinG: detail.protein, carbsG: detail.carbs, fatG: detail.fat,
    }, amount) : null
    return <>
      <Button title="사용자 목록" icon="previous" variant="plain" disabled={busy} onPress={() => setDetail(undefined)} />
      <Panel>
        <Text variant="title3" strong>{detail.name}</Text>
        <ListRow title={detail.nickname} description={detail.muscle ?? (detail.unit ? `기준량 ${detail.basis} ${detail.unit}` : undefined)}
          value={`★ ${detail.stars}`} divider={false}
          control={<Button title="등록 항목 옵션" icon="more" iconOnly variant="plain" disabled={busy} onPress={() => moderation(detail)} />} />
        {!detail.mine && <Button title={detail.starred ? '즐겨찾기 해제' : '즐겨찾기'} variant="secondary" icon={detail.starred ? 'starFill' : 'star'}
          disabled={busy} onPress={() => star(detail)} />}
        {detail.unit && addFood && <>
          <LabeledField label={`먹은 양 (${detail.unit})`} value={amount} onChange={setAmount} numeric />
          {portion && <Text variant="footnote" tone="secondary">{[
            portion.kcal === undefined ? null : `${portion.kcal} kcal`,
            portion.proteinG === undefined ? null : `단백질 ${portion.proteinG} g`,
            portion.carbsG === undefined ? null : `탄수화물 ${portion.carbsG} g`,
            portion.fatG === undefined ? null : `지방 ${portion.fatG} g`,
          ].filter(Boolean).join(' · ')}</Text>}
          <Button title="끼니에 담기" icon="add" disabled={!portion || busy} onPress={() => {
            if (portion) { Keyboard.dismiss(); addFood(portion); setDetail(undefined) }
          }} />
        </>}
        {detail.muscle && onExercise && <Button title="이 운동 사용" icon="add" disabled={busy} onPress={() => {
          if (detail.muscle) onExercise({ id: detail.id, name: detail.name, muscle: detail.muscle })
        }} />}
      </Panel>
      <Panel>
        <Text strong>댓글</Text>
        {commentsFailed ? <Button title="댓글 다시 불러오기" variant="secondary" onPress={() => setRevision((value) => value + 1)} />
          : comments?.length ? comments.map((comment) => <ListRow key={comment.id} title={comment.nickname} description={comment.body}
            control={<Button title={`${comment.nickname} 댓글 옵션`} icon="more" iconOnly variant="plain" disabled={busy}
              onPress={() => moderation(comment, detail.id)} />} />)
            : <Text tone="secondary" variant="footnote">{comments ? '아직 댓글이 없어요.' : '댓글을 불러오는 중…'}</Text>}
        <TextField accessibilityLabel="공개 닉네임" placeholder="공개 닉네임" value={nickname} onChangeText={setNickname} maxLength={20} />
        <TextField accessibilityLabel="짧은 댓글" placeholder="짧은 댓글" value={body} onChangeText={setBody} maxLength={120} />
        <Button title="댓글 달기" disabled={busy || !body.trim() || !nickname.trim()} onPress={() => {
          Keyboard.dismiss()
          void run(() => action('comment', commentId, detail.id), () => { setBody(''); setCommentId(newId()) })
        }} />
      </Panel>
    </>
  }

  return <View style={{ gap: t.space[3] }}>
    <TextField accessibilityLabel="사용자 등록 검색" placeholder="사용자 등록 검색" value={query} onChangeText={setQuery}
      autoCorrect={false} clearButtonMode="while-editing" maxLength={80} />
    <Segmented label="사용자 등록 범위" values={['인기순', '즐겨찾기', '내 등록']} selectedIndex={filter} onChange={setFilter} />
    <Button title={kind === 'food' ? '음식 공유' : '운동 공유'} icon="add" variant="secondary" onPress={() => setDraft(blank(query.trim()))} />
    {!active ? <Text tone="secondary">목록을 불러오는 중…</Text> : !active.entries
      ? <Panel><Text tone="secondary">{failure}</Text>
        <Button title="다시 시도" variant="secondary" onPress={() => setRevision((value) => value + 1)} /></Panel>
      : !active.entries.length ? <Text tone="secondary">표시할 항목이 없어요.</Text>
      : <Panel style={{ padding: 0, gap: 0 }}>
        {active.entries.map((item, index) => <ListRow key={item.id} title={item.name}
          description={[item.nickname, item.muscle ?? (item.unit ? `${item.basis} ${item.unit}` : ''), `★ ${item.stars}`].filter(Boolean).join(' · ')}
          divider={index < active.entries!.length - 1}
          control={!item.mine ? <Button title={`${item.name} ${item.starred ? '즐겨찾기 해제' : '즐겨찾기'}`}
            icon={item.starred ? 'starFill' : 'star'} iconOnly variant="plain" disabled={busy} onPress={() => star(item)} /> : undefined}
          onPress={() => {
            Keyboard.dismiss()
            setComments(undefined); setCommentsFailed(false); setBody(''); setCommentId(newId())
            setAmount(String(item.basis ?? '')); setDetail(item)
          }} />)}
      </Panel>}
    <Collapsible title="숨긴 사용자와 문의">
      {blocked.map((profile) => <ListRow key={profile.id} title={profile.nickname} divider={false}
        control={<Button title="숨김 해제" variant="plain" disabled={busy} onPress={() => { void run(() => action('unblock', profile.id)) }} />} />)}
      <Button title="운영자 문의" variant="plain" onPress={() => {
        void Linking.openURL(supportEmail ? `mailto:${supportEmail}` : supportPage).catch(() => {})
      }} />
    </Collapsible>
  </View>
}
