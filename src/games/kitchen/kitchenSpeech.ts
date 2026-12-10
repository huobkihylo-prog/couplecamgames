import type { Language } from '../../types/duoplay';

export type ChefSpeechKind =
  | 'fire_panic'
  | 'burn_warning'
  | 'served_combo'
  | 'angry_customer'
  | 'action_tea'
  | 'action_tacos'
  | 'action_pizza';

export interface ChefSpeechBubble {
  id: string;
  chefId: string;
  kind: ChefSpeechKind;
  text: string;
  urgent: boolean;
  priority: number;
  createdAtSec: number;
  expiresAtSec: number;
}

const SPEECH_PRIORITY: Record<ChefSpeechKind, number> = {
  fire_panic: 100,
  burn_warning: 80,
  angry_customer: 65,
  served_combo: 50,
  action_tea: 25,
  action_tacos: 25,
  action_pizza: 25,
};

const SPEECH_DURATION_SEC: Record<ChefSpeechKind, number> = {
  fire_panic: 2.35,
  burn_warning: 2.0,
  angry_customer: 2.1,
  served_combo: 1.9,
  action_tea: 1.75,
  action_tacos: 1.75,
  action_pizza: 1.75,
};

const SPEECH_LINES: Record<ChefSpeechKind, Record<Language, readonly string[]>> = {
  fire_panic: {
    fr: ['AU FEU !! 🔥', 'Vite, l’extincteur !!', 'Ça brûle !! 😱'],
    en: ['FIRE!! 🔥', 'Get the extinguisher!!', 'Help!! It’s burning!!'],
    ar: ['العافية !! 🔥', 'عتقونا بالطفاية !!', 'الكوزينة شاعلة !! 😱'],
  },
  burn_warning: {
    fr: ['Attention, ça va brûler ! ⚠️', 'Vite, la poêle !!'],
    en: ['Watch out, it’s burning! ⚠️', 'Hurry, check the stove!!'],
    ar: ['ردّ البال غيتحرق ! ⚠️', 'زرب عليها !!'],
  },
  served_combo: {
    fr: ['Chaud devant ! 🍽️', 'Yallah, suivant !', 'Magnifique ! 🔥'],
    en: ['Order up! 🍽️', 'Hot and fresh!', 'Boom! Great dish!'],
    ar: ['سخون قدّامك ! 🍽️', 'بصحة والراحة !', 'تبارك الله ! 🔥'],
  },
  angry_customer: {
    fr: ['Le client s’énerve ! 😅', 'Vite, on sert !'],
    en: ['Customer is getting mad! 😅', 'Hurry up!'],
    ar: ['الكليان تقلّق ! 😅', 'زرب علينا !'],
  },
  action_tea: {
    fr: ['Atay bien sucré ! 🫖', 'Menthe fraîche ! 🌿'],
    en: ['Sweet mint tea! 🫖', 'Fresh mint! 🌿'],
    ar: ['أتاي مشحّر ! 🫖', 'النعناع والسكر ! 🌿'],
  },
  action_tacos: {
    fr: ['Tacos sauce algérienne ! 🌮', 'Sur la plaque ! 🌮'],
    en: ['Saucy tacos coming up! 🌮', 'Sizzling tacos! 🌮'],
    ar: ['طاكوس بالصلصات ! 🌮', 'سخون على المقلاة ! 🌮'],
  },
  action_pizza: {
    fr: ['Pizza au feu de bois ! 🍕', 'Fromage fondant ! 🍕'],
    en: ['Wood-fired pizza! 🍕', 'In the brick oven! 🍕'],
    ar: ['بيتزا ففرن الحطب ! 🍕', 'بالفرماج الدائب ! 🍕'],
  },
};

export function pickChefSpeechLine(
  kind: ChefSpeechKind,
  lang: Language,
  seed: number = 0,
): string {
  const bank = SPEECH_LINES[kind][lang] ?? SPEECH_LINES[kind].fr;
  const idx = Math.abs(Math.trunc(seed)) % bank.length;
  return bank[idx];
}

export function getChefSpeechPriority(kind: ChefSpeechKind): number {
  return SPEECH_PRIORITY[kind];
}

export function getChefSpeechDurationSec(kind: ChefSpeechKind): number {
  return SPEECH_DURATION_SEC[kind];
}

/**
 * Deterministic rate-limited chef speech bubble scheduler (ZERO Firestore writes!).
 * Guarantees bubbles stay compact, never spam, and always let 🔥 Fire Panic override calmer lines.
 */
export class ChefSpeechTracker {
  private activeByChef = new Map<string, ChefSpeechBubble>();
  private lastSpokenSecByChef = new Map<string, number>();
  private lastKindGlobalSec = new Map<ChefSpeechKind, number>();
  private seq = 0;

  public reset(): void {
    this.activeByChef.clear();
    this.lastSpokenSecByChef.clear();
    this.lastKindGlobalSec.clear();
    this.seq = 0;
  }

  public trigger(
    chefId: string,
    kind: ChefSpeechKind,
    lang: Language,
    nowSec: number,
    options?: { seed?: number; minChefCooldownSec?: number; minKindGlobalCooldownSec?: number },
  ): ChefSpeechBubble | null {
    const priority = getChefSpeechPriority(kind);
    const existing = this.activeByChef.get(chefId);
    const isUrgent = kind === 'fire_panic' || kind === 'burn_warning';

    // Prune if existing bubble expired
    const liveExisting = existing && existing.expiresAtSec > nowSec ? existing : null;

    // Never let a lower-priority line overwrite an active higher-priority bubble
    if (liveExisting && liveExisting.priority > priority) {
      return null;
    }

    // Per-chef cooldown (urgent fire panic can override calm lines immediately, but still rate-limits itself)
    const minChefCd =
      options?.minChefCooldownSec ??
      (kind === 'fire_panic' ? 2.8 : kind === 'burn_warning' ? 3.2 : 3.6);
    const lastChef = this.lastSpokenSecByChef.get(chefId) ?? -999;
    const bypassingForUrgent = Boolean(liveExisting && liveExisting.priority < priority && isUrgent);
    if (!bypassingForUrgent && nowSec - lastChef < minChefCd) {
      return null;
    }

    // Global per-kind cooldown so 4 chefs don't spam identical bubbles at the exact same millisecond
    const minGlobalCd =
      options?.minKindGlobalCooldownSec ??
      (kind === 'fire_panic' ? 1.1 : kind === 'burn_warning' ? 2.4 : 2.6);
    const lastGlobal = this.lastKindGlobalSec.get(kind) ?? -999;
    if (nowSec - lastGlobal < minGlobalCd) {
      return null;
    }

    this.seq += 1;
    const text = pickChefSpeechLine(kind, lang, (options?.seed ?? this.seq) + this.seq);
    const duration = getChefSpeechDurationSec(kind);
    const bubble: ChefSpeechBubble = {
      id: `sp-${this.seq}`,
      chefId,
      kind,
      text,
      urgent: isUrgent,
      priority,
      createdAtSec: nowSec,
      expiresAtSec: nowSec + duration,
    };

    this.activeByChef.set(chefId, bubble);
    this.lastSpokenSecByChef.set(chefId, nowSec);
    this.lastKindGlobalSec.set(kind, nowSec);
    return bubble;
  }

  public getActiveBubbles(nowSec: number): ChefSpeechBubble[] {
    const out: ChefSpeechBubble[] = [];
    for (const [chefId, bubble] of this.activeByChef.entries()) {
      if (bubble.expiresAtSec <= nowSec) {
        this.activeByChef.delete(chefId);
      } else {
        out.push(bubble);
      }
    }
    return out;
  }
}
