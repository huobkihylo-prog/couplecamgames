import type { Language } from '../../types/duoplay';

export type IngredientId =
  | 'meat'
  | 'chicken'
  | 'veggies'
  | 'dough'
  | 'mint_tea'
  | 'tea_seeds'
  | 'sugar'
  | 'sauce'
  | 'cheese';

export type DishId =
  | 'tagine_meat'
  | 'tagine_chicken'
  | 'tagine_veggies'
  | 'royal_couscous'
  | 'hot_msemen'
  | 'mint_tea'
  | 'moroccan_tacos'
  | 'wood_pizza';

export type ApplianceId =
  | 'majmar_stove'
  | 'couscous_pot'
  | 'griddle_pan'
  | 'tea_burner'
  | 'pizza_oven';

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
  /** Optional alternate valid ingredient sets (e.g., Moroccan Tacos with chicken instead of meat). */
  alternateIngredientSets?: readonly (readonly IngredientId[])[];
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
      fr: 'Menthe Fraîche',
      en: 'Fresh Mint',
      ar: 'نعناع طازج',
    },
  },
  tea_seeds: {
    id: 'tea_seeds',
    emoji: '🌱',
    needsChop: false,
    accentHex: '#4D7C0F',
    name: {
      fr: 'Graines de Thé',
      en: 'Tea Seeds',
      ar: 'حبوب الشاي',
    },
  },
  sugar: {
    id: 'sugar',
    emoji: '🧊',
    needsChop: false,
    accentHex: '#CBD5E1',
    name: {
      fr: 'Sucre',
      en: 'Sugar',
      ar: 'سكر',
    },
  },
  sauce: {
    id: 'sauce',
    emoji: '🥫',
    needsChop: false,
    accentHex: '#EA580C',
    name: {
      fr: 'Sauces',
      en: 'Sauces',
      ar: 'صلصات',
    },
  },
  cheese: {
    id: 'cheese',
    emoji: '🧀',
    needsChop: false,
    accentHex: '#F59E0B',
    name: {
      fr: 'Fromage',
      en: 'Cheese',
      ar: 'جبن',
    },
  },
};

export const KITCHEN_INGREDIENT_LIST: readonly IngredientDef[] = [
  KITCHEN_INGREDIENTS.meat,
  KITCHEN_INGREDIENTS.chicken,
  KITCHEN_INGREDIENTS.veggies,
  KITCHEN_INGREDIENTS.dough,
  KITCHEN_INGREDIENTS.mint_tea,
  KITCHEN_INGREDIENTS.tea_seeds,
  KITCHEN_INGREDIENTS.sugar,
  KITCHEN_INGREDIENTS.sauce,
  KITCHEN_INGREDIENTS.cheese,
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
  pizza_oven: {
    emoji: '🔥',
    name: {
      fr: 'Four à Bois',
      en: 'Wood-Fired Oven',
      ar: 'فرن الحطب',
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
    ingredients: ['mint_tea', 'tea_seeds', 'sugar'],
    appliance: 'tea_burner',
    cookDurationSec: 4,
    burnGraceSec: null,
    basePoints: 110,
    accentHex: '#0F766E',
    name: {
      fr: 'Thé à la Menthe',
      en: 'Mint Tea',
      ar: 'أتاي بالنعناع',
    },
  },
  moroccan_tacos: {
    id: 'moroccan_tacos',
    emoji: '🌮',
    ingredients: ['dough', 'meat', 'sauce'],
    alternateIngredientSets: [['dough', 'chicken', 'sauce']],
    appliance: 'griddle_pan',
    cookDurationSec: 5.5,
    burnGraceSec: 6.5,
    basePoints: 160,
    accentHex: '#D97706',
    name: {
      fr: 'Tacos Marocain',
      en: 'Moroccan Tacos',
      ar: 'طاكوس مغربي',
    },
  },
  wood_pizza: {
    id: 'wood_pizza',
    emoji: '🍕',
    ingredients: ['dough', 'sauce', 'cheese'],
    appliance: 'pizza_oven',
    cookDurationSec: 6,
    burnGraceSec: 6.5,
    basePoints: 170,
    accentHex: '#DC2626',
    name: {
      fr: 'Pizza Feu de Bois',
      en: 'Wood-Fired Pizza',
      ar: 'بيتزا فرن الحطب',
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
  KITCHEN_RECIPES.moroccan_tacos,
  KITCHEN_RECIPES.wood_pizza,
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

function ingredientSetMatches(
  sortedInput: readonly IngredientId[],
  candidateSet: readonly IngredientId[],
): boolean {
  if (candidateSet.length !== sortedInput.length) return false;
  const sortedCandidate = [...candidateSet].sort();
  return sortedCandidate.every((ing, idx) => ing === sortedInput[idx]);
}

/**
 * Matches a set of prepared ingredients + appliance to a valid Moroccan dish recipe,
 * including order-independent multi-ingredient dishes and Tacos meat/chicken variants.
 */
export function matchDishRecipe(
  appliance: ApplianceId,
  ingredients: readonly IngredientId[],
): DishRecipeDef | null {
  const sortedInput = [...ingredients].sort();
  for (const recipe of KITCHEN_RECIPE_LIST) {
    if (recipe.appliance !== appliance) continue;
    if (ingredientSetMatches(sortedInput, recipe.ingredients)) {
      return recipe;
    }
    if (recipe.alternateIngredientSets) {
      for (const alt of recipe.alternateIngredientSets) {
        if (ingredientSetMatches(sortedInput, alt)) {
          return recipe;
        }
      }
    }
  }
  return null;
}
