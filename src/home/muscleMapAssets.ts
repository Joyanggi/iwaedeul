import backAdductors from '../../assets/muscle-map/back-adductors.png'
import backBody from '../../assets/muscle-map/back-body.png'
import backCalves from '../../assets/muscle-map/back-calves.png'
import backForearms from '../../assets/muscle-map/back-forearms.png'
import backHamstrings from '../../assets/muscle-map/back-hamstrings.png'
import backHips from '../../assets/muscle-map/back-hips.png'
import backLats from '../../assets/muscle-map/back-lats.png'
import backLight from '../../assets/muscle-map/back-light.png'
import backLowerBack from '../../assets/muscle-map/back-lowerBack.png'
import backRearShoulders from '../../assets/muscle-map/back-rearShoulders.png'
import backShade from '../../assets/muscle-map/back-shade.png'
import backShoulders from '../../assets/muscle-map/back-shoulders.png'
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
import frontLight from '../../assets/muscle-map/front-light.png'
import frontQuads from '../../assets/muscle-map/front-quads.png'
import frontShade from '../../assets/muscle-map/front-shade.png'
import frontShoulders from '../../assets/muscle-map/front-shoulders.png'
import frontTriceps from '../../assets/muscle-map/front-triceps.png'
import frontUpperBack from '../../assets/muscle-map/front-upperBack.png'
import frontUpperChest from '../../assets/muscle-map/front-upperChest.png'

// scripts/blender/muscle_map.py가 body-highlighter 경로를 돌출·베벨로 그린 480×954 층. 흰 PNG의 알파만 정보라 앱이 색을 입힌다.
// 윗가슴은 가슴 층의 위쪽, 어깨(shoulders)는 전면·후면 삼각근 층의 바깥쪽(옆 삼각근)을 잘라 그 위에 겹쳐 그린다.
// regions 순서가 그리는 순서다: chest → upperChest, frontShoulders·rearShoulders → shoulders.
export const MAP_ASPECT = 480 / 954
export const muscleMap = {
  front: {
    body: frontBody,
    shade: frontShade,
    light: frontLight,
    regions: {
      adductors: frontAdductors,
      biceps: frontBiceps,
      calves: frontCalves,
      chest: frontChest,
      core: frontCore,
      forearms: frontForearms,
      frontShoulders: frontFrontShoulders,
      quads: frontQuads,
      shoulders: frontShoulders,
      triceps: frontTriceps,
      upperBack: frontUpperBack,
      upperChest: frontUpperChest,
    },
  },
  back: {
    body: backBody,
    shade: backShade,
    light: backLight,
    regions: {
      adductors: backAdductors,
      calves: backCalves,
      forearms: backForearms,
      hamstrings: backHamstrings,
      hips: backHips,
      lats: backLats,
      lowerBack: backLowerBack,
      rearShoulders: backRearShoulders,
      shoulders: backShoulders,
      triceps: backTriceps,
      upperBack: backUpperBack,
    },
  },
} as const
