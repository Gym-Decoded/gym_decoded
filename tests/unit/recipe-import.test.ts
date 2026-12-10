import { describe, expect, it } from 'vitest'
import { importedIngredient } from '../../src/lib/recipes'
import { recipePageUrl } from '../../src/lib/recipe-page'

describe('recipe imports', () => {
  it.each([
    ['100g plain flour', 'plain flour', '100', 'g'],
    ['1 500 g mouky', 'mouky', '1500', 'g'],
    ['2 krát 15 g vanilkového proteinu', 'vanilkového proteinu', '30', 'g'],
    ['kelímek řeckého jogurtu cca 250 g', 'řeckého jogurtu', '250', 'g'],
    ['1 cup (125 g) plain flour', 'plain flour', '125', 'g'],
    ['1/2 l mléka', 'mléka', '500', 'ml'],
    ['1½ dl mléka', 'mléka', '150', 'ml'],
    ['2 dkg másla', 'másla', '20', 'g'],
    ['0.25 oz flour', 'flour', '7,09', 'g'],
    ['mouka 100 – 120 g', 'mouka 100 – 120 g', '', undefined],
    ['1/2 šálku kávy', 'kávy', '', undefined],
    ['1 hrnek vloček', 'vloček', '', undefined],
    ['2 large eggs', 'large eggs', '', undefined],
  ])('reads the quantity in %s when it can be converted', (line, query, quantity, unit) => {
    expect(importedIngredient(line)).toEqual({ query, quantity, ...(unit ? { unit } : {}) })
  })

  it('accepts supported recipe pages and drops tracking parameters', () => {
    expect(recipePageUrl('https://www.toprecepty.cz/recept/123-kase/?ref=share#postup')?.href)
      .toBe('https://www.toprecepty.cz/recept/123-kase/')
    expect(recipePageUrl('http://www.toprecepty.cz/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz.invalid/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz:8443/recept/123-kase/')).toBeNull()
    expect(recipePageUrl('https://www.toprecepty.cz/clanky/')).toBeNull()
  })

  it('accepts the Good Food alias, links without a scheme, and newer Allrecipes links', () => {
    expect(recipePageUrl('www.goodfood.com/recipes/easy-pancakes?ref=https://example.com#ingredients')?.href)
      .toBe('https://www.bbcgoodfood.com/recipes/easy-pancakes')
    expect(recipePageUrl('www.apetitonline.cz/recept/avokadova-pomazanka')?.href)
      .toBe('https://www.apetitonline.cz/recept/avokadova-pomazanka')
    expect(recipePageUrl('https://www.allrecipes.com/fluffy-mayo-pancakes-recipe-11979757')?.href)
      .toBe('https://www.allrecipes.com/fluffy-mayo-pancakes-recipe-11979757')
    expect(recipePageUrl('https://www.allrecipes.com/recipes/151/breakfast-and-brunch/pancakes/')).toBeNull()
  })
})
