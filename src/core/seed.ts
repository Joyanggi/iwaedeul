import exerciseLibraryJson from '../data/exercise-library.json'
import exerciseLibraryAdditions from '../data/exercise-library-additions.json'
import exercisesJson from '../data/exercises.json'
import { CARDIO_EXERCISES } from './cardio'
import { localizeExercise } from './exerciseSearch'
import type { Exercise, ExerciseCatalogDetails } from './types'

export const BUNDLED_EXERCISES: Exercise[] = [
  ...exercisesJson as Exercise[],
  ...CARDIO_EXERCISES,
  ...exerciseLibraryAdditions as Exercise[],
  ...(exerciseLibraryJson as { id: string; name: string; catalog: ExerciseCatalogDetails }[]).map(({ id, name, catalog }): Exercise => localizeExercise({
    id, name, shortName: name, catalog, cueTip: '',
    ...(catalog.equipment === '맨몸' ? { allowZeroWeight: true } : {}),
  })),
]
