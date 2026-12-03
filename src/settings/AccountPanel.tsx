import { useState } from 'react'
import { ActivityIndicator, Alert, Image, View } from 'react-native'
import googleMark from '../../assets/google-sign-in.png'
import { formatDateTimeLocal } from '../core/dates'
import {
  authenticate, authenticateWithProvider, cloudAvailable, dismissCloudNotice, resendConfirmation, resolveCloudHold, resolveCloudJoin, signOutCloud, syncNow, useCloudStatus,
} from '../state/cloudSync'
import { Banner, Button, Collapsible, Divider, Panel, Section, Segmented, Text, TextField, useTheme } from '../ui'

function confirm(title: string, message: string, button: string, action: () => Promise<void>) {
  Alert.alert(title, message, [
    { text: '취소', style: 'cancel' },
    { text: button, style: 'destructive', onPress: () => { void action() } },
  ])
}

function AccountForm({ busy, knownEmail }: {
  busy: boolean
  knownEmail?: string
}) {
  const t = useTheme()
  const [email, setEmail] = useState(knownEmail ?? '')
  const [password, setPassword] = useState('')
  const [signup, setSignup] = useState(false)
  const [visible, setVisible] = useState(false)
  const [emailBlurred, setEmailBlurred] = useState(false)
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const canSubmit = !busy && emailValid && password !== ''

  function submit() {
    if (canSubmit) void authenticate(email, password, signup)
  }

  return <>
    <Segmented label="계정 작업" values={['로그인', '가입']} selectedIndex={signup ? 1 : 0} onChange={(i) => {
      if (busy) return
      setSignup(i === 1)
      setPassword('')
      setVisible(false)
    }} />
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary" strong>이메일</Text>
      <TextField accessibilityLabel="이메일" placeholder="name@example.com" value={email} onChangeText={setEmail}
        editable={!busy} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
        onBlur={() => setEmailBlurred(true)} />
      {emailBlurred && email.trim() !== '' && !emailValid && <Text variant="footnote" tone="error">이메일 주소를 확인해 주세요.</Text>}
    </View>
    <View style={{ gap: t.space[1] }}>
      <Text variant="footnote" tone="secondary" strong>비밀번호</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
        <TextField accessibilityLabel="비밀번호" value={password} onChangeText={setPassword}
          style={{ flex: 1, minWidth: 0 }} editable={!busy} autoCapitalize="none" autoCorrect={false}
          secureTextEntry={!visible} autoComplete={signup ? 'new-password' : 'current-password'} onSubmitEditing={submit} />
        <Button title={visible ? '비밀번호 숨기기' : '비밀번호 보기'} icon={visible ? 'eyeOff' : 'eye'} iconOnly
          variant="plain" onPress={() => setVisible(!visible)} />
      </View>
    </View>
    <Button title={busy ? '확인 중…' : signup ? '가입' : '로그인'} disabled={!canSubmit} onPress={submit} />
  </>
}

export function AccountPanel() {
  const t = useTheme()
  const { status, busy, phase } = useCloudStatus()
  if (!cloudAvailable) return null

  return <Section title="계정 및 동기화"><Panel>
    {status.kind === 'signedOut' && <>
      <Button title="Google로 로그인" variant="secondary" disabled={busy} onPress={() => { void authenticateWithProvider('google') }}
        leading={<Image source={googleMark} accessible={false} style={{ width: t.space[5], height: t.space[5] }} />} />
      <Button title="Apple로 로그인" icon="apple" variant="secondary" disabled={busy}
        onPress={() => { void authenticateWithProvider('apple') }} />
      {busy && <ActivityIndicator color={t.colors.accent} accessibilityLabel="로그인 확인 중" />}
      {status.message && <Text tone="error" accessibilityLiveRegion="polite">{status.message}</Text>}
      {status.verifyEmail && status.email && <Banner tone="info"
        title={status.confirmationResent ? '확인 메일을 다시 보냈어요' : '이메일 확인이 필요해요'}
        message="메일의 확인 링크를 누른 뒤 로그인해 주세요.">
        <Button title="확인 메일 다시 보내기" variant="plain" disabled={busy}
          onPress={() => { if (status.email) void resendConfirmation(status.email) }} />
      </Banner>}
      <Collapsible key={String(Boolean(status.verifyEmail))} title="이메일로 로그인" defaultOpen={status.verifyEmail}>
        <Panel><AccountForm busy={busy} knownEmail={status.email} /></Panel>
      </Collapsible>
      <Text variant="caption1" tone="secondary">서버 기록은 앱 운영자가 볼 수 있어요.</Text>
    </>}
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
      <View style={{ gap: t.space[1] }}>
        <Text variant="footnote" tone="secondary" strong>로그인한 계정</Text>
        <Text strong>{status.email}</Text>
        <Text variant="footnote" tone="secondary">{status.lastSyncAt ? `마지막 동기화 · ${formatDateTimeLocal(status.lastSyncAt)}` : '아직 동기화한 기록이 없어요.'}</Text>
      </View>
      <Divider />
      <View style={{ flexDirection: 'row', gap: t.space[2], alignItems: 'center' }}>
        {(phase === 'checking' || phase === 'uploading') && <ActivityIndicator color={t.colors.accent} />}
        <Text variant="footnote" tone={phase === 'error' ? 'error' : 'secondary'} style={{ flex: 1 }} accessibilityLiveRegion="polite">{status.message}</Text>
      </View>
      {status.deletes === undefined ? (
        <Button title="지금 동기화" disabled={busy || phase === 'offline'} onPress={() => { void syncNow() }} />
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
      <Collapsible title="계정 관리"><View style={{ gap: t.space[2] }}>
        <Button title="로그아웃" variant="secondary" disabled={busy} onPress={() => confirm(
          '로그아웃할까요?', '운동과 식단 기록은 이 기기에 남습니다. 같은 계정으로 다시 로그인하면 동기화를 이어갑니다.',
          '로그아웃', () => signOutCloud(),
        )} />
        <Button title="계정 삭제" variant="destructive" disabled={busy || phase === 'offline'} onPress={() => confirm(
          '계정을 삭제할까요?', '계정과 서버에 있는 기록을 영구 삭제합니다. 이 기기의 기록은 남습니다.',
          '계정과 서버 기록 삭제', () => signOutCloud(true),
        )} />
      </View></Collapsible>
    </>}
  </Panel></Section>
}
