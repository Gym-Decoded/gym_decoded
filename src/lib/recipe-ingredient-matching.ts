import { searchFoods } from './api/diary'
import type { RecipeFood } from './api/recipes'
import { importedIngredient, numericNutrients } from './recipes'

const INGREDIENT_NAMES = [
  ['ovesné vločky|ovesných vloček|rolled oats|porridge oats', 'Ovesné vločky suché'],
  ['řecký jogurt|řeckého jogurtu|greek yogurt|greek yoghurt', 'Bílý jogurt řeckého typu'],
  ['bílého jogurtu|plain yogurt|plain yoghurt', 'Bílý jogurt'],
  ['chia semínka|chia semínek|chia seeds', 'Chia semínka'],
  ['banánu|banány|banana|bananas', 'Banán'],
  ['avokáda|avocado|avocados', 'Avokádo'],
  ['jahod|strawberries|strawberry', 'Jahody'],
  ['mrkve|carrot|carrots', 'Mrkev'],
  ['česneku|garlic', 'Česnek'],
  ['cibule|onion|onions', 'Cibule'],
  ['mléka|milk', 'Mléko'],
  ['hladké mouky|plain flour|all-purpose flour|all purpose flour', 'Pšeničná mouka hladká|Hladká mouka'],
  ['polohrubé mouky', 'Pšeničná mouka polohrubá|Polohrubá mouka'],
  ['hrubé mouky', 'Pšeničná mouka hrubá|Hrubá mouka'],
  ['velká vejce|large eggs|large egg|eggs|egg|vejce', 'Slepičí vejce syrové'],
  ['olej olivový|olivového oleje|olive oil', 'Olivový olej|Extra panenský olivový olej'],
  ['slunečnicového oleje|sunflower oil', 'Slunečnicový olej'],
  ['másla', 'Máslo|Máslo nesolené|Nesolené máslo'],
  ['nesoleného másla|unsalted butter', 'Máslo nesolené|Nesolené máslo'],
  ['moučkového cukru', 'Moučkový cukr|Cukr moučka'],
  ['jemně strouhaných lískových oříšků|lískových oříšků', 'Lískové ořechy'],
  ['cukru krupice|caster sugar', 'Cukr krupice'],
  ['soli|salt', 'Sůl'],
  ['skořice mletá|cinnamon|ground cinnamon', 'Skořice'],
  ['baking powder', 'Kypřicí prášek do pečiva|Prášek do pečiva'],
] as const

function normalizedName(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\d]+/gu, ' ').trim().split(/\s+/).sort().join(' ')
}

function inflectedName(name: string) {
  return name.split(' ').map((word) => word.replace(/^([a-z]{4,}?)(?:eho|iho|emu|imu|ych|ymi|imi|ou|ech|ich|em|am|[uaoeyi])$/, '$1'))
    .sort().join(' ')
}

const aliases = new Map(INGREDIENT_NAMES.flatMap(([names, foods]) =>
  names.split('|').map((name) => [normalizedName(name), foods.split('|')] as const),
))

export async function matchRecipeIngredients(lines: string[], signal: AbortSignal) {
  const searches = new Map<string, Promise<RecipeFood[]>>()

  function search(name: string) {
    let candidates = searches.get(name)
    if (!candidates) {
      candidates = searchFoods(name, null, 0, signal).then((foods) =>
        foods.filter((food) => Object.hasOwn(numericNutrients(food.nutrients), 'energy-kcal')),
      ).catch(() => [])
      searches.set(name, candidates)
    }
    return candidates
  }

  async function match(sourceText: string) {
    const parsed = importedIngredient(sourceText)
    const sourceName = normalizedName(parsed.query)
    const names = new Set([sourceName, ...(aliases.get(sourceName) ?? []).map(normalizedName)])
    let otherUnit: RecipeFood | null = null
    for (const name of names) {
      if (signal.aborted) break
      if (name.length < 2 || name.length > 100) continue
      for (const food of await search(name)) {
        if (normalizedName(food.name) !== name) continue
        if (!parsed.unit || food.base_unit === parsed.unit) return { ...parsed, sourceText, food }
        otherUnit ??= food
      }
    }

    // Inflected forms may match, but only if all words identify a single catalogue name.
    const stems = inflectedName(sourceName)
    if (!otherUnit && !signal.aborted && stems.length >= 4 && stems.length <= 100) {
      const candidates = (await search(stems)).filter((food) => inflectedName(normalizedName(food.name)) === stems)
      if (new Set(candidates.map((food) => normalizedName(food.name))).size === 1) {
        const food = candidates.find((candidate) => candidate.base_unit === parsed.unit) ?? candidates[0]!
        return { ...parsed, sourceText, food }
      }
    }
    return { ...parsed, sourceText, food: otherUnit }
  }

  const matched: Awaited<ReturnType<typeof match>>[] = []
  for (let i = 0; i < lines.length && !signal.aborted; i += 5) {
    matched.push(...await Promise.all(lines.slice(i, i + 5).map(match)))
  }
  return matched
}
