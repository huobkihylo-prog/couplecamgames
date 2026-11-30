import { BookOpen, Crown, Dices, Shield, Sparkles, Swords, X } from 'lucide-react';

interface ParchisiRulesModalProps {
  open: boolean;
  onClose: () => void;
}

const RULES_ITEMS = [
  {
    icon: Dices,
    accent: 'bg-[#FFE8E2] text-[#FF6B57]',
    title: 'Sortir de la maison (5)',
    body: 'Obtiens un 5 (ou un total de 5 avec 2 dés) pour faire entrer un pion sur ta case de départ.',
  },
  {
    icon: Shield,
    accent: 'bg-[#FEF6DC] text-[#D97706]',
    title: 'Cases Étoile & Barrages',
    body: 'Les cases étoile sont sûres. Deux pions sur une même case forment un barrage impossible à traverser.',
  },
  {
    icon: Swords,
    accent: 'bg-[#FEE2E2] text-[#DC2626]',
    title: 'Capture (+20 cases)',
    body: 'Atterrir sur un pion adverse hors zone sûre le renvoie à sa maison et t’offre un bonus immédiat de +20 cases !',
  },
  {
    icon: Sparkles,
    accent: 'bg-[#EFE9FB] text-[#7C5CFC]',
    title: 'Doubles & Règle des 3 Doubles',
    body: 'Un double rejoue ! Attention : 3 doubles d’affilée renvoient ton dernier pion avancé à la maison.',
  },
  {
    icon: Crown,
    accent: 'bg-[#E6F6EF] text-[#15803D]',
    title: 'Arrivée au Centre (+10 cases)',
    body: 'Entre dans l’objectif central par un compte exact pour gagner +10 cases. Le premier à rentrer ses 4 pions gagne !',
  },
] as const;

export function ParchisiRulesModal({ open, onClose }: ParchisiRulesModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Règles du Parcheesi"
      data-testid="parchisi-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[86dvh] flex flex-col rounded-3xl bg-[#FFFDF9] border border-[#EAE4DC] shadow-[0_24px_64px_rgba(31,36,45,0.22)] overflow-hidden">
        <div className="shrink-0 px-5 py-4 border-b border-[#EAE4DC] bg-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFE8E2] text-[#FF6B57] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#1F242D] leading-tight">
                Règles du Parcheesi
              </h2>
              <p className="text-[11px] font-semibold text-[#6B7280]">
                Guide rapide • 1 Dé &amp; 2 Dés
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-parchisi-rules"
            onClick={onClose}
            aria-label="Fermer les règles"
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#F1ECE3] border border-[#EAE4DC] text-[#6B7280] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
          {RULES_ITEMS.map(({ icon: Icon, accent, title, body }) => (
            <div
              key={title}
              className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 flex items-start gap-3 shadow-2xs"
            >
              <span
                className={`w-9 h-9 rounded-xl ${accent} flex items-center justify-center shrink-0`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#1F242D]">{title}</h3>
                <p className="mt-0.5 text-xs text-[#6B7280] font-medium leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="shrink-0 p-4 border-t border-[#EAE4DC] bg-white">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-2xl bg-[#FF6B57] hover:bg-[#F25743] text-white text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            C&apos;est compris !
          </button>
        </div>
      </div>
    </div>
  );
}
