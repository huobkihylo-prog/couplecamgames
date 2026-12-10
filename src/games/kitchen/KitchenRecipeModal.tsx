import { BookOpen, Clock, Flame, X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  KITCHEN_APPLIANCE_LABELS,
  KITCHEN_INGREDIENTS,
  KITCHEN_RECIPE_LIST,
  getApplianceLabel,
  getDishLabel,
  getIngredientLabel,
} from './kitchenRecipes';

export interface KitchenRecipeModalProps {
  open: boolean;
  onClose: () => void;
}

export function KitchenRecipeModal({ open, onClose }: KitchenRecipeModalProps) {
  const { lang, t } = useI18n();

  if (!open) return null;

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      data-testid="kitchen-recipe-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.kitchenRecipesModalTitle}
    >
      <div
        className="w-full max-w-2xl max-h-[86dvh] overflow-y-auto rounded-3xl bg-[#24160E] border border-[#D4A23C]/50 text-[#FAF3E6] shadow-[0_24px_60px_rgba(0,0,0,0.65)] p-4 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#D4A23C]/25 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0F766E] border border-[#D4A23C]/50 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5 text-[#FCE588]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-[#FCE588] truncate">
                {t.kitchenRecipesModalTitle}
              </h2>
              <p className="text-xs text-[#E2CCB0]/85 font-semibold truncate">
                {t.kitchenRecipesModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.kitchenRecipesClose}
            className="w-9 h-9 rounded-xl bg-[#3A2316] hover:bg-[#4D2F1E] border border-[#D4A23C]/35 flex items-center justify-center text-[#FAF3E6] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {KITCHEN_RECIPE_LIST.map((recipe) => {
            const appliance = KITCHEN_APPLIANCE_LABELS[recipe.appliance];
            return (
              <div
                key={recipe.id}
                data-testid={`kitchen-recipe-card-${recipe.id}`}
                className="rounded-2xl bg-[#321E14] border border-[#D4A23C]/30 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                      {recipe.emoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-[#FFF7E8] leading-tight truncate">
                        {getDishLabel(recipe.id, lang)}
                      </h3>
                      <p className="text-[11px] font-bold text-[#D4A23C] truncate">
                        {appliance.emoji} {getApplianceLabel(recipe.appliance, lang)}
                      </p>
                    </div>
                  </div>
                  <span dir="ltr" className="text-xs font-black tabular-nums text-[#FCE588] shrink-0">
                    +{recipe.basePoints}
                  </span>
                </div>

                {/* Required ingredients list */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#F5EFE6]">
                  {recipe.ingredients.map((ingId) => {
                    const ing = KITCHEN_INGREDIENTS[ingId];
                    const isTacosProtein = recipe.id === 'moroccan_tacos' && ingId === 'meat';
                    return (
                      <span
                        key={ingId}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#24160E] border border-[#E2CCB0]/20 font-bold"
                      >
                        <span aria-hidden="true">{ing.emoji}</span>
                        <span>{getIngredientLabel(ingId, lang)}</span>
                        {isTacosProtein && (
                          <>
                            <span className="text-[10px] text-[#D4A23C] font-extrabold">
                              {t.kitchenRecipeOrLabel}
                            </span>
                            <span aria-hidden="true">{KITCHEN_INGREDIENTS.chicken.emoji}</span>
                            <span>{getIngredientLabel('chicken', lang)}</span>
                          </>
                        )}
                        {ing.needsChop && (
                          <span className="text-[10px] text-[#F59E0B] font-extrabold">
                            · 🔪 {t.kitchenRecipeChopTag}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>

                {/* Cook & burn timing footer */}
                <div className="flex items-center justify-between text-[11px] font-bold text-[#E2CCB0]/80 pt-1 border-t border-white/10 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#D4A23C]" />
                    <span dir="ltr">{recipe.cookDurationSec}s</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#F97316]" />
                    {recipe.burnGraceSec === null ? (
                      t.kitchenRecipeNoBurn
                    ) : (
                      <span dir="ltr">+{recipe.burnGraceSec}s</span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#D4A23C]/50 text-[#FFFDF9] text-sm font-black cursor-pointer transition-colors"
        >
          {t.kitchenRecipesClose}
        </button>
      </div>
    </div>
  );
}
