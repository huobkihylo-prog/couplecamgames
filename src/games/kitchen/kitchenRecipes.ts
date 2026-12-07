import type { Language } from '../../types/duoplay';

export type IngredientId = 'meat' | 'chicken' | 'veggies' | 'dough' | 'mint_tea';

export type DishId =
  | 'tagine_meat'
  | 'tagine_chicken'
  | 'tagine_veggies'
  | 'royal_couscous'
  | 'hot_msemen'
  | 'mint_tea';

export type ApplianceId =
  | 'majmar_stove'
  | 'couscous_pot'
  | 'griddle_pan'
  | 'tea_burner';

export interface LocalizedText {
  fr: string;
  en: string;
  ar: string;
}

export interface IngredientDef {
  id: IngredientId;
  emoji: string;
  needsChop: boolean;
  accentHex: string;
  name: LocalizedText;
}

export interface DishRecipeDef {
  id: DishId;
  emoji: string;
  ingredients: readonly IngredientId[];
  appliance: ApplianceId;
  cookDurationSec: number;
  /** Seconds after finishing before the dish burns; null means it never burns. */
  burnGraceSec: number | null;
  basePoints: number;
  accentHex: string;
  name: LocalizedText;
}

export const KITCHEN_INGREDIENTS: Record<IngredientId, IngredientDef> = {
  meat: {
    id: 'meat',
    emoji: '🥩',
    needsChop: true,
    accentHex: '#B91C1C',
    name: {
      fr: 'Viande',
      en: 'Meat',
      ar: 'لحم',
    },
  },
  chicken: {
    id: 'chicken',
    emoji: '🍗',
    needsChop: true,
    accentHex: '#D97706',
    name: {
      fr: 'Poulet',
      en: 'Chicken',
      ar: 'دجاج',
    },
  },
  veggies: {
    id: 'veggies',
    emoji: '🥕',
    needsChop: true,
    accentHex: '#EA580C',
    name: {
      fr: 'Légumes',
      en: 'Veggies',
      ar: 'خضار',
    },
  },
  dough: {
    id: 'dough',
    emoji: '🫓',
    needsChop: false,
    accentHex: '#D6A461',
    name: {
      fr: 'Pâte',
      en: 'Dough',
      ar: 'عجين',
    },
  },
  mint_tea: {
    id: 'mint_tea',
    emoji: '🌿',
    needsChop: false,
    accentHex: '#15803D',
    name: {
      fr: 'Menthe & Thé',
      en: 'Mint & Tea',
      ar: 'نعناع وشاي',
    },
  },
};

export const KITCHEN_INGREDIENT_LIST: readonly IngredientDef[] = [
  KITCHEN_INGREDIENTS.meat,
  KITCHEN_INGREDIENTS.chicken,
  KITCHEN_INGREDIENTS.veggies,
  KITCHEN_INGREDIENTS.dough,
  KITCHEN_INGREDIENTS.mint_tea,
];

export const KITCHEN_APPLIANCE_LABELS: Record<ApplianceId, { emoji: string; name: LocalizedText }> = {
  majmar_stove: {
    emoji: '🍲',
    name: {
      fr: 'Majmar (Tagine)',
      en: 'Majmar Stove',
      ar: 'مجمر الطاجين',
    },
  },
  couscous_pot: {
    emoji: '🫕',
    name: {
      fr: 'Couscoussier',
      en: 'Couscous Steamer',
      ar: 'برمة الكسكس',
    },
  },
  griddle_pan: {
    emoji: '🍳',
    name: {
      fr: 'Maqla (Plaque)',
      en: 'Iron Griddle',
      ar: 'مقلاة المسمن',
    },
  },
  tea_burner: {
    emoji: '🫖',
    name: {
      fr: 'Réchaud Berrad',
      en: 'Tea Burner',
      ar: 'كانون الأتاي',
    },
  },
};

export const KITCHEN_RECIPES: Record<DishId, DishRecipeDef> = {
  tagine_meat: {
    id: 'tagine_meat',
    emoji: '🍲',
    ingredients: ['meat'],
    appliance: 'majmar_stove',
    cookDurationSec: 7,
    burnGraceSec: 7,
    basePoints: 100,
    accentHex: '#B45309',
    name: {
      fr: 'Tagine Viande',
      en: 'Meat Tagine',
      ar: 'طاجين اللحم',
    },
  },
  tagine_chicken: {
    id: 'tagine_chicken',
    emoji: '🍗',
    ingredients: ['chicken'],
    appliance: 'majmar_stove',
    cookDurationSec: 6,
    burnGraceSec: 7,
    basePoints: 100,
    accentHex: '#D97706',
    name: {
      fr: 'Tagine Poulet',
      en: 'Chicken Tagine',
      ar: 'طاجين الدجاج',
    },
  },
  tagine_veggies: {
    id: 'tagine_veggies',
    emoji: '🥕',
    ingredients: ['veggies'],
    appliance: 'majmar_stove',
    cookDurationSec: 5.5,
    burnGraceSec: 7,
    basePoints: 90,
    accentHex: '#15803D',
    name: {
      fr: 'Tagine Légumes',
      en: 'Veggie Tagine',
      ar: 'طاجين الخضار',
    },
  },
  royal_couscous: {
    id: 'royal_couscous',
    emoji: '🥘',
    ingredients: ['meat', 'veggies'],
    appliance: 'couscous_pot',
    cookDurationSec: 8.5,
    burnGraceSec: 8,
    basePoints: 180,
    accentHex: '#CA8A04',
    name: {
      fr: 'Couscous Royal',
      en: 'Royal Couscous',
      ar: 'كسكس ملكي',
    },
  },
  hot_msemen: {
    id: 'hot_msemen',
    emoji: '🫓',
    ingredients: ['dough'],
    appliance: 'griddle_pan',
    cookDurationSec: 4.5,
    burnGraceSec: 5.5,
    basePoints: 80,
    accentHex: '#EA580C',
    name: {
      fr: 'Msemen Chaud',
      en: 'Hot Msemen',
      ar: 'مسمن سخون',
    },
  },
  mint_tea: {
    id: 'mint_tea',
    emoji: '🫖',
    ingredients: ['mint_tea'],
    appliance: 'tea_burner',
    cookDurationSec: 4,
    burnGraceSec: null,
    basePoints: 70,
    accentHex: '#0F766E',
    name: {
      fr: 'Thé à la Menthe',
      en: 'Mint Tea',
      ar: 'أتاي بالنعناع',
    },
  },
};

export const KITCHEN_RECIPE_LIST: readonly DishRecipeDef[] = [
  KITCHEN_RECIPES.tagine_meat,
  KITCHEN_RECIPES.tagine_chicken,
  KITCHEN_RECIPES.tagine_veggies,
  KITCHEN_RECIPES.royal_couscous,
  KITCHEN_RECIPES.hot_msemen,
  KITCHEN_RECIPES.mint_tea,
];

export function getIngredientLabel(id: IngredientId, lang: Language): string {
  return KITCHEN_INGREDIENTS[id].name[lang];
}

export function getDishLabel(id: DishId, lang: Language): string {
  return KITCHEN_RECIPES[id].name[lang];
}

export function getApplianceLabel(id: ApplianceId, lang: Language): string {
  return KITCHEN_APPLIANCE_LABELS[id].name[lang];
}

export function ingredientNeedsChop(id: IngredientId): boolean {
  return KITCHEN_INGREDIENTS[id].needsChop;
}

/**
 * Matches a set of prepared ingredients + appliance to a valid Moroccan dish recipe,
 * ready for cooking steps in Steps 2-4.
 */
export function matchDishRecipe(
  appliance: ApplianceId,
  ingredients: readonly IngredientId[],
): DishRecipeDef | null {
  const sortedInput = [...ingredients].sort();
  for (const recipe of KITCHEN_RECIPE_LIST) {
    if (recipe.appliance !== appliance) continue;
    if (recipe.ingredients.length !== sortedInput.length) continue;
    const sortedRecipe = [...recipe.ingredients].sort();
    if (sortedRecipe.every((ing, idx) => ing === sortedInput[idx])) {
      return recipe;
    }
  }
  return null;
}
