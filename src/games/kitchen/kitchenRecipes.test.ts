import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KITCHEN_INGREDIENTS,
  KITCHEN_INGREDIENT_LIST,
  KITCHEN_RECIPES,
  KITCHEN_RECIPE_LIST,
  getDishLabel,
  getIngredientLabel,
  ingredientNeedsChop,
  matchDishRecipe,
} from './kitchenRecipes';

test('defines all 5 raw Moroccan ingredients with exact needsChop flags and FR/EN/AR names', () => {
  assert.equal(KITCHEN_INGREDIENT_LIST.length, 5);
  assert.equal(ingredientNeedsChop('meat'), true);
  assert.equal(ingredientNeedsChop('chicken'), true);
  assert.equal(ingredientNeedsChop('veggies'), true);
  assert.equal(ingredientNeedsChop('dough'), false);
  assert.equal(ingredientNeedsChop('mint_tea'), false);

  for (const ing of KITCHEN_INGREDIENT_LIST) {
    assert.ok(getIngredientLabel(ing.id, 'fr').length > 0);
    assert.ok(getIngredientLabel(ing.id, 'en').length > 0);
    assert.ok(getIngredientLabel(ing.id, 'ar').length > 0);
    assert.equal(KITCHEN_INGREDIENTS[ing.id].id, ing.id);
  }
});

test('defines all 6 authentic Moroccan dishes with exact cook/burn timers, appliances, and points', () => {
  assert.equal(KITCHEN_RECIPE_LIST.length, 6);

  assert.deepEqual(KITCHEN_RECIPES.tagine_meat.ingredients, ['meat']);
  assert.equal(KITCHEN_RECIPES.tagine_meat.appliance, 'majmar_stove');
  assert.equal(KITCHEN_RECIPES.tagine_meat.cookDurationSec, 7);
  assert.equal(KITCHEN_RECIPES.tagine_meat.burnGraceSec, 7);
  assert.equal(KITCHEN_RECIPES.tagine_meat.basePoints, 100);

  assert.deepEqual(KITCHEN_RECIPES.tagine_chicken.ingredients, ['chicken']);
  assert.equal(KITCHEN_RECIPES.tagine_chicken.appliance, 'majmar_stove');
  assert.equal(KITCHEN_RECIPES.tagine_chicken.cookDurationSec, 6);
  assert.equal(KITCHEN_RECIPES.tagine_chicken.burnGraceSec, 7);
  assert.equal(KITCHEN_RECIPES.tagine_chicken.basePoints, 100);

  assert.deepEqual(KITCHEN_RECIPES.tagine_veggies.ingredients, ['veggies']);
  assert.equal(KITCHEN_RECIPES.tagine_veggies.appliance, 'majmar_stove');
  assert.equal(KITCHEN_RECIPES.tagine_veggies.cookDurationSec, 5.5);
  assert.equal(KITCHEN_RECIPES.tagine_veggies.burnGraceSec, 7);
  assert.equal(KITCHEN_RECIPES.tagine_veggies.basePoints, 90);

  assert.deepEqual(KITCHEN_RECIPES.royal_couscous.ingredients, ['meat', 'veggies']);
  assert.equal(KITCHEN_RECIPES.royal_couscous.appliance, 'couscous_pot');
  assert.equal(KITCHEN_RECIPES.royal_couscous.cookDurationSec, 8.5);
  assert.equal(KITCHEN_RECIPES.royal_couscous.burnGraceSec, 8);
  assert.equal(KITCHEN_RECIPES.royal_couscous.basePoints, 180);

  assert.deepEqual(KITCHEN_RECIPES.hot_msemen.ingredients, ['dough']);
  assert.equal(KITCHEN_RECIPES.hot_msemen.appliance, 'griddle_pan');
  assert.equal(KITCHEN_RECIPES.hot_msemen.cookDurationSec, 4.5);
  assert.equal(KITCHEN_RECIPES.hot_msemen.burnGraceSec, 5.5);
  assert.equal(KITCHEN_RECIPES.hot_msemen.basePoints, 80);

  assert.deepEqual(KITCHEN_RECIPES.mint_tea.ingredients, ['mint_tea']);
  assert.equal(KITCHEN_RECIPES.mint_tea.appliance, 'tea_burner');
  assert.equal(KITCHEN_RECIPES.mint_tea.cookDurationSec, 4);
  assert.equal(KITCHEN_RECIPES.mint_tea.burnGraceSec, null);
  assert.equal(KITCHEN_RECIPES.mint_tea.basePoints, 70);

  for (const dish of KITCHEN_RECIPE_LIST) {
    assert.ok(getDishLabel(dish.id, 'fr').length > 0);
    assert.ok(getDishLabel(dish.id, 'en').length > 0);
    assert.ok(getDishLabel(dish.id, 'ar').length > 0);
  }
});

test('matchDishRecipe matches order-independent multi-ingredient Royal Couscous and rejects mismatches', () => {
  assert.equal(matchDishRecipe('couscous_pot', ['veggies', 'meat'])?.id, 'royal_couscous');
  assert.equal(matchDishRecipe('couscous_pot', ['meat', 'veggies'])?.id, 'royal_couscous');
  assert.equal(matchDishRecipe('majmar_stove', ['chicken'])?.id, 'tagine_chicken');
  assert.equal(matchDishRecipe('griddle_pan', ['dough'])?.id, 'hot_msemen');
  assert.equal(matchDishRecipe('tea_burner', ['mint_tea'])?.id, 'mint_tea');
  assert.equal(matchDishRecipe('griddle_pan', ['meat']), null);
});
