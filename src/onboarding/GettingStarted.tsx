import { useState } from 'react'
import { healthWorkoutStatus, supportsWorkoutActivity } from '../platform/workoutDevice'
import { Button, ListRow, PageSheet, Panel, Section, Text, useTheme } from '../ui'
import type { IconName } from '../ui/Icon'
import { Mascot } from '../ui/Mascot'

// 넘겨 보는 슬라이드 대신, 할 일마다 "어디서 무엇을 누르는지"만 적은 한 장짜리 안내
const guide: { title: string; items: { icon: IconName; title: string; description: string }[] }[] = [
  { title: '운동하기', items: [
    { icon: 'play', title: '운동 시작', description: '오늘 탭의 이어서 하기·운동 시작을 눌러요. 다른 운동일을 하려면 운동 변경을 눌러요.' },
    { icon: 'done', title: '세트 기록', description: '무게와 횟수를 적고 오른쪽 동그라미를 누르면 세트가 끝나고 휴식이 시작돼요.' },
    { icon: 'timer', title: '휴식', description: '세트를 체크하면 자동으로 시작돼요. 오른쪽 위 타이머로 직접 시작할 수도 있어요.' + (supportsWorkoutActivity ? ' 다른 앱에 가도 다이나믹 아일랜드와 잠금 화면에 운동 시간·남은 휴식·다음 세트가 보여요.' : '') },
    { icon: 'add', title: '무게·횟수 조절', description: '무게와 횟수 칸 양옆의 −·+로 한 단계씩 바꿔요. 메트로놈 버튼은 템포 가이드예요.' },
    { icon: 'trash', title: '세트 삭제', description: '세트 칸을 오른쪽으로 밀면 왼쪽에 휴지통이 나와요. 누르면 지워져요.' },
    { icon: 'done', title: '마치기·버리기', description: '오른쪽 위 마치기에서 오늘 기록을 확인하고 저장해요. 운동을 버리는 버튼도 거기 있어요.' },
    { icon: 'health', title: '컨디션', description: '종목 카드의 컨디션에서 통증과 보상작용(반동·승모 개입 같은 신호)을 남겨요. 보상작용이 이어지면 빨간 글로 알려요. 종목 메모는 세트 바로 아래에 있어요.' },
    { icon: 'strength', title: '다른 탭에서도', description: 'iOS 26 이상에서는 운동 중에 다른 탭으로 가도 탭 바 위에 휴식 시간이나 다음 세트가 떠 있어요. 누르면 운동 화면으로 돌아가요.' },
    { icon: 'swap', title: '대체 운동', description: '기구를 누가 쓰고 있으면 종목 이름 옆 화살표로 비슷한 종목으로 바꿔요.' },
    { icon: 'edit', title: '기구 메모와 무게 단위', description: '종목 카드 맨 아래 기구 설정에서 시트 위치 같은 메모와 무게 증감 단위를 저장해요.' },
  ] },
  { title: '루틴과 진행', items: [
    { icon: 'routine', title: '루틴 바꾸기·편집', description: '설정 → 루틴 관리에서 화살표로 루틴을 바꾸고, 연필로 운동일과 종목을 고쳐요.' },
    { icon: 'up', title: '증량 제안', description: '목표 횟수를 다 채우면 오늘 탭에 다음 무게를 제안해요.' },
    { icon: 'lighter', title: '가볍게 하는 날', description: '피곤하면 오늘 탭의 가볍게 시작(디로드)으로 세트와 무게를 줄여요. 오래 쉬었다 오면 복귀 조정이 자동으로 걸려요.' },
  ] },
  { title: '식단과 기록', items: [
    { icon: 'food', title: '식단 기록', description: '식단 탭에서 끼니의 음식 추가를 눌러 검색해 담아요.' },
    { icon: 'calendar', title: '지난 기록', description: '기록 탭 달력에서 날짜를 눌러 그날 운동과 식단을 봐요.' },
    { icon: 'chart', title: '분석', description: '분석 탭에서 기간과 종목을 골라 운동량과 무게 변화를 봐요. 부위별 볼륨은 오늘 탭 아래에 있어요.' },
  ] },
  { title: '설정', items: [
    { icon: 'repeat', title: '동기화', description: '설정에서 Google로 로그인하면 기록이 다른 기기와 맞춰져요. 로그인하지 않아도 기록은 이 기기에 남아요.' },
    { icon: 'bell', title: '기록 알림', description: '운동을 며칠 쉬거나 식단을 안 적었을 때, 정한 시간에 한 번 알려줘요.' },
    ...(healthWorkoutStatus() !== 'unsupported' ? [{ icon: 'health' as const, title: 'Apple 건강', description: '켜 두면 끝낸 운동의 종류와 시간이 건강 앱에 저장돼요.' }] : []),
  ] },
]

function GuideList() {
  return <>{guide.map((section) => <Section key={section.title} title={section.title}>
    <Panel style={{ padding: 0, gap: 0 }}>
      {section.items.map((item, index) => <ListRow key={item.title} icon={item.icon} title={item.title}
        description={item.description} divider={index < section.items.length - 1} />)}
    </Panel>
  </Section>)}</>
}

// 기본 루틴이 없다(PLAN v2.7 PD5) — 루틴은 플랜으로 만들거나, 직접 만들거나, 텍스트로 가져온다
export function FirstRunStart({ findPlan, createRoutine, importText, signIn }: {
  findPlan: () => void
  createRoutine: () => void
  importText: () => void
  signIn?: () => void
}) {
  const t = useTheme()
  const [guide, setGuide] = useState(false)
  return <>
    <Section tone="accent"><Panel style={{ padding: t.space[5] }}>
      <Mascot size={t.space[12] * 2} />
      <Text variant="title1" strong accessibilityRole="header">오늘 운동부터 시작해요</Text>
      <Button title="나에게 맞는 플랜 찾기" icon="play" onPress={findPlan} />
      <Button title="루틴 직접 만들기" icon="add" variant="outline" onPress={createRoutine} />
      <Button title="텍스트로 가져오기" icon="paste" variant="plain" onPress={importText} />
    </Panel></Section>
    <Button title="앱 사용법 보기" icon="info" variant="secondary" onPress={() => setGuide(true)} />
    {signIn && <Button title="기존 계정으로 로그인" variant="plain" onPress={signIn} />}
    {guide && <GuideSheet close={() => setGuide(false)} />}
  </>
}

export function GuideSheet({ close }: { close: () => void }) {
  return <PageSheet title="앱 사용법" close={close}><GuideList /></PageSheet>
}
