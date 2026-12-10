import { HttpError, json, serve, userClient } from '../_shared/supabase.ts'
import { parseRecipePage, recipePageUrl } from './recipe-page.ts'

const MAX_PAGE_BYTES = 2_500_000

async function downloadRecipe(initial: URL) {
  let url = initial
  const signal = AbortSignal.timeout(8000)
  for (let hop = 0; hop <= 3; hop++) {
    const response = await fetch(url, { signal, redirect: 'manual', headers: { Accept: 'text/html' } })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location')
      await response.body?.cancel()
      const next = location && recipePageUrl(new URL(location, url).href)
      if (!next) break
      url = next
      continue
    }
    if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('text/html') || !response.body) {
      await response.body?.cancel()
      break
    }

    const decoder = new TextDecoder()
    let html = ''
    let bytes = 0
    const reader = response.body.getReader()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return { url: url.href, html: html + decoder.decode() }
        bytes += value.byteLength
        if (bytes > MAX_PAGE_BYTES) throw new HttpError(413, 'page_too_large')
        html += decoder.decode(value, { stream: true })
      }
    } finally {
      await reader.cancel().catch(() => undefined)
    }
  }
  throw new HttpError(422, 'page_unavailable')
}

serve(async (req) => {
  await userClient(req)
  const body = await req.json().catch(() => null)
  const url = recipePageUrl(body?.url)
  if (!url) throw new HttpError(400, 'unsupported_url')
  const page = await downloadRecipe(url).catch((error) => {
    if (error instanceof HttpError) throw error
    throw new HttpError(422, 'page_unavailable')
  })
  const recipe = parseRecipePage(page.html)
  if (!recipe) throw new HttpError(422, 'recipe_missing')
  return json({ ...recipe, sourceUrl: page.url })
})
