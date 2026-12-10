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

test('defines all 9 Moroccan ingredients with exact needsChop flags and FR/EN/AR names', () => {
  assert.equal(KITCHEN_INGREDIENT_LIST.length, 9);
  assert.equal(ingredientNeedsChop('meat'), true);
  assert.equal(ingredientNeedsChop('chicken'), true);
  assert.equal(ingredientNeedsChop('veggies'), true);
  assert.equal(ingredientNeedsChop('dough'), false);
  assert.equal(ingredientNeedsChop('mint_tea'), false);
  assert.equal(ingredientNeedsChop('tea_seeds'), false);
  assert.equal(ingredientNeedsChop('sugar'), false);
  assert.equal(ingredientNeedsChop('sauce'), false);
  assert.equal(ingredientNeedsChop('cheese'), false);

  for (const ing of KITCHEN_INGREDIENT_LIST) {
    assert.ok(getIngredientLabel(ing.id, 'fr').length > 0);
    assert.ok(getIngredientLabel(ing.id, 'en').length > 0);
    assert.ok(getIngredientLabel(ing.id, 'ar').length > 0);
    assert.equal(KITCHEN_INGREDIENTS[ing.id].id, ing.id);
  }
});

test('defines all 8 authentic Moroccan dishes including 3-ingredient Mint Tea, Moroccan Tacos, and Wood-Fired Pizza', () => {
  assert.equal(KITCHEN_RECIPE_LIST.length, 8);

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

  // Upgraded authentic 3-ingredient Moroccan Mint Tea (never burns!)
  assert.deepEqual(KITCHEN_RECIPES.mint_tea.ingredients, ['mint_tea', 'tea_seeds', 'sugar']);
  assert.equal(KITCHEN_RECIPES.mint_tea.appliance, 'tea_burner');
  assert.equal(KITCHEN_RECIPES.mint_tea.cookDurationSec, 4);
  assert.equal(KITCHEN_RECIPES.mint_tea.burnGraceSec, null);
  assert.equal(KITCHEN_RECIPES.mint_tea.basePoints, 110);

  // NEW: Moroccan Tacos with Sauces (Meat or Chicken)
  assert.deepEqual(KITCHEN_RECIPES.moroccan_tacos.ingredients, ['dough', 'meat', 'sauce']);
  assert.equal(KITCHEN_RECIPES.moroccan_tacos.appliance, 'griddle_pan');
  assert.equal(KITCHEN_RECIPES.moroccan_tacos.cookDurationSec, 5.5);
  assert.equal(KITCHEN_RECIPES.moroccan_tacos.burnGraceSec, 6.5);
  assert.equal(KITCHEN_RECIPES.moroccan_tacos.basePoints, 160);

  // NEW: Wood-Fired Pizza in Brick Oven
  assert.deepEqual(KITCHEN_RECIPES.wood_pizza.ingredients, ['dough', 'sauce', 'cheese']);
  assert.equal(KITCHEN_RECIPES.wood_pizza.appliance, 'pizza_oven');
  assert.equal(KITCHEN_RECIPES.wood_pizza.cookDurationSec, 6);
  assert.equal(KITCHEN_RECIPES.wood_pizza.burnGraceSec, 6.5);
  assert.equal(KITCHEN_RECIPES.wood_pizza.basePoints, 170);

  for (const dish of KITCHEN_RECIPE_LIST) {
    assert.ok(getDishLabel(dish.id, 'fr').length > 0);
    assert.ok(getDishLabel(dish.id, 'en').length > 0);
    assert.ok(getDishLabel(dish.id, 'ar').length > 0);
  }
});

test('matchDishRecipe matches order-independent multi-ingredient dishes including 3-ingredient Mint Tea, Meat/Chicken Tacos, and Wood-Fired Pizza', () => {
  assert.equal(matchDishRecipe('couscous_pot', ['veggies', 'meat'])?.id, 'royal_couscous');
  assert.equal(matchDishRecipe('couscous_pot', ['meat', 'veggies'])?.id, 'royal_couscous');
  assert.equal(matchDishRecipe('majmar_stove', ['chicken'])?.id, 'tagine_chicken');
  assert.equal(matchDishRecipe('griddle_pan', ['dough'])?.id, 'hot_msemen');
  assert.equal(matchDishRecipe('tea_burner', ['sugar', 'mint_tea', 'tea_seeds'])?.id, 'mint_tea');
  assert.equal(matchDishRecipe('tea_burner', ['mint_tea']), null);
  assert.equal(matchDishRecipe('griddle_pan', ['sauce', 'meat', 'dough'])?.id, 'moroccan_tacos');
  assert.equal(matchDishRecipe('griddle_pan', ['chicken', 'dough', 'sauce'])?.id, 'moroccan_tacos');
  assert.equal(matchDishRecipe('pizza_oven', ['cheese', 'dough', 'sauce'])?.id, 'wood_pizza');
  assert.equal(matchDishRecipe('griddle_pan', ['meat']), null);
});
