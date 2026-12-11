import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import type { Language } from '../types/duoplay';
import { useI18n } from '../i18n/LanguageContext';

const OPTIONS: { code: Language; shortLabel: string; ariaLabel: string }[] = [
  { code: 'fr', shortLabel: 'FR', ariaLabel: 'Français' },
  { code: 'en', shortLabel: 'EN', ariaLabel: 'English' },
  { code: 'ar', shortLabel: 'AR', ariaLabel: 'العربية' },
];

export interface LanguageSwitcherProps {
  /** When true, renders a compact current-language dropdown pill below md and inline FR|EN|AR on md+ */
  compactMobile?: boolean;
  /** When true, always renders the sleek FR ▾ dropdown trigger across mobile & desktop */
  dropdownOnly?: boolean;
  /** Custom height/padding classes for the dropdown trigger (e.g. 'h-8 px-2.5' or 'h-9 px-2.5') */
  triggerClassName?: string;
}

export function LanguageSwitcher({
  compactMobile = false,
  dropdownOnly = false,
  triggerClassName,
}: LanguageSwitcherProps) {
  const { lang, setLang } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const currentOpt = OPTIONS.find((o) => o.code === lang) ?? OPTIONS[0];
  const showDropdown = dropdownOnly || compactMobile;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      {/* Compact dropdown pill (all sizes when dropdownOnly, or < md when compactMobile) */}
      {showDropdown && (
        <div className={dropdownOnly ? 'block' : 'md:hidden'}>
          <button
            type="button"
            dir="ltr"
            data-testid="language-dropdown-trigger"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Language: ${currentOpt.ariaLabel}`}
            onClick={() => setMenuOpen((v) => !v)}
            className={`${
              triggerClassName ?? 'h-8 sm:h-9 px-2.5'
            } rounded-full bg-white/95 hover:bg-white border border-[#DFD2B8] hover:border-[#143D3B]/40 text-[#143D3B] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-[0_1px_4px_rgba(18,52,40,0.06)] active:scale-95 transition-all whitespace-nowrap cursor-pointer`}
          >
            <span>{currentOpt.shortLabel}</span>
            <ChevronDown
              className={`w-3 h-3 text-[#6B7280] transition-transform duration-150 shrink-0 ${
                menuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              data-testid="language-dropdown-menu"
              className="absolute end-0 mt-1.5 w-36 max-w-[calc(100vw-24px)] rounded-2xl bg-[#FFFDF9] border border-[#DFD2B8] shadow-[0_14px_32px_rgba(20,61,59,0.2)] p-1 z-50"
            >
              {OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    data-testid={`lang-menu-opt-${opt.code}`}
                    onClick={() => {
                      setLang(opt.code);
                      setMenuOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#143D3B] text-[#FFFDF9]'
                        : 'text-[#1F242D] hover:bg-[#FAF6EE]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono text-[10.5px] opacity-80">
                        {opt.shortLabel}
                      </span>
                      <span>{opt.ariaLabel}</span>
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[#E5B53B] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full inline FR | EN | AR segmented pill (omitted when dropdownOnly) */}
      {!dropdownOnly && (
        <div
          role="group"
          dir="ltr"
          aria-label="Language"
          data-testid="language-switcher"
          className={`${
            compactMobile ? 'hidden md:inline-flex' : 'inline-flex'
          } items-center gap-0.5 rounded-full bg-white border border-[#DFD2B8] p-0.5 shrink-0 shadow-[0_1px_4px_rgba(18,52,40,0.06)]`}
        >
          {OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                data-lang={opt.code}
                data-testid={`lang-pill-${opt.code}`}
                aria-label={opt.ariaLabel}
                aria-pressed={active}
                onClick={() => setLang(opt.code)}
                className={`h-8 px-2.5 rounded-full text-[11px] font-extrabold tracking-wide transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#143D3B] text-[#FFFDF9] shadow-[0_2px_8px_rgba(20,61,59,0.24)]'
                    : 'text-[#5A6270] hover:text-[#143D3B] hover:bg-[#FAF7F2]'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

