import type { ImageSourcePropType } from 'react-native'
import assistedPullUpStart from '../../assets/exercise-motion/assisted-pull-up-start.jpg'
import beltSquatStart from '../../assets/exercise-motion/belt-squat-start.jpg'
import benchPressStart from '../../assets/exercise-motion/bench-press-start.jpg'
import cableCrunchStart from '../../assets/exercise-motion/cable-crunch-start.jpg'
import cableCurlStart from '../../assets/exercise-motion/cable-curl-start.jpg'
import cableLateralRaiseStart from '../../assets/exercise-motion/cable-lateral-raise-start.jpg'
import cableOverheadTricepsExtensionStart from '../../assets/exercise-motion/cable-overhead-triceps-extension-start.jpg'
import chestPressMachineStart from '../../assets/exercise-motion/chest-press-machine-start.jpg'
import chinUpStart from '../../assets/exercise-motion/chin-up-start.jpg'
import closeGripLatPulldownStart from '../../assets/exercise-motion/close-grip-lat-pulldown-start.jpg'
import deadBugStart from '../../assets/exercise-motion/dead-bug-start.jpg'
import deadliftStart from '../../assets/exercise-motion/deadlift-start.jpg'
import dumbbellFlyStart from '../../assets/exercise-motion/dumbbell-fly-start.jpg'
import dumbbellRowStart from '../../assets/exercise-motion/dumbbell-row-start.jpg'
import dumbbellShoulderPressStart from '../../assets/exercise-motion/dumbbell-shoulder-press-start.jpg'
import gobletSquatStart from '../../assets/exercise-motion/goblet-squat-start.jpg'
import hammerCurlsStart from '../../assets/exercise-motion/hammer-curls-start.jpg'
import hipAbductionMachineStart from '../../assets/exercise-motion/hip-abduction-machine-start.jpg'
import hipAdductionMachineStart from '../../assets/exercise-motion/hip-adduction-machine-start.jpg'
import hipThrustMachineStart from '../../assets/exercise-motion/hip-thrust-machine-start.jpg'
import inclineDumbbellPressStart from '../../assets/exercise-motion/incline-dumbbell-press-start.jpg'
import latPulldownStart from '../../assets/exercise-motion/lat-pulldown-start.jpg'
import lateralRaisesStart from '../../assets/exercise-motion/lateral-raises-start.jpg'
import legCurlStart from '../../assets/exercise-motion/leg-curl-start.jpg'
import legExtensionStart from '../../assets/exercise-motion/leg-extension-start.jpg'
import machineAbdominalCrunchStart from '../../assets/exercise-motion/machine-abdominal-crunch-start.jpg'
import machineLateralRaiseStart from '../../assets/exercise-motion/machine-lateral-raise-start.jpg'
import machinePreacherCurlStart from '../../assets/exercise-motion/machine-preacher-curl-start.jpg'
import pecDeckStart from '../../assets/exercise-motion/pec-deck-start.jpg'
import pendulumSquatStart from '../../assets/exercise-motion/pendulum-squat-start.jpg'
import plateLoadedInclineChestPressStart from '../../assets/exercise-motion/plate-loaded-incline-chest-press-start.jpg'
import pullUpStart from '../../assets/exercise-motion/pull-up-start.jpg'
import pushUpStart from '../../assets/exercise-motion/push-up-start.jpg'
import reversePecDeckStart from '../../assets/exercise-motion/reverse-pec-deck-start.jpg'
import romanianDeadliftStart from '../../assets/exercise-motion/romanian-deadlift-start.jpg'
import seatedCableRowStart from '../../assets/exercise-motion/seated-cable-row-start.jpg'
import seatedLegCurlStart from '../../assets/exercise-motion/seated-leg-curl-start.jpg'
import seatedLegPressStart from '../../assets/exercise-motion/seated-leg-press-start.jpg'
import shoulderPressMachineStart from '../../assets/exercise-motion/shoulder-press-machine-start.jpg'
import smithMachineBenchPressStart from '../../assets/exercise-motion/smith-machine-bench-press-start.jpg'
import smithMachineInclinePressStart from '../../assets/exercise-motion/smith-machine-incline-press-start.jpg'
import squatStart from '../../assets/exercise-motion/squat-start.jpg'
import straightArmPulldownStart from '../../assets/exercise-motion/straight-arm-pulldown-start.jpg'
import tricepPushdownsStart from '../../assets/exercise-motion/tricep-pushdowns-start.jpg'

import ClipInclineDb from '../../assets/exercise-loops/incline_db.jpg'
import ClipBenchDb from '../../assets/exercise-loops/bench_db.jpg'
import ClipBenchBb from '../../assets/exercise-loops/bench_bb.jpg'
import ClipInclineBb from '../../assets/exercise-loops/incline_bb.jpg'
import ClipFlyDb from '../../assets/exercise-loops/fly_db.jpg'
import ClipSeatedOhpDb from '../../assets/exercise-loops/seated_ohp_db.jpg'
import ClipLateralRaise from '../../assets/exercise-loops/lateral_raise.jpg'
import ClipCableLateral from '../../assets/exercise-loops/cable_lateral.jpg'
import ClipPulldown from '../../assets/exercise-loops/pulldown.jpg'
import ClipPushdown from '../../assets/exercise-loops/pushdown.jpg'
import ClipRowCable from '../../assets/exercise-loops/row_cable.jpg'
import ClipCurlDb from '../../assets/exercise-loops/curl_db.jpg'
import ClipCableCurl from '../../assets/exercise-loops/cable_curl.jpg'
import ClipHammerCurl from '../../assets/exercise-loops/hammer_curl.jpg'
import ClipLegExtension from '../../assets/exercise-loops/leg_extension.jpg'
import ClipLegCurl from '../../assets/exercise-loops/leg_curl.jpg'
import ClipLegPress from '../../assets/exercise-loops/leg_press.jpg'
import ClipSquatBb from '../../assets/exercise-loops/squat_bb.jpg'
import ClipSquatGoblet from '../../assets/exercise-loops/squat_goblet.jpg'
import ClipRdlBb from '../../assets/exercise-loops/rdl_bb.jpg'
import ClipDeadliftBb from '../../assets/exercise-loops/deadlift_bb.jpg'
import ClipPushup from '../../assets/exercise-loops/pushup.jpg'
import ClipPullup from '../../assets/exercise-loops/pullup.jpg'
import ClipRowDbSingle from '../../assets/exercise-loops/row_db_single.jpg'
import ClipCrunch from '../../assets/exercise-loops/crunch.jpg'
import ClipBike from '../../assets/exercise-loops/bike.jpg'
import ClipWalk from '../../assets/exercise-loops/walk.jpg'
import ClipRun from '../../assets/exercise-loops/run.jpg'
import ClipRowErg from '../../assets/exercise-loops/row_erg.jpg'
export type ExerciseClip = { sheet: ImageSourcePropType; muscles: string[]; cue?: string }
export type ExerciseMotionFrames = { start?: ImageSourcePropType; clip?: ExerciseClip; muscles: string[] }

// 기구와 그립이 일치하는 종목에만 자세 자료를 연결한다.
const motions: Record<string, ExerciseMotionFrames> = {}
function assign(ids: string[], motion: ExerciseMotionFrames) {
  for (const id of ids) motions[id] = motion
}

assign(['flat-chest-press', 'gymbox-wide-chest', 'gymbox-optima-chest'], {
  start: chestPressMachineStart,
  muscles: ['가슴'],
})
assign(['incline-chest-press', 'gymbox-incline', 'gymbox-usp-incline', 'gymbox-super-incline'], {
  start: plateLoadedInclineChestPressStart,
  muscles: ['상부가슴'],
})
assign(['pec-deck-fly', 'gymbox-pec-fly', 'gymbox-lf-pec-fly'], {
  start: pecDeckStart,
  muscles: ['가슴'],
})
assign(['shoulder-press', 'gymbox-shoulder', 'gymbox-hoist-shoulder', 'gymbox-technogym-shoulder'], {
  start: shoulderPressMachineStart,
  muscles: ['전면어깨'],
})
assign(['lateral-raise'], {
  start: lateralRaisesStart,
  muscles: ['측면어깨'],
})
assign(['lat-pulldown', 'gymbox-front-pulldown', 'gymbox-panatta-pulldown', 'gymbox-wide-pulldown', 'library-wide-grip-lat-pulldown'], {
  start: latPulldownStart,
  muscles: ['광배'],
})
assign(['neutral-lat-pulldown', 'library-close-grip-front-lat-pulldown'], {
  start: closeGripLatPulldownStart,
  muscles: ['광배'],
})
assign(['seated-cable-row'], {
  start: seatedCableRowStart,
  muscles: ['등 상부'],
})
assign(['arm-pulldown', 'gymbox-cable-pulldown', 'library-straight-arm-pulldown'], {
  start: straightArmPulldownStart,
  muscles: ['광배'],
})
assign(['rear-delt-fly', 'gymbox-rear-fly'], {
  start: reversePecDeckStart,
  muscles: ['후면어깨'],
})
assign(['curl'], {
  start: cableCurlStart,
  muscles: ['이두'],
})
assign(['pushdown', 'gymbox-pushdown'], {
  start: tricepPushdownsStart,
  muscles: ['삼두'],
})
assign(['leg-extension', 'gymbox-leg-extension'], {
  start: legExtensionStart,
  muscles: ['대퇴사두'],
})
assign(['gymbox-lf-leg-curl', 'library-lying-leg-curls'], {
  start: legCurlStart,
  muscles: ['햄스트링'],
})
assign(['leg-curl', 'gymbox-leg-curl', 'library-seated-leg-curl'], {
  start: seatedLegCurlStart,
  muscles: ['햄스트링'],
})
assign(['hip-adduction'], {
  start: hipAdductionMachineStart,
  muscles: ['내전근'],
})
assign(['crunch', 'gymbox-crunch', 'gymbox-panatta-abdominal'], {
  start: machineAbdominalCrunchStart,
  muscles: ['복근'],
})
assign(['dead-bug', 'gymbox-dead-bug'], {
  start: deadBugStart,
  muscles: ['코어'],
})
assign(['smith-incline-press'], {
  start: smithMachineInclinePressStart,
  muscles: ['상부가슴'],
})
assign(['db-incline-press'], {
  start: inclineDumbbellPressStart,
  muscles: ['상부가슴'],
})
assign(['smith-bench-press'], {
  start: smithMachineBenchPressStart,
  muscles: ['가슴'],
})
assign(['db-fly'], {
  start: dumbbellFlyStart,
  muscles: ['가슴'],
})
assign(['db-shoulder-press'], {
  start: dumbbellShoulderPressStart,
  muscles: ['전면어깨'],
})
assign(['assisted-pullup'], {
  start: assistedPullUpStart,
  muscles: ['광배'],
})
assign(['one-arm-db-row'], {
  start: dumbbellRowStart,
  muscles: ['광배'],
})
assign(['gymbox-overhead'], {
  start: cableOverheadTricepsExtensionStart,
  muscles: ['삼두'],
})
assign(['gymbox-lateral'], {
  start: machineLateralRaiseStart,
  muscles: ['측면어깨'],
})
assign(['gymbox-freemotion-lateral'], {
  start: cableLateralRaiseStart,
  muscles: ['측면어깨'],
})
assign(['gymbox-curl', 'gymbox-lf-curl', 'library-machine-preacher-curls'], {
  start: machinePreacherCurlStart,
  muscles: ['이두'],
})
assign(['gymbox-leg-press', 'gymbox-lf-leg-press'], {
  start: seatedLegPressStart,
  muscles: ['대퇴사두', '둔근'],
})
assign(['gymbox-hip-thrust'], {
  start: hipThrustMachineStart,
  muscles: ['둔근'],
})
assign(['gymbox-abductor'], {
  start: hipAbductionMachineStart,
  muscles: ['둔근'],
})
assign(['gymbox-hammer-curl', 'library-hammer-curls'], {
  start: hammerCurlsStart,
  muscles: ['이두'],
})
assign(['library-barbell-bench-press-medium-grip'], {
  start: benchPressStart,
  muscles: ['가슴'],
})
assign(['library-barbell-squat'], {
  start: squatStart,
  muscles: ['대퇴사두', '둔근'],
})
assign(['library-barbell-deadlift'], {
  start: deadliftStart,
  muscles: ['둔근', '햄스트링'],
})
assign(['library-romanian-deadlift'], {
  start: romanianDeadliftStart,
  muscles: ['햄스트링', '둔근'],
})
assign(['library-pushups'], {
  start: pushUpStart,
  muscles: ['가슴'],
})
assign(['library-goblet-squat'], {
  start: gobletSquatStart,
  muscles: ['대퇴사두', '둔근'],
})
assign(['library-pullups'], {
  start: pullUpStart,
  muscles: ['광배'],
})
assign(['library-chin-up'], {
  start: chinUpStart,
  muscles: ['광배', '이두'],
})
assign(['iwaedeul-pendulum-squat'], {
  start: pendulumSquatStart,
  muscles: ['대퇴사두', '둔근'],
})
assign(['iwaedeul-belt-squat'], {
  start: beltSquatStart,
  muscles: ['대퇴사두', '둔근'],
})
assign(['library-cable-crunch'], {
  start: cableCrunchStart,
  muscles: ['복근'],
})

const clips = new Map<string, ExerciseClip>()
function assignClip(ids: string[], clip: ExerciseClip) {
  for (const id of ids) clips.set(id, clip)
}

assignClip(['db-incline-press'], { sheet: ClipInclineDb, muscles: ['상부가슴'] })
assignClip(['db-bench-press'], { sheet: ClipBenchDb, muscles: ['가슴'] })
assignClip(['library-barbell-bench-press-medium-grip'], { sheet: ClipBenchBb, muscles: ['가슴'], cue: '발과 등을 고정하고, 바를 가슴 쪽으로 천천히 내렸다가 밀어 올려요.' })
assignClip(['library-barbell-incline-bench-press-medium-grip'], { sheet: ClipInclineBb, muscles: ['상부가슴'], cue: '등을 벤치에 대고, 손목과 팔꿈치를 바 아래에 유지하며 밀어요.' })
assignClip(['db-fly'], { sheet: ClipFlyDb, muscles: ['가슴'] })
assignClip(['db-shoulder-press'], { sheet: ClipSeatedOhpDb, muscles: ['전면어깨'] })
assignClip(['lateral-raise'], { sheet: ClipLateralRaise, muscles: ['측면어깨'] })
assignClip(['gymbox-freemotion-lateral'], { sheet: ClipCableLateral, muscles: ['측면어깨'] })
assignClip(['lat-pulldown', 'library-wide-grip-lat-pulldown'], { sheet: ClipPulldown, muscles: ['광배'] })
assignClip(['pushdown', 'gymbox-pushdown'], { sheet: ClipPushdown, muscles: ['삼두'] })
assignClip(['seated-cable-row'], { sheet: ClipRowCable, muscles: ['등 상부'] })
assignClip(['library-dumbbell-bicep-curl'], { sheet: ClipCurlDb, muscles: ['이두'] })
assignClip(['curl'], { sheet: ClipCableCurl, muscles: ['이두'] })
assignClip(['gymbox-hammer-curl', 'library-hammer-curls'], { sheet: ClipHammerCurl, muscles: ['이두'] })
assignClip(['leg-extension', 'gymbox-leg-extension'], { sheet: ClipLegExtension, muscles: ['대퇴사두'] })
assignClip(['library-lying-leg-curls', 'gymbox-lf-leg-curl'], { sheet: ClipLegCurl, muscles: ['햄스트링'] })
assignClip(['library-leg-press'], { sheet: ClipLegPress, muscles: ['대퇴사두', '둔근'] })
assignClip(['library-barbell-squat'], { sheet: ClipSquatBb, muscles: ['대퇴사두', '둔근'], cue: '발바닥으로 지면을 누르고, 무릎과 발끝이 같은 방향을 보게 앉았다 일어나요.' })
assignClip(['library-goblet-squat'], { sheet: ClipSquatGoblet, muscles: ['대퇴사두', '둔근'], cue: '덤벨을 가슴 가까이 두고, 발 전체를 바닥에 댄 채 앉았다 일어나요.' })
assignClip(['library-romanian-deadlift'], { sheet: ClipRdlBb, muscles: ['햄스트링', '둔근'], cue: '무릎을 살짝 굽히고 엉덩이를 뒤로 보내요. 바는 다리 가까이 둬요.' })
assignClip(['library-barbell-deadlift'], { sheet: ClipDeadliftBb, muscles: ['둔근', '햄스트링'], cue: '바를 몸 가까이 두고 바닥을 밀며 일어나요. 허리를 젖히며 마무리하지 않아요.' })
assignClip(['library-pushups'], { sheet: ClipPushup, muscles: ['가슴'], cue: '머리부터 발까지 몸통을 곧게 유지하며 가슴을 내리고 바닥을 밀어요.' })
assignClip(['library-pullups'], { sheet: ClipPullup, muscles: ['광배'], cue: '몸을 흔들지 않고 팔꿈치를 아래로 당긴 뒤 천천히 내려와요.' })
assignClip(['one-arm-db-row'], { sheet: ClipRowDbSingle, muscles: ['광배'] })
assignClip(['library-crunches'], { sheet: ClipCrunch, muscles: ['복근'] })
assignClip(['cardio-bike'], { sheet: ClipBike, muscles: [] })
assignClip(['cardio-walking'], { sheet: ClipWalk, muscles: [] })
assignClip(['cardio-running'], { sheet: ClipRun, muscles: [] })
assignClip(['cardio-rowing'], { sheet: ClipRowErg, muscles: [] })

export function motionFor(exerciseId: string): ExerciseMotionFrames | undefined {
  const still = motions[exerciseId] as ExerciseMotionFrames | undefined
  const clip = clips.get(exerciseId)
  return clip ? { ...still, clip, muscles: still?.muscles ?? clip.muscles } : still
}
