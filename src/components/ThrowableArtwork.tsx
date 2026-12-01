import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { ThrowableItemId } from '../types/duoplay';
import { THROWABLE_ITEMS } from '../utils/reactionsLogic';
import { useI18n } from '../i18n/LanguageContext';

interface ThrowableSvgProps {
  item: ThrowableItemId;
  className?: string;
}

/**
 * 5 bespoke vector SVG throwables tailored to TitritGames' Cream & Soft Pastel aesthetic.
 */
export function ThrowableSvg({ item, className = 'w-7 h-7' }: ThrowableSvgProps) {
  switch (item) {
    case 'rose':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          {/* Stem & leaves */}
          <path
            d="M24 28C24 34 22.5 39 19 43"
            stroke="#16A34A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M23 35C18 34 15 31 15 28.5C18.5 28.5 21.5 30.5 23 35Z"
            fill="#22C55E"
            stroke="#15803D"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M23.5 36.5C28.5 35.5 32 33 32.5 30C28.8 30 25.5 32.2 23.5 36.5Z"
            fill="#4ADE80"
            stroke="#15803D"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Rose outer petals */}
          <circle cx="24" cy="18.5" r="11.5" fill="#E11D48" />
          <path
            d="M14.5 18C14.5 12 19 8.5 24 8.5C29.5 8.5 33.5 12.2 33.5 17.5C33.5 23.2 29 27.5 24 27.5C18.5 27.5 14.5 23.5 14.5 18Z"
            fill="#F43F5E"
          />
          {/* Velvety spiral core */}
          <path
            d="M24 12.5C20.8 12.5 18.5 14.8 18.5 17.8C18.5 20.8 20.9 23 24 23C27 23 29.2 20.8 29.2 18C29.2 15.6 27.3 14 25 14C22.8 14 21.3 15.6 21.3 17.5C21.3 19.2 22.6 20.4 24.2 20.4C25.6 20.4 26.6 19.3 26.6 18.1"
            stroke="#FFE4E6"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <ellipse cx="19" cy="12.5" rx="2.6" ry="1.3" transform="rotate(-24 19 12.5)" fill="#FFF1F2" opacity="0.65" />
        </svg>
      );

    case 'confetti':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          {/* Party popper cone */}
          <path
            d="M8 40L18 18L30 30L8 40Z"
            fill="#E8B931"
            stroke="#B45309"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M13 29L20.5 36.5" stroke="#FF6B57" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 22.5L25.5 32" stroke="#FFFDF9" strokeWidth="2.4" strokeLinecap="round" />
          {/* Bursting streamers & shapes */}
          <path
            d="M23 19C24 13 28 10 33 8"
            stroke="#FF6B57"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M29 24C34 22 38 22 42 20"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M26 16C25 11 23 8 20 6"
            stroke="#7C5CFC"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="38" cy="13" r="2.7" fill="#16A34A" />
          <circle cx="29" cy="12" r="2.2" fill="#EC4899" />
          <rect x="34" y="26" width="5" height="5" rx="1.2" transform="rotate(24 34 26)" fill="#F59E0B" />
          <path d="M39 7L40.3 9.7L43 10.2L41 12.2L41.4 15L39 13.6L36.6 15L37 12.2L35 10.2L37.7 9.7L39 7Z" fill="#FF6B57" />
        </svg>
      );

    case 'pillow':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          {/* Corner tassels */}
          <circle cx="9.5" cy="13.5" r="3.2" fill="#FDA4AF" />
          <circle cx="38.5" cy="13.5" r="3.2" fill="#FDA4AF" />
          <circle cx="9.5" cy="35.5" r="3.2" fill="#FDA4AF" />
          <circle cx="38.5" cy="35.5" r="3.2" fill="#FDA4AF" />
          {/* Plump pillow body */}
          <path
            d="M11 13.5C17 11 31 11 37 13.5C39.5 19.5 39.5 29.5 37 35.5C31 38 17 38 11 35.5C8.5 29.5 8.5 19.5 11 13.5Z"
            fill="#FFF7ED"
            stroke="#FDBA74"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Inner pastel piping */}
          <path
            d="M14 16.5C19 14.8 29 14.8 34 16.5C35.8 21 35.8 28 34 32.5C29 34.2 19 34.2 14 32.5C12.2 28 12.2 21 14 16.5Z"
            fill="#FFE4E6"
            stroke="#FB7185"
            strokeWidth="1.2"
            strokeDasharray="3 2.5"
          />
          {/* Plush highlight & tuft */}
          <circle cx="24" cy="24.5" r="2.6" fill="#FF6B57" />
          <ellipse cx="19" cy="18.5" rx="4.5" ry="1.6" fill="#FFFFFF" opacity="0.8" />
        </svg>
      );

    case 'crown':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          {/* Crown body */}
          <path
            d="M8 34L6 17L16.5 24.5L24 11L31.5 24.5L42 17L40 34H8Z"
            fill="#F5C842"
            stroke="#B45309"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Base band */}
          <rect
            x="8"
            y="32"
            width="32"
            height="6.5"
            rx="3.2"
            fill="#E8B931"
            stroke="#B45309"
            strokeWidth="1.8"
          />
          {/* Top pearls */}
          <circle cx="6" cy="15.5" r="2.6" fill="#FFF3B0" stroke="#B45309" strokeWidth="1.4" />
          <circle cx="24" cy="9.5" r="3" fill="#FFF3B0" stroke="#B45309" strokeWidth="1.4" />
          <circle cx="42" cy="15.5" r="2.6" fill="#FFF3B0" stroke="#B45309" strokeWidth="1.4" />
          {/* Jewels */}
          <circle cx="24" cy="27" r="3" fill="#FF6B57" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="15" cy="28.5" r="2.1" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="33" cy="28.5" r="2.1" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1" />
        </svg>
      );

    case 'tomato':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="tgTomatoBody3d" cx="34%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FF7A7A" />
              <stop offset="32%" stopColor="#E63946" />
              <stop offset="76%" stopColor="#D90429" />
              <stop offset="100%" stopColor="#99061E" />
            </radialGradient>
            <linearGradient id="tgTomatoLeaf3d" x1="24" y1="7" x2="24" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4ADE80" />
              <stop offset="55%" stopColor="#16A34A" />
              <stop offset="100%" stopColor="#14532D" />
            </linearGradient>
          </defs>
          {/* Soft underside contact depth */}
          <ellipse cx="24" cy="41.2" rx="11.5" ry="2.4" fill="#7F1D1D" opacity="0.22" />
          {/* Plump twin-lobed 3D ripe tomato body */}
          <path
            d="M24 13.5C18.5 13 13 15.2 10 19.6C7.5 23.3 7.5 28.8 9.2 33.4C11.3 39 17.2 42 24 41.6C30.8 42 36.7 39 38.8 33.4C40.5 28.8 40.5 23.3 38 19.6C35 15.2 29.5 13 24 13.5Z"
            fill="url(#tgTomatoBody3d)"
            stroke="#9B111E"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Subtle lower-right rim reflection */}
          <path
            d="M34.5 34.5C32.2 37.8 28.2 39.4 23.8 39.2"
            stroke="#FF8FA3"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Big curved juicy specular highlight */}
          <path
            d="M13.6 25.4C13.8 20.8 16.8 17.7 20.6 17"
            stroke="#FFF1F2"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.88"
          />
          <circle cx="13.5" cy="29.6" r="1.5" fill="#FFE4E6" opacity="0.85" />
          {/* Vivid starry 3D green calyx leaves */}
          <path
            d="M24 14.8L19.6 10.6L22.3 15.8L14.8 16.4L20.8 19.2L19 23.5L24 19.7L29 23.5L27.2 19.2L33.2 16.4L25.7 15.8L28.4 10.6L24 14.8Z"
            fill="url(#tgTomatoLeaf3d)"
            stroke="#14532D"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Curled juicy green stem */}
          <path
            d="M24 14.8C24 10.8 25.8 8 28.6 7.2"
            stroke="#15803D"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M24.4 12.6C24.8 10.5 26 9.1 27.5 8.5"
            stroke="#86EFAC"
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.8"
          />
        </svg>
      );
  }
}

interface ThrowablePopoverProps {
  open: boolean;
  targetName: string;
  anchorRect: DOMRect | null;
  cooldownActive: boolean;
  onSelect: (item: ThrowableItemId) => void;
  onClose: () => void;
}

/**
 * Crisp 3D pastel popover anchored beneath a tapped opponent's avatar pill.
 */
export function ThrowablePopover({
  open,
  targetName,
  anchorRect,
  cooldownActive,
  onSelect,
  onClose,
}: ThrowablePopoverProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const labels: Record<ThrowableItemId, string> = useMemo(
    () => ({
      rose: t.throwableRose,
      confetti: t.throwableConfetti,
      pillow: t.throwablePillow,
      crown: t.throwableCrown,
      tomato: t.throwableTomato,
    }),
    [t],
  );

  if (!open || !anchorRect) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const popoverWidth = 248;
  const idealLeft = anchorRect.left + anchorRect.width / 2 - popoverWidth / 2;
  const clampedLeft = Math.max(10, Math.min(vw - popoverWidth - 10, idealLeft));
  const topBelow = anchorRect.bottom + 8;
  const top = topBelow + 96 < vh ? topBelow : Math.max(60, anchorRect.top - 96);

  const popoverContent = (
    <>
      <div
        data-testid="throwable-popover-backdrop"
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-transparent"
      />
      <div
        role="dialog"
        aria-label={`${t.reactionThrowPrompt} ${targetName}`}
        data-testid="throwable-popover"
        style={{ left: clampedLeft, top, width: popoverWidth }}
        className="fixed z-[61] rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] border-b-4 border-b-[#DED6C9] shadow-[0_16px_38px_rgba(31,36,45,0.22)] p-2.5 chat-preview-slide-in"
      >
        <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
          <p className="text-[11px] font-extrabold text-[#1F242D] truncate">
            {t.reactionThrowPrompt}{' '}
            <span className="text-[#FF6B57]">{targetName}</span>
          </p>
          {cooldownActive && (
            <span className="text-[9.5px] font-bold text-[#9CA3AF] shrink-0">
              {t.reactionCooldownHint}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {THROWABLE_ITEMS.map((item) => (
            <button
              key={item}
              type="button"
              data-testid={`throw-item-${item}`}
              disabled={cooldownActive}
              title={labels[item]}
              aria-label={`${labels[item]} — ${targetName}`}
              onClick={() => {
                onSelect(item);
                onClose();
              }}
              className="group flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl bg-[#FAF7F2] hover:bg-[#FFE8E2] disabled:opacity-45 border border-[#EAE4DC] border-b-2 border-b-[#DFD6CA] active:scale-90 transition-all cursor-pointer"
            >
              <ThrowableSvg
                item={item}
                className="w-7 h-7 transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-6"
              />
            </button>
          ))}
        </div>
      </div>
    </>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(popoverContent, document.body);
}
