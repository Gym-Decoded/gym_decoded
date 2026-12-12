import { PASSWORD_MIN_LENGTH } from './validation'

interface ErrorLike {
  message?: string
  code?: string
  hint?: string | null
  status?: number
  name?: string
}

const AUTH_MESSAGES: Array<[string, string]> = [
  ['Invalid login credentials', 'Nesprávný e-mail nebo heslo.'],
  ['Email not confirmed', 'E-mail zatím není potvrzený. Otevři odkaz z potvrzovacího e-mailu.'],
  ['User already registered', 'Účet se nepodařilo založit. Zkus se přihlásit nebo obnovit heslo.'],
  ['Token has expired or is invalid', 'Odkaz nebo kód vypršel nebo už byl použit. Požádej o nový.'],
  ['Email link is invalid or has expired', 'Odkaz vypršel nebo už byl použit. Požádej o nový.'],
  ['New password should be different', 'Nové heslo musí být jiné než současné.'],
  ['Password should be at least', `Heslo musí mít alespoň ${PASSWORD_MIN_LENGTH} znaků.`],
  ['Email rate limit exceeded', 'Odeslali jsme příliš mnoho e-mailů. Zkus to prosím později.'],
  ['For security purposes', 'Z bezpečnostních důvodů to zkus znovu za chvíli.'],
  ['Auth session missing', 'Přihlášení vypršelo. Přihlas se prosím znovu.'],
  ['Unable to validate email address', 'Zadej platný e-mail.'],
  ['Password update requires reauthentication', 'Pro změnu hesla zadej kód, který jsme ti poslali e-mailem.'],
]

const HINT_MESSAGES: Record<string, string> = {
  username_blocked: 'Zvol jiné uživatelské jméno. Tento tag je nevhodný nebo vyhrazený.',
  display_name_blocked: 'Zvol jiné zobrazované jméno. Toto jméno je nevhodné nebo vyhrazené.',
  profile_name_rate_limit: 'Mezi změnami jména a tagu počkej alespoň 30 sekund.',
  friend_requests_disabled: 'Tento uživatel nepřijímá nové žádosti o přátelství.',
  coach_unavailable: 'Tento trenér teď nepřijímá nové žádosti.',
  coach_mode_disabled: 'Pro přijetí žádosti zapni trenérský režim.',
  coaching_unavailable: 'Tato trenérská spolupráce už není dostupná.',
  coaching_access_changed: 'Klient ti už nepovoluje zápis do této části deníku.',
  sales_disabled: 'Prodej zatím není spuštěný. Objednávku zatím nelze odeslat.',
  price_changed: 'Cena se mezitím změnila. Zkontroluj prosím nový souhrn.',
  unavailable: 'Některé zboží už není dostupné. Uprav prosím košík.',
  reauthenticate: 'Pro tuto akci se prosím znovu přihlas heslem.',
  storage_not_empty: 'Nepodařilo se smazat všechny soubory účtu. Zkus to prosím znovu.',
  saved_meal_entries_unavailable: 'Některé z vybraných potravin už nejsou dostupné. Zkus načíst deník znovu.',
  previous_diary_meal_empty: 'V této části předchozího dne už nejsou žádné položky ke kopírování.',
  unsupported_url: 'Vlož HTTPS odkaz na konkrétní recept z podporovaného webu.',
  page_unavailable: 'Stránku se nepodařilo načíst. Zkontroluj odkaz a zkus to znovu.',
  page_blocked: 'Prohlížeč stránku přímo nenačetl. Recept můžeš načíst z uloženého souboru HTML.',
  page_too_large: 'Stránka je pro načtení příliš velká.',
  recipe_missing: 'Na této stránce se nepodařilo najít název a seznam surovin.',
  recipe_too_many_ingredients: 'Recept obsahuje víc než 50 surovin.',
  workout_post_limit: 'Dnes už jsi zveřejnil/a dva tréninky. Další můžeš přidat zítra.',
  workout_post_photo: 'Fotku se nepodařilo uložit. Zkus vybrat jinou.',
  workout_post_unavailable: 'Tento příspěvek už není dostupný.',
  workout_post_comment_length: 'Komentář musí mít 1 až 500 znaků.',
  workout_post_comment_unavailable: 'Komentář, na který odpovídáš, už není dostupný.',
}

export function isNetworkError(error: unknown): boolean {
  const e = error as ErrorLike | undefined
  const message = e?.message ?? ''
  return (
    e?.name === 'AuthRetryableFetchError' ||
    (e?.name === 'TypeError' && /fetch|network|load/i.test(message)) ||
    /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(message)
  )
}

/** Safe Czech message: never echoes raw server text that could reveal internals or account existence. */
export function errorMessage(error: unknown, fallback = 'Něco se nepovedlo. Zkus to prosím znovu.'): string {
  if (!error) return fallback
  const e = error as ErrorLike
  if (e.hint && HINT_MESSAGES[e.hint]) return HINT_MESSAGES[e.hint]!
  if (isNetworkError(e)) return 'Nelze se připojit k serveru. Zkontroluj připojení a zkus to znovu.'
  const message = e.message ?? ''
  for (const [prefix, text] of AUTH_MESSAGES) {
    if (message.startsWith(prefix)) return text
  }
  if (e.status === 429 || e.code === 'PT429') return 'Příliš mnoho požadavků. Zkus to za chvíli.'
  if (e.code === '42501' || e.status === 401 || e.status === 403) return 'K této akci nemáš oprávnění nebo vypršelo přihlášení.'
  if (e.code === '23505') return 'Tento záznam už existuje.'
  if (e.code === '22P02' && message === 'invalid input value for enum log_source: "quick_add"') {
    return 'Rychlý zápis zatím není na tomto serveru dostupný.'
  }
  if (e.code === '23514' || e.code === '22023' || e.code === '22P02' || e.code === '22003') return 'Zadané hodnoty nejsou platné.'
  if (e.code === 'P0002' || e.code === 'PGRST116') return 'Záznam nebyl nalezen.'
  if (e.code === '57014') return 'Server odpovídá pomalu. Zkus to prosím znovu.'
  return fallback
}

/** `data` of the success branch of a Supabase result union (the branch whose `error` can be null). */
type SuccessData<R> = R extends { data: infer D; error: infer E } ? (null extends E ? D : never) : never

/** Unwraps a Supabase `{ data, error }` result. */
export function unwrap<R extends { data: unknown; error: unknown }>(result: R): SuccessData<R> {
  if (result.error) throw result.error
  return result.data as SuccessData<R>
}
