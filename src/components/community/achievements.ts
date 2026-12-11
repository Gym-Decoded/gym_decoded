export const ACHIEVEMENTS = [
  { id: 'workout', name: 'Síla v pohybu', description: 'Dokončené tréninky' },
  { id: 'diary', name: 'Poctivý deník', description: 'Různé dny se zápisem jídla' },
  { id: 'streak', name: 'Držím tempo', description: 'Nejdelší série přihlášení' },
] as const

export type AchievementId = (typeof ACHIEVEMENTS)[number]['id']

export const MEDAL_TIERS = [
  { value: 1, metal: 'bronze', label: 'Bronz' },
  { value: 2, metal: 'silver', label: 'Stříbro' },
  { value: 3, metal: 'gold', label: 'Zlato' },
  { value: 4, metal: 'diamond', label: 'Diamant' },
] as const

export type MedalMetal = (typeof MEDAL_TIERS)[number]['metal']
