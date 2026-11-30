import type { Language } from '../types/duoplay';
import { useI18n } from '../i18n/LanguageContext';

const OPTIONS: { code: Language; shortLabel: string; ariaLabel: string }[] = [
  { code: 'fr', shortLabel: 'FR', ariaLabel: 'Français' },
  { code: 'en', shortLabel: 'EN', ariaLabel: 'English' },
  { code: 'ar', shortLabel: 'AR', ariaLabel: 'العربية' },
];

export function LanguageSwitcher() {
  const { lang, setLang } = useI18n();

  return (
    <div
      role="group"
      dir="ltr"
      aria-label="Language"
      data-testid="language-switcher"
      className="inline-flex items-center gap-0.5 rounded-full bg-white border border-[#EAE4DC] border-b-2 border-b-[#DDD4C8] p-0.5 shrink-0 shadow-2xs"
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
            className={`min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide transition-all whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-[#FF6B57] text-white shadow-[0_2px_8px_rgba(255,107,87,0.34)]'
                : 'text-[#6B7280] hover:text-[#1F242D] hover:bg-[#FAF7F2]'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
