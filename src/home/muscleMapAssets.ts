import backCalves from '../../assets/muscle-map/back-calves.png'
import backForearms from '../../assets/muscle-map/back-forearms.png'
import backHamstrings from '../../assets/muscle-map/back-hamstrings.png'
import backHips from '../../assets/muscle-map/back-hips.png'
import backLats from '../../assets/muscle-map/back-lats.png'
import backLines from '../../assets/muscle-map/back-lines.png'
import backLowerBack from '../../assets/muscle-map/back-lowerBack.png'
import backRearShoulders from '../../assets/muscle-map/back-rearShoulders.png'
import backTriceps from '../../assets/muscle-map/back-triceps.png'
import backUpperBack from '../../assets/muscle-map/back-upperBack.png'
import frontAdductors from '../../assets/muscle-map/front-adductors.png'
import frontBiceps from '../../assets/muscle-map/front-biceps.png'
import frontBody from '../../assets/muscle-map/front-body.png'
import frontCalves from '../../assets/muscle-map/front-calves.png'
import frontChest from '../../assets/muscle-map/front-chest.png'
import frontCore from '../../assets/muscle-map/front-core.png'
import frontForearms from '../../assets/muscle-map/front-forearms.png'
import frontFrontShoulders from '../../assets/muscle-map/front-frontShoulders.png'
import frontHips from '../../assets/muscle-map/front-hips.png'
import frontLines from '../../assets/muscle-map/front-lines.png'
import frontQuads from '../../assets/muscle-map/front-quads.png'
import frontShoulders from '../../assets/muscle-map/front-shoulders.png'
import frontUpperChest from '../../assets/muscle-map/front-upperChest.png'

export const bodyMask = frontBody
export const muscleMasks = {
  front: {
    adductors: frontAdductors,
    biceps: frontBiceps,
    calves: frontCalves,
    chest: frontChest,
    core: frontCore,
    forearms: frontForearms,
    frontShoulders: frontFrontShoulders,
    hips: frontHips,
    lines: frontLines,
    quads: frontQuads,
    shoulders: frontShoulders,
    upperChest: frontUpperChest,
  },
  back: {
    calves: backCalves,
    forearms: backForearms,
    hamstrings: backHamstrings,
    hips: backHips,
    lats: backLats,
    lines: backLines,
    lowerBack: backLowerBack,
    rearShoulders: backRearShoulders,
    triceps: backTriceps,
    upperBack: backUpperBack,
  },
} as const
