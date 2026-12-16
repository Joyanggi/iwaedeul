import { ActivityIndicator, Alert, Image, View } from 'react-native'
import googleMark from '../../assets/google-sign-in.png'
import { formatDateTimeLocal } from '../core/dates'
import {
  authenticateWithGoogle, cloudAvailable, dismissCloudNotice, resolveCloudHold, resolveCloudJoin, signOutCloud, syncNow, useCloudStatus,
} from '../state/cloudSync'
import { Banner, Button, Divider, Panel, Section, Text, useTheme } from '../ui'
import { SIGN_IN_CONSENT } from './legal'

function confirm(title: string, message: string, button: string, action: () => Promise<void>) {
  Alert.alert(title, message, [
    { text: '취소', style: 'cancel' },
    { text: button, style: 'destructive', onPress: () => { void action() } },
  ])
}

export function AccountPanel() {
  const t = useTheme()
  const { status, busy, phase } = useCloudStatus()
  if (!cloudAvailable) return null

  return <Section title="계정 및 동기화"><Panel>
    {status.kind === 'signedOut' && <>
      <Button title="Google로 로그인" variant="secondary" disabled={busy} onPress={() => Alert.alert('개인정보 수집·이용 동의', SIGN_IN_CONSENT, [
          { text: '동의 안 함', style: 'cancel' },
          // 몸무게·식단은 민감정보일 수 있어 로그인 전에 따로 묻는다(개인정보 보호법 제23조)
          { text: '만 14세 이상, 동의하고 로그인', onPress: () => { void authenticateWithGoogle() } },
        ])}
        leading={<Image source={googleMark} accessible={false} style={{ width: t.space[5], height: t.space[5] }} />} />
      {busy && <ActivityIndicator color={t.colors.accent.fill} accessibilityLabel="로그인 확인 중" />}
      {status.message && <Text tone="error" accessibilityLiveRegion="polite">{status.message}</Text>}
      <Text variant="caption1" tone="secondary">서버 기록은 앱 운영자가 볼 수 있어요.</Text>
    </>}
    {status.kind === 'foreign' && <>
      <Banner tone="warning" title="다른 계정의 기록이 이 기기에 있습니다"
        message={`${status.email} 계정의 기록을 보호하기 위해 다른 계정으로 연결할 수 없습니다.`} />
      <Button title="확인" variant="secondary" disabled={busy} onPress={dismissCloudNotice} />
    </>}
    {status.kind === 'ask' && <>
      <Banner tone="warning" title="이 계정에 이미 기록이 있습니다"
        message={`계정 운동 ${status.serverSessions}건 · 이 기기 운동 ${status.localSessions}건. 합치면 겹치는 기록은 이 기기 것이 남아요.`} />
      {status.message && <Text tone="error">{status.message}</Text>}
      <Button title="합치기" disabled={busy} onPress={() => { void resolveCloudJoin('merge') }} />
      <Button title="계정 기록 받기" variant="destructive" disabled={busy} onPress={() => confirm(
        '계정 기록을 받을까요?', '이 기기의 사용자 기록을 계정 기록으로 교체합니다.',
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
        {(phase === 'checking' || phase === 'uploading') && <ActivityIndicator color={t.colors.accent.fill} />}
        <Text variant="footnote" tone={phase === 'error' ? 'error' : 'secondary'} style={{ flex: 1 }} accessibilityLiveRegion="polite">{status.message}</Text>
      </View>
      {status.deletes === undefined ? (
        <Button title="지금 동기화" disabled={busy || phase === 'offline'} onPress={() => { void syncNow() }} />
      ) : <>
        <Banner tone="warning" title={`기기에 없는 기록 ${status.deletes}건`} />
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
          '로그아웃할까요?', '기록은 이 기기에 남아요.',
          '로그아웃', () => signOutCloud(),
        )} />
    </>}
  </Panel></Section>
}

export function AccountDeletion() {
  const { status, busy, phase } = useCloudStatus()
  if (!cloudAvailable || status.kind !== 'active') return null
  return <Button title="계정 삭제" variant="destructive" disabled={busy || phase === 'offline'} onPress={() => confirm(
    '계정을 삭제할까요?', '서버 기록이 영구 삭제돼요. 이 기기 기록은 남아요.',
    '계정과 서버 기록 삭제', () => signOutCloud(true),
  )} />
}
