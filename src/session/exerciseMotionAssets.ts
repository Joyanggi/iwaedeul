import { NativeFormDemo } from '../ui/NativeFormDemo'

const movements = {
  incline: { muscle: '상부 가슴', ids: ['incline-chest-press', 'gymbox-incline', 'gymbox-usp-incline', 'gymbox-super-incline', 'library-leverage-incline-chest-press'] },
  press: { muscle: '가슴', ids: ['flat-chest-press', 'gymbox-wide-chest', 'gymbox-optima-chest', 'library-leverage-chest-press'] },
  fly: { muscle: '가슴', ids: ['pec-deck-fly', 'gymbox-pec-fly', 'gymbox-lf-pec-fly'] },
  rear: { muscle: '후면 어깨', ids: ['rear-delt-fly', 'gymbox-rear-fly'] },
  lateral: { muscle: '측면 어깨', ids: ['lateral-raise', 'library-side-lateral-raise'] },
  overhead: { muscle: '전면 어깨', ids: ['shoulder-press', 'gymbox-shoulder', 'gymbox-hoist-shoulder', 'gymbox-technogym-shoulder', 'library-leverage-shoulder-press'] },
  hammer: { muscle: '상완근', ids: ['gymbox-hammer-curl', 'library-hammer-curls'] },
  extension: { muscle: '대퇴사두근', ids: ['leg-extension', 'gymbox-leg-extension'] },
} as const

export function motionFor(id: string) {
  if (!NativeFormDemo) return undefined
  for (const [movement, demo] of Object.entries(movements)) {
    if (demo.ids.some((candidate) => candidate === id)) return { movement, muscle: demo.muscle }
  }
  return undefined
}
