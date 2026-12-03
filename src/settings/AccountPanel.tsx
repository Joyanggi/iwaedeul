import { useState } from 'react'
import { Alert } from 'react-native'
import { formatDateTimeLocal } from '../core/dates'
import {
  authenticate, cloudAvailable, dismissCloudNotice, resolveCloudHold, resolveCloudJoin, signOutCloud, syncNow, useCloudStatus,
} from '../state/cloudSync'
import { Banner, Button, ListRow, Panel, Section, Segmented, Text, TextField } from '../ui'

function confirm(title: string, message: string, button: string, action: () => Promise<void>) {
  Alert.alert(title, message, [
    { text: '취소', style: 'cancel' },
    { text: button, style: 'destructive', onPress: () => { void action() } },
  ])
}

function AccountForm({ busy, message, knownEmail }: { busy: boolean; message?: string; knownEmail?: string }) {
  const [email, setEmail] = useState(knownEmail ?? '')
  const [password, setPassword] = useState('')
  const [signup, setSignup] = useState(false)
  const action = signup ? '가입' : '로그인'
  return <>
    <Text variant="footnote" tone="secondary">
      같은 계정으로 로그인한 기기끼리 기록을 맞춥니다. 신호가 없어도 기기에 기록할 수 있습니다. 앱 운영자는 서버에 저장된 기록을 볼 수 있습니다.
    </Text>
    <Segmented label="계정 작업" values={['로그인', '가입']} selectedIndex={signup ? 1 : 0} onChange={(i) => setSignup(i === 1)} />
    <TextField accessibilityLabel="이메일" placeholder="이메일" value={email} onChangeText={setEmail}
      keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="off" textContentType="none" />
    <TextField accessibilityLabel="비밀번호" placeholder="비밀번호" value={password} onChangeText={setPassword}
      secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" textContentType="none" />
    {message && <Text tone="error">{message}</Text>}
    <Button title={busy ? '확인 중…' : action} disabled={busy || !email.trim() || !password} onPress={() => {
      void authenticate(email, password, signup)
      setPassword('')
    }} />
  </>
}

export function AccountPanel() {
  const { status, busy } = useCloudStatus()
  if (!cloudAvailable) return null

  return <Section title="계정·동기화"><Panel>
    {status.kind === 'signedOut' && <AccountForm busy={busy} message={status.message} knownEmail={status.email} />}
    {status.kind === 'foreign' && <>
      <Banner tone="warning" title="다른 계정의 기록이 이 기기에 있습니다"
        message={`${status.email} 계정의 기록을 보호하기 위해 다른 계정으로 연결할 수 없습니다.`} />
      <Button title="확인" variant="secondary" disabled={busy} onPress={dismissCloudNotice} />
    </>}
    {status.kind === 'ask' && <>
      <Banner tone="warning" title="이 계정에 이미 기록이 있습니다"
        message={`계정에 운동 ${status.serverSessions}건, 이 기기에 운동 ${status.localSessions}건이 있습니다. 합치면 양쪽 기록이 남고, 같은 날짜의 식단처럼 양쪽에 있는 기록은 이 기기 것이 남습니다.`} />
      {status.message && <Text tone="error">{status.message}</Text>}
      <Button title="합치기" disabled={busy} onPress={() => { void resolveCloudJoin('merge') }} />
      <Button title="계정 기록 받기" variant="destructive" disabled={busy} onPress={() => confirm(
        '계정 기록을 받을까요?', '이 기기의 사용자 기록을 계정 기록으로 교체합니다. 기기 기록이 필요하면 데이터 파일에서 백업을 먼저 내보내세요.',
        '계정 기록 받기', () => resolveCloudJoin('download'),
      )} />
      <Button title="로그인 취소" variant="plain" disabled={busy} onPress={() => { void resolveCloudJoin('cancel') }} />
    </>}
    {status.kind === 'active' && <>
      <ListRow title="계정" value={status.email} />
      <ListRow title="마지막 동기화" value={status.lastSyncAt ? formatDateTimeLocal(status.lastSyncAt) : '아직 없음'} />
      <Text variant="footnote" tone="secondary">{status.message}</Text>
      {status.deletes === undefined ? (
        <Button title={busy ? '맞추는 중…' : '지금 동기화'} disabled={busy} onPress={() => { void syncNow() }} />
      ) : <>
        <Banner tone="warning" title={`기기에 없는 기록 ${status.deletes}건`} message="계정에도 삭제를 적용하거나 계정의 기록을 이 기기로 받을 수 있습니다." />
        <Button title="계정 기록으로 되돌리기" variant="secondary" disabled={busy} onPress={() => confirm(
          '계정 기록으로 되돌릴까요?', '아직 올리지 않은 이 기기의 기록이 계정 기록으로 교체됩니다.',
          '계정 기록 받기', () => resolveCloudHold('download'),
        )} />
        <Button title="계정에서도 지우기" variant="destructive" disabled={busy} onPress={() => confirm(
          '계정 기록을 지울까요?', '이 기기에서 지운 기록이 같은 계정을 쓰는 기기에서도 사라집니다.',
          '계정에서도 지우기', () => resolveCloudHold('push'),
        )} />
      </>}
      <Button title="로그아웃" variant="secondary" disabled={busy} onPress={() => confirm(
        '로그아웃할까요?', '운동과 식단 기록은 이 기기에 남습니다. 같은 계정으로 다시 로그인하면 동기화를 이어갑니다.',
        '로그아웃', () => signOutCloud(),
      )} />
      <Button title="계정 삭제" variant="plain" disabled={busy} onPress={() => confirm(
        '계정을 삭제할까요?', '계정과 서버에 있는 기록을 영구 삭제합니다. 이 기기의 기록은 남습니다.',
        '계정과 서버 기록 삭제', () => signOutCloud(true),
      )} />
    </>}
  </Panel></Section>
}
