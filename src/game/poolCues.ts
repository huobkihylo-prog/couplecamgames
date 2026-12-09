export type PoolCueLocale = 'fr' | 'en' | 'ar';

export type PoolCueId =
  | 'classic_mahogany'
  | 'royal_riad'
  | 'pro_carbon'
  | 'imperial_sapphire'
  | 'marrakech_emerald';

export interface PoolCueDesign {
  id: PoolCueId;
  names: Record<PoolCueLocale, string>;
  subtitles: Record<PoolCueLocale, string>;
  tipColor: string;
  tipHighlight: string;
  ferruleLight: string;
  ferruleMid: string;
  ferruleDark: string;
  shaftLight: string;
  shaftMid: string;
  shaftDark: string;
  shaftGrain: string;
  isCarbonShaft?: boolean;
  collarLight: string;
  collarMid: string;
  collarDark: string;
  buttLight: string;
  buttMid: string;
  buttDark: string;
  inlayColor: string;
  inlayAccent: string;
  wrapLight: string;
  wrapMid: string;
  wrapDark: string;
  wrapStitch: string;
  ringColor: string;
  buttCapColor: string;
}

export const POOL_SELECTED_CUE_STORAGE_KEY = 'titrit_pool_selected_cue';

export const POOL_CUES: readonly PoolCueDesign[] = [
  {
    id: 'classic_mahogany',
    names: {
      fr: 'Acajou Classique',
      en: 'Classic Mahogany',
      ar: 'الأكاجو الكلاسيكي',
    },
    subtitles: {
      fr: 'Érable doré · Acajou verni · Cuir noir',
      en: 'Golden maple · Polished mahogany · Black leather',
      ar: 'قيقب ذهبي · أكاجو مصقول · جلد أسود',
    },
    tipColor: '#2463A6',
    tipHighlight: '#67A8E8',
    ferruleLight: '#FFFDF8',
    ferruleMid: '#EFE8DA',
    ferruleDark: '#BDB4A2',
    shaftLight: '#FCF2E0',
    shaftMid: '#E6CFA8',
    shaftDark: '#9A784F',
    shaftGrain: 'rgba(130, 88, 42, 0.16)',
    collarLight: '#FFF8E6',
    collarMid: '#D8B45A',
    collarDark: '#7C5A1E',
    buttLight: '#823420',
    buttMid: '#5C2214',
    buttDark: '#260C07',
    inlayColor: '#FAF3E3',
    inlayAccent: '#D8B45A',
    wrapLight: '#36383E',
    wrapMid: '#1C1D22',
    wrapDark: '#0A0B0E',
    wrapStitch: 'rgba(215, 208, 196, 0.14)',
    ringColor: '#FAF3E3',
    buttCapColor: '#EFE7D6',
  },
  {
    id: 'royal_riad',
    names: {
      fr: 'Riad Royal (Or & Cèdre)',
      en: 'Royal Riad Gold',
      ar: 'الرياض الملكي الذهبي',
    },
    subtitles: {
      fr: 'Cèdre de l’Atlas · Or 24K · Velours émeraude',
      en: 'Atlas cedar · 24K brushed gold · Emerald velvet',
      ar: 'أرز الأطلس · ذهب عيار 24 · مخمل زمردي',
    },
    tipColor: '#1E5FA3',
    tipHighlight: '#5AA4EB',
    ferruleLight: '#FFFDF5',
    ferruleMid: '#F5EBD4',
    ferruleDark: '#C4B38E',
    shaftLight: '#F8E7C8',
    shaftMid: '#DFBE8C',
    shaftDark: '#997240',
    shaftGrain: 'rgba(136, 86, 32, 0.18)',
    collarLight: '#FFF3BF',
    collarMid: '#E5B53B',
    collarDark: '#8F6412',
    buttLight: '#8E5028',
    buttMid: '#633418',
    buttDark: '#2A1307',
    inlayColor: '#F3CB58',
    inlayAccent: '#FFF4CC',
    wrapLight: '#217550',
    wrapMid: '#145338',
    wrapDark: '#0A2B1D',
    wrapStitch: 'rgba(243, 203, 88, 0.24)',
    ringColor: '#E5B53B',
    buttCapColor: '#E5B53B',
  },
  {
    id: 'pro_carbon',
    names: {
      fr: 'Carbone Pro',
      en: 'Pro Carbon',
      ar: 'الكاربون الاحترافي',
    },
    subtitles: {
      fr: 'Fibre carbone mat · Anneaux pourpres · Micro-grip',
      en: 'Matte carbon fiber · Crimson rings · Silver grip',
      ar: 'ألياف كاربون مطفية · حلقات قرمزية · قبضة فضية',
    },
    tipColor: '#2563EB',
    tipHighlight: '#60A5FA',
    ferruleLight: '#F3F4F6',
    ferruleMid: '#D1D5DB',
    ferruleDark: '#6B7280',
    shaftLight: '#474E5B',
    shaftMid: '#252932',
    shaftDark: '#101216',
    shaftGrain: 'rgba(255, 255, 255, 0.09)',
    isCarbonShaft: true,
    collarLight: '#FCA5A5',
    collarMid: '#DC2626',
    collarDark: '#7F1D1D',
    buttLight: '#313640',
    buttMid: '#191C22',
    buttDark: '#090A0D',
    inlayColor: '#EF4444',
    inlayAccent: '#CBD5E1',
    wrapLight: '#6B7280',
    wrapMid: '#434A56',
    wrapDark: '#1F242D',
    wrapStitch: 'rgba(226, 232, 240, 0.22)',
    ringColor: '#DC2626',
    buttCapColor: '#94A3B8',
  },
  {
    id: 'imperial_sapphire',
    names: {
      fr: 'Saphir Impérial',
      en: 'Imperial Sapphire',
      ar: 'الزفير الإمبراطوري',
    },
    subtitles: {
      fr: 'Laque saphir nuit · Nacre perle · Chrome brossé',
      en: 'Midnight sapphire · Pearl diamonds · Brushed chrome',
      ar: 'لاكر زفير ليلي · معينات لؤلؤية · كروم مصقول',
    },
    tipColor: '#1D4ED8',
    tipHighlight: '#60A5FA',
    ferruleLight: '#FFFFFF',
    ferruleMid: '#E2E8F0',
    ferruleDark: '#94A3B8',
    shaftLight: '#FBF3E4',
    shaftMid: '#E7D5B9',
    shaftDark: '#A38B6A',
    shaftGrain: 'rgba(128, 96, 62, 0.14)',
    collarLight: '#F8FAFC',
    collarMid: '#CBD5E1',
    collarDark: '#64748B',
    buttLight: '#28569C',
    buttMid: '#16386B',
    buttDark: '#081833',
    inlayColor: '#F1F5F9',
    inlayAccent: '#93C5FD',
    wrapLight: '#2A3A59',
    wrapMid: '#162238',
    wrapDark: '#09101E',
    wrapStitch: 'rgba(203, 213, 225, 0.22)',
    ringColor: '#CBD5E1',
    buttCapColor: '#E2E8F0',
  },
  {
    id: 'marrakech_emerald',
    names: {
      fr: 'Émeraude de Marrakech',
      en: 'Marrakech Emerald',
      ar: 'زمرد مراكش',
    },
    subtitles: {
      fr: 'Émail émeraude · Laiton martelé · Lin crème',
      en: 'Emerald enamel · Hammered brass · Cream linen',
      ar: 'طلاء زمردي · نحاس مطروق · كتان كريمي',
    },
    tipColor: '#2563A6',
    tipHighlight: '#68B0F0',
    ferruleLight: '#FFFDF7',
    ferruleMid: '#F1E9D8',
    ferruleDark: '#BDB29B',
    shaftLight: '#FBF1DD',
    shaftMid: '#E6CFA7',
    shaftDark: '#9B7C52',
    shaftGrain: 'rgba(134, 96, 48, 0.15)',
    collarLight: '#F7E09A',
    collarMid: '#D4A138',
    collarDark: '#7C5714',
    buttLight: '#1E8256',
    buttMid: '#115E3C',
    buttDark: '#062B1B',
    inlayColor: '#E8BC58',
    inlayAccent: '#FAF2DE',
    wrapLight: '#EFE6D2',
    wrapMid: '#D5C7AC',
    wrapDark: '#998B70',
    wrapStitch: 'rgba(72, 58, 38, 0.22)',
    ringColor: '#D4A138',
    buttCapColor: '#F2E7CE',
  },
] as const;

export function isValidPoolCueId(value: unknown): value is PoolCueId {
  return typeof value === 'string' && POOL_CUES.some((cue) => cue.id === value);
}

export function getPoolCueById(id: string | null | undefined): PoolCueDesign {
  if (id) {
    const found = POOL_CUES.find((c) => c.id === id);
    if (found) return found;
  }
  return POOL_CUES[0];
}

export function loadSelectedPoolCueId(): PoolCueId {
  if (typeof window === 'undefined') return 'classic_mahogany';
  try {
    const stored = window.localStorage.getItem(POOL_SELECTED_CUE_STORAGE_KEY);
    if (isValidPoolCueId(stored)) return stored;
  } catch {
    // Ignore storage restriction in private/iframe modes
  }
  return 'classic_mahogany';
}

export function saveSelectedPoolCueId(id: PoolCueId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POOL_SELECTED_CUE_STORAGE_KEY, id);
  } catch {
    // Ignore storage restriction
  }
}
