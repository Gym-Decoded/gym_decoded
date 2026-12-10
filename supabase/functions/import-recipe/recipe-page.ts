export const MAX_INGREDIENTS = 50

const RECIPE_PATHS = new Map([
  ['toprecepty.cz', /^\/recept\/\d+-[^/]+\/?$/],
  ['apetitonline.cz', /^\/recept\/[^/]+\/?$/],
  ['allrecipes.com', /^\/recipe\/\d+\/[^/]+\/?$/],
  ['bbcgoodfood.com', /^\/recipes\/[^/]+\/?$/],
])

export function recipePageUrl(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length > 2048) return null
  let url: URL
  try { url = new URL(value) } catch { return null }
  const provider = url.hostname.replace(/^www\./, '')
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !RECIPE_PATHS.get(provider)?.test(url.pathname)) return null
  url.search = ''
  url.hash = ''
  return url
}

function plainText(value: string) {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾' }
  return value.replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity: string) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? original
      const hex = entity[1]?.toLowerCase() === 'x'
      const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : original
    })
    .replace(/\s+/g, ' ').trim()
}

function recipeNodes(value: unknown, depth = 0): Record<string, unknown>[] {
  if (!value || typeof value !== 'object' || depth > 16) return []
  if (Array.isArray(value)) return value.flatMap((item) => recipeNodes(item, depth + 1))
  const record = value as Record<string, unknown>
  const types = [record['@type']].flat()
  if (types.some((type) => typeof type === 'string' && /^(?:https?:\/\/schema\.org\/)?Recipe$/.test(type))) return [record]
  return [record['@graph'], record.mainEntity].flatMap((item) => recipeNodes(item, depth + 1))
}

function yieldCount(value: unknown): number | null {
  for (const item of [value].flat()) {
    const raw = typeof item === 'number' ? String(item) : typeof item === 'string' ? plainText(item) : ''
    const match = raw.match(/^(?:(?:serves|makes|yields|porce)[:\s]+)?(\d{1,4})(?:\s*\p{L}[\p{L}\s]*)?$/iu)
    if (!match) continue
    const number = Number(match[1])
    if (number >= 1 && number <= 1000) return number
  }
  return null
}

export function parseRecipePage(html: string) {
  for (const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\stype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(script[1])) continue
    let data: unknown
    try { data = JSON.parse(script[2]) } catch { continue }
    for (const node of recipeNodes(data)) {
      if (typeof node.name !== 'string' || !Array.isArray(node.recipeIngredient)) continue
      const name = plainText(node.name).slice(0, 120)
      const ingredients = node.recipeIngredient.flatMap((item) => typeof item === 'string' ? [plainText(item).slice(0, 300)] : []).filter(Boolean)
      if (name && ingredients.length && ingredients.length <= MAX_INGREDIENTS) {
        return { name, ingredients, servings: yieldCount(node.recipeYield) }
      }
    }
  }
  return null
}
