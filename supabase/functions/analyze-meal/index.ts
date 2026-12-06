// Voice / photo meal capture: transcribes dictation (if only audio was uploaded), asks an OpenAI-compatible model
// for ingredients, amounts and nutrients, suggests matching catalogue foods and stores the editable draft.
//
// POST { "draft_id": "<uuid>" } with the user's access token.
// Env: AI_API_KEY, AI_BASE_URL (default https://api.openai.com/v1), AI_MODEL (default gpt-4o-mini),
//      AI_TRANSCRIBE_MODEL (default whisper-1).

import { adminClient, env, HttpError, json, serve, userClient } from '../_shared/supabase.ts'

const BUCKET = 'meal-captures'
const NUTRIENT_KEYS = ['energy-kcal', 'proteins', 'carbohydrates', 'sugars', 'starch', 'fat', 'saturated-fat', 'fiber', 'salt'] as const

type DraftItem = {
  name: string
  quantity: number
  base_unit: 'g' | 'ml'
  confidence: number
  nutrients: Record<string, number>
  search_query: string
  suggested_food?: { food_id: number; name: string; brand: string | null; energy_kcal_per_100: number | null } | null
}

const SYSTEM_PROMPT = `Jsi nutriční asistent fitness deníku Gym Decoded. Z popisu nebo fotografie jídla urči jednotlivé ingredience.
Vrať pouze JSON ve tvaru:
{"items":[{"name":"česky pojmenovaná položka","search_query":"krátký dotaz pro vyhledání v databázi potravin",
"quantity":<odhad množství v g nebo ml>,"base_unit":"g"|"ml","confidence":<0..1>,
"nutrients":{"energy-kcal":..,"proteins":..,"carbohydrates":..,"sugars":..,"starch":..,"fat":..,"saturated-fat":..,"fiber":..,"salt":..}}]}
Hodnoty nutrients jsou pro celé uvedené množství (ne na 100 g), v gramech, energie v kcal. Nápoje uváděj v ml.
Pokud jídlo nelze rozpoznat, vrať {"items":[]}.`

function aiUrl(path: string): string {
  return `${(Deno.env.get('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '')}${path}`
}

async function transcribe(audio: Blob, fileName: string): Promise<string> {
  const form = new FormData()
  form.append('file', audio, fileName)
  form.append('model', Deno.env.get('AI_TRANSCRIBE_MODEL') ?? 'whisper-1')
  form.append('language', 'cs')
  const res = await fetch(aiUrl('/audio/transcriptions'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('AI_API_KEY')}` },
    body: form,
  })
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${await res.text()}`)
  const body = await res.json()
  return String(body.text ?? '').trim()
}

async function toDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(binary)}`
}

async function estimate(content: unknown): Promise<unknown[]> {
  const res = await fetch(aiUrl('/chat/completions'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('AI_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content },
      ],
    }),
  })
  if (!res.ok) throw new Error(`Model request failed (${res.status}): ${await res.text()}`)
  const body = await res.json()
  const parsed = JSON.parse(body.choices?.[0]?.message?.content ?? '{}')
  return Array.isArray(parsed.items) ? parsed.items : []
}

function sanitize(raw: unknown): DraftItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const name = String(item.name ?? '').trim().slice(0, 200)
  const quantity = Number(item.quantity)
  if (!name || !(quantity > 0) || quantity > 10000) return null

  const source = (item.nutrients ?? {}) as Record<string, unknown>
  const nutrients: Record<string, number> = {}
  for (const key of NUTRIENT_KEYS) {
    const value = Number(source[key])
    if (Number.isFinite(value) && value >= 0) nutrients[key] = Math.round(value * 10) / 10
  }
  if (nutrients['energy-kcal'] === undefined) return null

  return {
    name,
    quantity: Math.round(quantity),
    base_unit: item.base_unit === 'ml' ? 'ml' : 'g',
    confidence: Math.min(1, Math.max(0, Number(item.confidence) || 0.5)),
    nutrients,
    search_query: typeof item.search_query === 'string' ? item.search_query.slice(0, 80) : name,
  }
}

serve(async (req) => {
  const { client, userId } = await userClient(req)
  const { draft_id: draftId } = await req.json().catch(() => ({}))
  if (typeof draftId !== 'string') throw new HttpError(400, 'draft_id is required')

  // Claiming the draft is one conditional update, so two concurrent requests never analyse it twice.
  const admin = adminClient()
  const { data: draft, error } = await admin
    .from('food_capture_drafts')
    .update({ status: 'processing', error: null })
    .eq('id', draftId)
    .eq('user_id', userId)
    .in('status', ['pending', 'failed', 'ready'])
    .select()
    .maybeSingle()
  if (error) throw error
  if (!draft) {
    const { data: current } = await client.from('food_capture_drafts').select('status').eq('id', draftId).maybeSingle()
    throw current ? new HttpError(409, `Draft is ${current.status}`) : new HttpError(404, 'Draft not found')
  }

  try {
    let transcript: string | null = draft.transcript
    let content: unknown

    if (draft.kind === 'voice') {
      if (!transcript) {
        if (!draft.media_path) throw new HttpError(400, 'Voice draft needs a transcript or an audio file')
        const { data: audio, error: dlError } = await admin.storage.from(BUCKET).download(draft.media_path)
        if (dlError) throw dlError
        transcript = await transcribe(audio, draft.media_path.split('/').pop() ?? 'audio.webm')
      }
      content = `Nadiktované jídlo: ${transcript}`
    } else {
      if (!draft.media_path) throw new HttpError(400, 'Photo draft needs an image')
      const { data: image, error: dlError } = await admin.storage.from(BUCKET).download(draft.media_path)
      if (dlError) throw dlError
      content = [
        { type: 'text', text: transcript ? `Fotografie jídla. Poznámka uživatele: ${transcript}` : 'Fotografie jídla.' },
        { type: 'image_url', image_url: { url: await toDataUrl(image) } },
      ]
    }

    const items = (await estimate(content)).map(sanitize).filter((item): item is DraftItem => item !== null)

    // Suggest a catalogue match per item (searched as the user, so only visible foods are offered).
    for (const item of items) {
      const { data: matches } = await client.rpc('search_foods', { p_query: item.search_query, p_limit: 1 })
      const match = matches?.[0]
      item.suggested_food = match
        ? { food_id: match.id, name: match.name, brand: match.brand, energy_kcal_per_100: match.energy_kcal }
        : null
    }

    const { data: updated, error: updateError } = await admin
      .from('food_capture_drafts')
      .update({ status: 'ready', transcript, result: { items } })
      .eq('id', draftId)
      .eq('user_id', userId)
      .select()
      .single()
    if (updateError) throw updateError
    return json(updated)
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : String(failure)
    await admin.from('food_capture_drafts').update({ status: 'failed', error: message.slice(0, 500) }).eq('id', draftId)
    throw failure
  }
})
