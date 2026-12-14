import backAdductorsGlow from '../../assets/muscle-map/back-adductors-glow.png'
import backAdductors from '../../assets/muscle-map/back-adductors.png'
import backBody from '../../assets/muscle-map/back-body.png'
import backCalvesGlow from '../../assets/muscle-map/back-calves-glow.png'
import backCalves from '../../assets/muscle-map/back-calves.png'
import backForearmsGlow from '../../assets/muscle-map/back-forearms-glow.png'
import backForearms from '../../assets/muscle-map/back-forearms.png'
import backHamstringsGlow from '../../assets/muscle-map/back-hamstrings-glow.png'
import backHamstrings from '../../assets/muscle-map/back-hamstrings.png'
import backHipsGlow from '../../assets/muscle-map/back-hips-glow.png'
import backHips from '../../assets/muscle-map/back-hips.png'
import backLatsGlow from '../../assets/muscle-map/back-lats-glow.png'
import backLats from '../../assets/muscle-map/back-lats.png'
import backLowerBackGlow from '../../assets/muscle-map/back-lowerBack-glow.png'
import backLowerBack from '../../assets/muscle-map/back-lowerBack.png'
import backRearShouldersGlow from '../../assets/muscle-map/back-rearShoulders-glow.png'
import backRearShoulders from '../../assets/muscle-map/back-rearShoulders.png'
import backShouldersGlow from '../../assets/muscle-map/back-shoulders-glow.png'
import backShoulders from '../../assets/muscle-map/back-shoulders.png'
import backTricepsGlow from '../../assets/muscle-map/back-triceps-glow.png'
import backTriceps from '../../assets/muscle-map/back-triceps.png'
import backUpperBackGlow from '../../assets/muscle-map/back-upperBack-glow.png'
import backUpperBack from '../../assets/muscle-map/back-upperBack.png'
import frontAdductorsGlow from '../../assets/muscle-map/front-adductors-glow.png'
import frontAdductors from '../../assets/muscle-map/front-adductors.png'
import frontBicepsGlow from '../../assets/muscle-map/front-biceps-glow.png'
import frontBiceps from '../../assets/muscle-map/front-biceps.png'
import frontBody from '../../assets/muscle-map/front-body.png'
import frontCalvesGlow from '../../assets/muscle-map/front-calves-glow.png'
import frontCalves from '../../assets/muscle-map/front-calves.png'
import frontChestGlow from '../../assets/muscle-map/front-chest-glow.png'
import frontChest from '../../assets/muscle-map/front-chest.png'
import frontCoreGlow from '../../assets/muscle-map/front-core-glow.png'
import frontCore from '../../assets/muscle-map/front-core.png'
import frontForearmsGlow from '../../assets/muscle-map/front-forearms-glow.png'
import frontForearms from '../../assets/muscle-map/front-forearms.png'
import frontFrontShouldersGlow from '../../assets/muscle-map/front-frontShoulders-glow.png'
import frontFrontShoulders from '../../assets/muscle-map/front-frontShoulders.png'
import frontQuadsGlow from '../../assets/muscle-map/front-quads-glow.png'
import frontQuads from '../../assets/muscle-map/front-quads.png'
import frontShouldersGlow from '../../assets/muscle-map/front-shoulders-glow.png'
import frontShoulders from '../../assets/muscle-map/front-shoulders.png'
import frontTricepsGlow from '../../assets/muscle-map/front-triceps-glow.png'
import frontTriceps from '../../assets/muscle-map/front-triceps.png'
import frontUpperBackGlow from '../../assets/muscle-map/front-upperBack-glow.png'
import frontUpperBack from '../../assets/muscle-map/front-upperBack.png'
import frontUpperChestGlow from '../../assets/muscle-map/front-upperChest-glow.png'
import frontUpperChest from '../../assets/muscle-map/front-upperChest.png'

// scripts/blender/muscle_map.py가 body-highlighter 경로를 평면으로 그린 480×954 층(그림 B 평면 + 번짐, PLAN v2.9 22절 MM2).
// 흰 PNG의 알파만 정보라 앱이 색을 입힌다. body는 조각 사이 틈(근육 선)이 남은 몸, regions는 단단한 부위(부위 미니 그림),
// glow는 부위 안은 꽉 칠하고 바깥으로만 번진 층(지도). 윗가슴은 가슴 층의 위쪽, 어깨(shoulders)는 전면·후면 삼각근 층의
// 바깥쪽(옆 삼각근)을 잘라 그 위에 겹쳐 그린다. 키 순서가 같은 단계 안에서 그리는 순서다: chest → upperChest, frontShoulders·rearShoulders → shoulders.
export const MAP_ASPECT = 480 / 954
export const muscleMap = {
  front: {
    body: frontBody,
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
    glow: {
      adductors: frontAdductorsGlow,
      biceps: frontBicepsGlow,
      calves: frontCalvesGlow,
      chest: frontChestGlow,
      core: frontCoreGlow,
      forearms: frontForearmsGlow,
      frontShoulders: frontFrontShouldersGlow,
      quads: frontQuadsGlow,
      shoulders: frontShouldersGlow,
      triceps: frontTricepsGlow,
      upperBack: frontUpperBackGlow,
      upperChest: frontUpperChestGlow,
    },
  },
  back: {
    body: backBody,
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
    glow: {
      adductors: backAdductorsGlow,
      calves: backCalvesGlow,
      forearms: backForearmsGlow,
      hamstrings: backHamstringsGlow,
      hips: backHipsGlow,
      lats: backLatsGlow,
      lowerBack: backLowerBackGlow,
      rearShoulders: backRearShouldersGlow,
      shoulders: backShouldersGlow,
      triceps: backTricepsGlow,
      upperBack: backUpperBackGlow,
    },
  },
} as const
