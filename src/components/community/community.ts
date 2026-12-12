import type { SharedSnapshot } from '../../lib/api/social'

export type CommunityPlatform = 'mobile' | 'desktop'

export type CommunityAddMethod = 'search' | 'qr'

export type CommunityOverviewTab = 'feed' | 'friends' | 'requests' | 'achievements' | 'clients'

export type CommunityRequestType = 'received' | 'sent'

export const REQUEST_TYPE_LABELS: Record<CommunityRequestType, string> = {
  received: 'Přijaté',
  sent: 'Odeslané',
}

export const REQUEST_TYPES = Object.keys(REQUEST_TYPE_LABELS) as CommunityRequestType[]

/** "Žádosti · 2"; the count is omitted when not provided. */
export function withCount(label: string, count?: number | null): string {
  return count == null ? label : `${label} · ${count}`
}

/** Props of `CommunityFriendCard` for a friend's (or the own preview's) shared snapshot. */
export function friendCardProps(snapshot: SharedSnapshot) {
  return {
    name: snapshot.display_name || snapshot.username,
    handle: `@${snapshot.username}`,
    avatarUrl: snapshot.avatar_url,
    streakDays: snapshot.streak ? snapshot.streak.current : null,
    weightKg: snapshot.weight?.weight_kg ?? null,
    energyKcal: snapshot.energy ? Number(snapshot.energy.energy_kcal) : null,
    proteinG: snapshot.macros ? Number(snapshot.macros.protein_g) : null,
    carbsG: snapshot.macros ? Number(snapshot.macros.carbs_g) : null,
    fatG: snapshot.macros ? Number(snapshot.macros.fat_g) : null,
    achievements: snapshot.achievements,
  }
}

export function hasSharedProfileDetails(snapshot: SharedSnapshot) {
  return Boolean(snapshot.achievements?.length) || Object.values(snapshot.shares).some(Boolean)
}
