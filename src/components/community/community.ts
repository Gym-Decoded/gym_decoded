export type CommunityPlatform = 'mobile' | 'desktop'

export type CommunityAddMethod = 'search' | 'qr'

export type CommunityOverviewTab = 'friends' | 'requests'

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
