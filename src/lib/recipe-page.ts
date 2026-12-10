import { MAX_RECIPE_INGREDIENTS, type ImportedRecipe } from './recipes'

const MAX_HTML_SIZE = 3 * 1024 * 1024
const RECIPE_PATHS = new Map([
  ['toprecepty.cz', /^\/recept\/\d+-[^/]+\/?$/],
  ['apetitonline.cz', /^\/recept\/[^/]+\/?$/],
  ['allrecipes.com', /^\/(?:recipe\/\d+\/[^/]+|[\w-]+-recipe-\d+)\/?$/],
  ['bbcgoodfood.com', /^\/recipes\/[^/]+\/?$/],
])

export function recipePageUrl(value: string): URL | null {
  const link = value.trim()
  if (!link || link.length > 2048) return null
  let url: URL
  try { url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(link) ? link : `https://${link}`) } catch { return null }
  const host = url.hostname.replace(/^www\./, '')
  const provider = host === 'goodfood.com' ? 'bbcgoodfood.com' : host
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !RECIPE_PATHS.get(provider)?.test(url.pathname)) return null
  if (host === 'goodfood.com') url.hostname = 'www.bbcgoodfood.com'
  url.search = ''
  url.hash = ''
  return url
}

function readMarkup(html: string) {
  // Keep the entire page in inert template content. Only plain text leaves the template.
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content
}

function normalizeText(text: string | null | undefined) {
  return (text ?? '').replace(/\s+/g, ' ').trim()
}

function plainText(value: string) {
  const markup = readMarkup(value.replace(/<(?:br\s*\/?|\/(?:p|li|div))>/gi, '$& '))
  markup.querySelectorAll('script, style').forEach((node) => node.remove())
  return normalizeText(markup.textContent)
}

function servingCount(value: unknown): number | null {
  for (const item of [value].flat()) {
    const raw = typeof item === 'number' ? String(item) : typeof item === 'string' ? plainText(item) : ''
    const match = raw.match(/^(?:(?:serves|makes|yields|porce)[:\s]+)?(\d{1,4})(?:\s*\p{L}[\p{L}\s]*)?$/iu)
    if (!match) continue
    const count = Number(match[1])
    if (count >= 1 && count <= 1000) return count
  }
  return null
}

function recipeNodes(value: unknown, depth = 0): Record<string, unknown>[] {
  if (!value || typeof value !== 'object' || depth > 16) return []
  if (Array.isArray(value)) return value.flatMap((item) => recipeNodes(item, depth + 1))
  const record = value as Record<string, unknown>
  if ([record['@type']].flat().some((type) => typeof type === 'string' && /^(?:https?:\/\/schema\.org\/)?Recipe$/.test(type))) return [record]
  return [record['@graph'], record.mainEntity].flatMap((item) => recipeNodes(item, depth + 1))
}

function instructionSteps(value: unknown, depth = 0): string[] {
  if (depth > 16) return []
  if (typeof value === 'string') return [plainText(value)]
  if (!value || typeof value !== 'object') return []
  if (Array.isArray(value)) return value.flatMap((item) => instructionSteps(item, depth + 1))
  const record = value as Record<string, unknown>
  return instructionSteps(record.itemListElement ?? record.text, depth + 1)
}

function structuredRecipe(page: DocumentFragment) {
  for (const script of page.querySelectorAll('script[type="application/ld+json"]')) {
    let data: unknown
    try { data = JSON.parse(script.textContent ?? '') } catch { continue }
    for (const node of recipeNodes(data)) {
      if (typeof node.name !== 'string' || !Array.isArray(node.recipeIngredient)) continue
      const name = plainText(node.name)
      const ingredients = node.recipeIngredient.flatMap((item) => typeof item === 'string' ? [plainText(item)] : [])
        .filter((line) => line && !line.endsWith(':'))
      if (!name || !ingredients.length) continue
      return {
        name, ingredients, servings: servingCount(node.recipeYield),
        instructions: formatSteps(instructionSteps(node.recipeInstructions).filter(Boolean)),
      }
    }
  }
  return null
}

function formatSteps(steps: string[]) {
  return steps.length > 1 ? steps.map((step, index) => `${index + 1}. ${step}`).join('\n\n') : steps[0] ?? ''
}

function topreceptyRecipe(page: DocumentFragment) {
  const name = normalizeText(page.querySelector('.b-recipe-info__title')?.textContent)
  const rows = page.querySelectorAll('#ingredients .b-ingredients__item:not(.b-ingredients__item--title) .b-ingredients__label')
  const ingredients = Array.from(rows, (label) => {
    // The print copy uses the default weights. Prefer the visible weight for the selected batch count.
    if (label.querySelector('[data-portions-target="value"]')) label.querySelector('.u-print')?.remove()
    return normalizeText(label.textContent)
  }).filter(Boolean)
  if (!name || !ingredients.length) return null
  const servings = servingCount(page.querySelector('#ingredients [data-portions-target="portion"]')?.textContent)
  const steps = Array.from(page.querySelectorAll('#steps .b-steps__text'), (step) => normalizeText(step.textContent)).filter(Boolean)
  return { name, ingredients, servings, instructions: formatSteps(steps) }
}

export function parseRecipePage(html: string, fallbackUrl?: URL): ImportedRecipe {
  if (html.length > MAX_HTML_SIZE) throw { hint: 'page_too_large' }
  const page = readMarkup(html)
  const canonical = page.querySelector('link[rel="canonical"]')?.getAttribute('href')
  const sourceUrl = (fallbackUrl ?? recipePageUrl(canonical ?? ''))?.href ?? null
  const visible = topreceptyRecipe(page)
  const structured = !visible?.instructions || visible.servings === null ? structuredRecipe(page) : null
  const recipe = visible ?? structured
  if (!recipe) throw { hint: 'recipe_missing' }
  if (recipe.ingredients.length > MAX_RECIPE_INGREDIENTS) throw { hint: 'recipe_too_many_ingredients' }
  return {
    name: recipe.name.slice(0, 120), ingredients: recipe.ingredients.map((line) => line.slice(0, 300)),
    servings: recipe.servings ?? structured?.servings ?? null, instructions: recipe.instructions || structured?.instructions || '',
    sourceUrl,
  }
}

export async function readRecipeFile(file: File) {
  if (file.size > MAX_HTML_SIZE) throw { hint: 'page_too_large' }
  return parseRecipePage(await file.text())
}

export async function fetchRecipePage(link: string, signal: AbortSignal) {
  const url = recipePageUrl(link)
  if (!url) throw { hint: 'unsupported_url' }
  let response: Response
  try {
    response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) })
  } catch {
    if (signal.aborted) throw signal.reason
    throw { hint: 'page_blocked' }
  }
  const sourceUrl = recipePageUrl(response.url)
  if (!response.ok || !response.body || !sourceUrl) throw { hint: 'page_unavailable' }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let html = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > MAX_HTML_SIZE) {
      await reader.cancel()
      throw { hint: 'page_too_large' }
    }
    html += decoder.decode(value, { stream: true })
  }
  return parseRecipePage(html + decoder.decode(), sourceUrl)
}
