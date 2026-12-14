// #150 시간 어림 표: 지금 estimateDayMinutes와 워밍업을 센 제안을 플랜마다 견준다(PLAN v2.9 23절 PF4).
// 실행: npx tsx docs/screenshots/v2.9/mock-149-150-152/minutes.ts  — 앱 코드를 고치지 않고, 제안 공식은 여기에만 있다.
import { buildPlan, DEFAULT_PLAN_ANSWERS, estimateDayMinutes, PLAN_TEMPLATES, type PlanAnswers, type PlanLine, type PlanTemplateId } from '../../../../src/core/plans'

type Line = Pick<PlanLine, 'sets' | 'restSec' | 'cardio' | 'repMax'>
/**
 * 제안: 지금 공식 + 쉬는 시간이 2분 이상인 종목(무거운 다관절, ACSM 2009)마다 워밍업 세트. 6회 이하(무겁게)는 2세트
 * (NSCA 1RM 준비 · Ribeiro 2020 40%·80% 두 세트), 그 밖은 1세트(근거 약함). 한 세트 = 40초 + 쉬기 60초(NSCA 가벼운 세트 뒤 1분)
 */
export function warmupSets(line: Line): number {
  if (line.cardio || line.restSec < 120) return 0
  return line.repMax <= 6 ? 2 : 1
}
export function proposedDayMinutes(lines: readonly Line[]): number {
  let seconds = 5 * 60
  for (const line of lines) {
    if (line.cardio) { seconds += line.cardio.minutes * 60; continue }
    seconds += 60 + line.sets * 40 + Math.max(0, line.sets - 1) * line.restSec + warmupSets(line) * (40 + 60)
  }
  return Math.round(seconds / 60)
}

// buildPlan의 시간 맞추기를 제안 공식으로 다시 돌린 결과(빠지는 종목 수가 달라지는지)
function trimmed(answers: PlanAnswers, id: PlanTemplateId, estimate: (l: readonly Line[]) => number) {
  const plan = buildPlan({ ...answers, minutes: 999 }, (x) => x, id) // 자르기 전 줄
  let dropped = 0
  const days = plan.days.map((day) => {
    const lines = day.lines.map((l) => ({ ...l }))
    const fits = () => estimate(lines) <= answers.minutes
    for (let i = lines.length - 1; i >= 0 && !fits(); i -= 1) {
      if (lines[i].kind !== 'compound' && !lines[i].cardio && lines.filter((l) => !l.cardio).length > 3) { lines.splice(i, 1); dropped += 1 }
    }
    for (const kind of ['isolation', 'core', 'compound'] as const) for (const line of lines) if (!fits() && line.kind === kind && !line.cardio && line.sets > 2) line.sets -= 1
    return estimate(lines)
  })
  return { longest: Math.round(Math.max(...days) / 5) * 5, days, dropped }
}
/** 안 ②: 자르기는 지금 공식 그대로(플랜 내용 같음), 보이는 분만 제안 공식 */
function displayOnly(answers: PlanAnswers, id: PlanTemplateId) {
  const days = buildPlan(answers, (x) => x, id).days.map((d) => proposedDayMinutes(d.lines))
  return Math.round(Math.max(...days) / 5) * 5
}

const rows: string[] = []
const scenarios: { label: string; answers: (id: PlanTemplateId) => PlanAnswers }[] = [
  { label: '목록 칩(기본 답: 근비대·처음·주3·60분)', answers: () => DEFAULT_PLAN_ANSWERS },
  // 목록에서 누르면 장소를, 5×5는 목표도 바꾼다(plans.tsx browse onPress)
  { label: '누른 뒤 결과(처음)', answers: (id) => ({ ...DEFAULT_PLAN_ANSWERS, place: PLAN_TEMPLATES.find((t) => t.id === id)!.place, ...(id === 'strength-5x5' ? { goal: 'strength' as const } : {}) }) },
  { label: '누른 뒤 결과(1년 이상)', answers: (id) => ({ ...DEFAULT_PLAN_ANSWERS, level: 'experienced', place: PLAN_TEMPLATES.find((t) => t.id === id)!.place, ...(id === 'strength-5x5' ? { goal: 'strength' as const } : {}) }) },
]
for (const s of scenarios) {
  rows.push(`\n### ${s.label}\n| 플랜 | 지금 Day별 | ① 제안 Day별 | 칩: 지금 · ① 표시+맞추기 · ② 표시만 | 60분에 맞추려 뺀 종목: 지금 → ① |\n|---|---|---|---|---|`)
  for (const t of PLAN_TEMPLATES) {
    const a = s.answers(t.id)
    const now = trimmed(a, t.id, estimateDayMinutes)
    const next = trimmed(a, t.id, proposedDayMinutes)
    const real = buildPlan(a, (x) => x, t.id)
    if (real.minutes !== now.longest) throw new Error(`재현 실패 ${t.id}: ${real.minutes} != ${now.longest}`)
    rows.push(`| ${t.name} | ${now.days.join(' · ')} | ${next.days.join(' · ')} | ${now.longest} · ${next.longest} · ${displayOnly(a, t.id)} | ${now.dropped} → ${next.dropped} |`)
  }
}
// 5×5를 '1년 이상'으로 고르면 ①에서 세트가 깎이는지
for (const level of ['new', 'experienced'] as const) {
  const a: PlanAnswers = { ...DEFAULT_PLAN_ANSWERS, goal: 'strength', level }
  const full = buildPlan({ ...a, minutes: 999 }, (x) => x, 'strength-5x5')
  rows.push(`\n5×5 ${level}: ` + full.days.map((d) => `${d.name}[${d.lines.map((l) => `${l.sets}×${l.repMax} 쉬기${l.restSec}`).join(', ')}] 지금 ${estimateDayMinutes(d.lines)}분 · 제안 ${proposedDayMinutes(d.lines)}분`).join(' / '))
}
console.log(rows.join('\n'))
