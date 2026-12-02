import { uuid } from 'expo'

export function newId() {
  return uuid.v4()
}
