import type { ReturnProtocolStep, SettingRow } from './types'
import { returnWeightRuleOf } from './setPlan'

export const RETURN_RECOMMENDATIONS_KEY = 'returnRecommendations'
export const RETURN_PROFILE_KEY = 'returnProfile'

export const returnProfiles = [
  { id: 'standard', label: '기본', detail: '공백이 길수록 세트를 줄이고, 필요하면 중량도 낮춰요.' },
  { id: 'lighter', label: '중량 낮추기', detail: '기본 세트 조정에 더해, 중량 유지 구간에서도 기구 한 단계만큼 더 가볍게 시작해요.' },
  { id: 'fewerReps', label: '횟수 줄이기', detail: '기본 세트·중량 조정에 더해, 세트마다 시작 횟수를 2회 줄여요.' },
] as const

export function readReturnPreference(settings: SettingRow[]) {
  const storedProfile = settings.find((row) => row.key === RETURN_PROFILE_KEY)?.value
  return {
    enabled: settings.find((row) => row.key === RETURN_RECOMMENDATIONS_KEY)?.value !== false,
    profile: returnProfiles.find((item) => item.id === storedProfile) ?? returnProfiles[0],
  }
}

/** 공백별 기본 세트 조정을 유지하면서, 선택한 방식으로 첫 세션의 부담을 더 낮춘다. */
export function applyReturnPreference(step: ReturnProtocolStep | undefined, preference: ReturnType<typeof readReturnPreference>) {
  if (!step || !preference.enabled) return undefined
  if (preference.profile.id === 'lighter' && returnWeightRuleOf(step) === 'keep') {
    return { ...step, weightRule: 'oneStep' as const, weightPct: 0 }
  }
  if (preference.profile.id === 'fewerReps') {
    return { ...step, repReduction: 2, targetRIR: Math.max(step.targetRIR, Math.min(5, step.targetRIR + 1)) }
  }
  return step
}
