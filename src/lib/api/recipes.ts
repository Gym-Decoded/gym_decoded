import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase, type Client } from '../../utils/supabase'
import type { Tables } from '../../types/database'
import { unwrap } from '../errors'
import type { MealType } from '../nutrition'
import type { ImportedRecipe, RecipeIngredient } from '../recipes'
import { insertOnce } from './writes'

export type RecipeFood = Pick<Tables<'foods'>, 'id' | 'name' | 'brand' | 'base_unit' | 'nutrients' | 'image_url'>

export interface RecipeInput {
  name: string
  servings: number
  ingredients: RecipeIngredient[]
  source_url: string | null
  instructions: string | null
  photo_data?: string | null
}

export function createRecipesApi(client: Client) {
  async function listRecipes(offset = 0) {
    const result = await client.from('recipes').select('id, name, servings, nutrients_per_serving, photo_data', { count: 'exact' })
      .order('name').order('id').range(offset, offset + RECIPE_PAGE - 1)
    return { rows: unwrap(result), count: result.count ?? 0 }
  }

  async function getRecipe(id: number) {
    return unwrap(await client.from('recipes').select('*').eq('id', id).maybeSingle())
  }

  async function saveRecipe(requestId: string, id: number | null, input: RecipeInput) {
    const values = { ...input, ingredients: input.ingredients.map((item) => ({ ...item })) }
    if (id !== null) return unwrap(await client.from('recipes').update(values).eq('id', id).select('id').single())
    return insertOnce<{ id: number }>(
      client.from('recipes').insert({ ...values, client_request_id: requestId }).select('id').single(),
      () => client.from('recipes').select('id').eq('client_request_id', requestId).single(),
    )
  }

  async function deleteRecipe(id: number) {
    unwrap(await client.from('recipes').delete().eq('id', id))
  }

  async function logRecipe(requestId: string, id: number, day: string, meal: MealType, servings: number) {
    return unwrap(await client.rpc('log_recipe', {
      p_recipe_id: id, p_day: day, p_meal: meal, p_servings: servings, p_client_request_id: requestId,
    }))
  }

  async function importRecipe(url: string): Promise<ImportedRecipe> {
    const result = await client.functions.invoke<ImportedRecipe>('import-recipe', { body: { url } })
    if (result.error instanceof FunctionsHttpError) {
      const body = await result.error.context.json().catch(() => null)
      const hint = typeof body?.error === 'string' ? body.error : undefined
      throw { hint, status: result.error.context.status }
    }
    if (result.error || !result.data) throw result.error ?? new Error('Empty recipe import')
    return result.data
  }

  return { listRecipes, getRecipe, saveRecipe, deleteRecipe, logRecipe, importRecipe }
}

export const RECIPE_PAGE = 24
export const { listRecipes, getRecipe, saveRecipe, deleteRecipe, logRecipe, importRecipe } = createRecipesApi(supabase)
