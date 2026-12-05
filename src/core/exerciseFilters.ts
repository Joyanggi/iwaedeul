/** Catalog labels can combine equipment with a middle dot. Filter by each usable item. */
export function equipmentTags(label: string | undefined): string[] {
  return label?.split('·').map((item) => item.trim()).filter(Boolean) ?? []
}

/** The bundled routines and the public catalog use different names for these same groups. */
export function filterMuscleName(label: string): string {
  const name = label.trim()
  if (name === '대퇴사두근') return '대퇴사두'
  if (name === '복근·코어') return '코어'
  return name
}
