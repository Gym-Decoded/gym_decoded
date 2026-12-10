import { describe, expect, it } from 'vitest'
import { importedIngredient } from '../../src/lib/recipes'
import { parseRecipePage, recipePageUrl } from '../../supabase/functions/import-recipe/recipe-page'

describe('recipe imports', () => {
  it('reads a recipe in a JSON-LD graph and keeps amounts that need confirmation', () => {
    const html = `<script type="application/ld+json">{"@type":"WebPage"}</script>
      <script type='application/ld+json'>${JSON.stringify({ '@graph': [
        { '@type': 'WebSite' },
        { '@type': ['Thing', 'Recipe'], name: 'Miska &amp; jogurt', recipeYield: 'Makes 2', recipeIngredient: ['0,5 kg jogurtu', '1&nbsp;hrnek vloček'] },
      ] })}</script>`
    const recipe = parseRecipePage(html)
    expect(recipe).toEqual({ name: 'Miska & jogurt', servings: 2, ingredients: ['0,5 kg jogurtu', '1 hrnek vloček'] })
    expect(importedIngredient(recipe!.ingredients[0]!)).toEqual({ query: 'jogurtu', quantity: '500', unit: 'g' })
    expect(importedIngredient(recipe!.ingredients[1]!).quantity).toBe('')
  })

  it('accepts supported recipe pages and drops tracking parameters', () => {
    expect(recipePageUrl('https://www.toprecepty.cz/recept/123-kase/?ref=share#postup')?.href)
      .toBe('https://www.toprecepty.cz/recept/123-kase/')
    expect(recipePageUrl('http://www.toprecepty.cz/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz.invalid/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz:8443/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz/clanky/')).toBeNull()
  })
})
