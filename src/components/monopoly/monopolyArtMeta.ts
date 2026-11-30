import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '../../game/monopolyData';
import { getDieFaceAngle, normalizeDeg } from '../../game/parchisiAnimation';
import type {
  MonopolyCard,
  MonopolyColorGroup,
  MonopolyLastCard,
} from '../../game/monopolyTypes';

export type MonopolyCardArtKind =
  | 'go_arrow'
  | 'railroad'
  | 'utility'
  | 'money_bag'
  | 'fine_pay'
  | 'repairs'
  | 'jail_bars'
  | 'jail_free_key'
  | 'detour_back'
  | 'birthday_gift'
  | 'move_advance';

const ALL_CARDS: MonopolyCard[] = [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS];

const FRENCH_CARD_COPY: Record<string, { title: string; description: string }> = {
  // Chance (16 cards)
  ch_go: {
    title: 'Avancez jusqu’à Départ',
    description: 'Avancez directement jusqu’à la case Départ et touchez $200.',
  },
  ch_illinois: {
    title: 'Rendez-vous à Illinois Ave.',
    description: 'Avancez jusqu’à Illinois Avenue. Si vous passez par Départ, touchez $200.',
  },
  ch_st_charles: {
    title: 'Avancez à St. Charles Place',
    description: 'Avancez jusqu’à St. Charles Place. Si vous passez par Départ, touchez $200.',
  },
  ch_boardwalk: {
    title: 'Promenade sur Boardwalk',
    description: 'Avancez votre pion directement sur Boardwalk.',
  },
  ch_reading: {
    title: 'Voyage à Reading Railroad',
    description: 'Prenez le train pour Reading Railroad. Si vous passez par Départ, touchez $200.',
  },
  ch_nearest_rr_1: {
    title: 'Avancez à la Gare la plus proche',
    description: 'Avancez à la Gare suivante. Si elle appartient à un joueur, payez le double du loyer.',
  },
  ch_nearest_rr_2: {
    title: 'Billet de Train Express',
    description: 'Avancez à la Gare suivante. Si elle appartient à un joueur, payez le double du loyer.',
  },
  ch_nearest_util: {
    title: 'Avancez à la Compagnie la plus proche',
    description: 'Avancez à la Compagnie suivante. Si elle est possédée, payez 10× le résultat des dés.',
  },
  ch_dividend: {
    title: 'Dividende de la Banque',
    description: 'La Banque vous verse un dividende de $50.',
  },
  ch_building_loan: {
    title: 'Votre immeuble rapporte',
    description: 'Votre prêt immobilier arrive à échéance. Recevez $150.',
  },
  ch_speeding: {
    title: 'Amende pour excès de vitesse',
    description: 'Payez une amende de $15 à la Banque.',
  },
  ch_chairman: {
    title: 'Président du Conseil',
    description: 'Vous êtes élu Président du Conseil d’Administration. Versez $50 à votre partenaire.',
  },
  ch_back_3: {
    title: 'Déviation imprévue',
    description: 'Reculez de 3 cases.',
  },
  ch_repairs: {
    title: 'Réparations générales',
    description: 'Entretenez vos propriétés : payez $25 par maison et $100 par hôtel.',
  },
  ch_jail: {
    title: 'Allez directement en Prison',
    description: 'Allez en Prison sans passer par la case Départ et sans toucher $200.',
  },
  ch_gojf: {
    title: 'Vous êtes libéré de Prison',
    description: 'Conservez précieusement cette carte jusqu’à son utilisation ou échangez-la.',
  },

  // Community Chest (16 cards)
  cc_go: {
    title: 'Avancez jusqu’à Départ',
    description: 'Avancez directement jusqu’à la case Départ et touchez $200.',
  },
  cc_bank_error: {
    title: 'Erreur de la Banque en votre faveur',
    description: 'La Banque fait une erreur en votre faveur. Recevez $200.',
  },
  cc_doctor: {
    title: 'Visite chez le médecin',
    description: 'Payez les honoraires du médecin : $50.',
  },
  cc_stock: {
    title: 'Vente de votre stock',
    description: 'La vente de vos actions vous rapporte $50.',
  },
  cc_holiday: {
    title: 'Fonds de vacances',
    description: 'Votre épargne vacances arrive à terme. Recevez $100.',
  },
  cc_tax_refund: {
    title: 'Remboursement d’impôts',
    description: 'Les contributions vous remboursent $20.',
  },
  cc_birthday: {
    title: 'C’est votre anniversaire !',
    description: 'Recevez $10 de la part de votre partenaire.',
  },
  cc_life_insurance: {
    title: 'Assurance-vie à échéance',
    description: 'Votre assurance-vie arrive à échéance. Recevez $100.',
  },
  cc_hospital: {
    title: 'Frais d’hospitalisation',
    description: 'Payez $100 de frais médicaux à la Banque.',
  },
  cc_school: {
    title: 'Frais de scolarité',
    description: 'Payez $50 de frais de scolarité à la Banque.',
  },
  cc_consultancy: {
    title: 'Honoraires de conseil',
    description: 'Recevez $25 pour vos services de conseil.',
  },
  cc_beauty: {
    title: 'Deuxième prix de beauté',
    description: 'Vous remportez le 2e prix d’un concours de beauté. Recevez $10.',
  },
  cc_inherit: {
    title: 'Vous héritez de $100',
    description: 'Un héritage familial vous rapporte $100.',
  },
  cc_repairs: {
    title: 'Travaux de voirie',
    description: 'Contribution aux réparations de voirie : $40 par maison et $115 par hôtel.',
  },
  cc_jail: {
    title: 'Allez directement en Prison',
    description: 'Allez en Prison sans passer par la case Départ et sans toucher $200.',
  },
  cc_gojf: {
    title: 'Vous êtes libéré de Prison',
    description: 'Conservez précieusement cette carte jusqu’à son utilisation ou échangez-la.',
  },
};

/**
 * Pure deterministic classifier that maps any Chance or Community Chest card
 * (either full MonopolyCard or synced MonopolyLastCard) to its bespoke SVG artwork kind.
 */
export function resolveCardArtKind(
  card: Pick<MonopolyLastCard, 'deck' | 'title' | 'description'>,
): MonopolyCardArtKind {
  const matched = ALL_CARDS.find(
    (c) => c.deck === card.deck && c.title === card.title,
  );

  if (matched) {
    switch (matched.effect) {
      case 'get_out_of_jail_free':
        return 'jail_free_key';
      case 'go_to_jail':
        return 'jail_bars';
      case 'repairs':
        return 'repairs';
      case 'go_back':
        return 'detour_back';
      case 'advance_nearest_railroad':
        return 'railroad';
      case 'advance_nearest_utility':
        return 'utility';
      case 'advance_to':
        if (matched.targetSpace === 0) return 'go_arrow';
        if (matched.targetSpace === 5) return 'railroad';
        return 'move_advance';
      case 'collect_from_opponent':
        return 'birthday_gift';
      case 'collect':
        return 'money_bag';
      case 'pay':
      case 'pay_opponent':
        return 'fine_pay';
    }
  }

  const text = `${card.title} ${card.description}`.toLowerCase();
  if (text.includes('jail free') || text.includes('libéré')) return 'jail_free_key';
  if (text.includes('jail') || text.includes('prison')) return 'jail_bars';
  if (text.includes('repair') || text.includes('réparation')) return 'repairs';
  if (text.includes('back') || text.includes('recule')) return 'detour_back';
  if (text.includes('railroad') || text.includes('train') || text.includes('gare')) return 'railroad';
  if (text.includes('utility') || text.includes('compagnie')) return 'utility';
  if (text.includes('advance to go') || text.includes('départ')) return 'go_arrow';
  if (text.includes('birthday') || text.includes('anniversaire')) return 'birthday_gift';
  if (text.includes('advance') || text.includes('walk')) return 'move_advance';
  if (text.includes('pay') || text.includes('fine') || text.includes('fee')) return 'fine_pay';
  return 'money_bag';
}

/**
 * Returns polished French title & description for any synced MonopolyLastCard
 * without altering the underlying Firestore schema or card IDs.
 */
export function getLocalizedCardCopy(
  card: Pick<MonopolyLastCard, 'deck' | 'title' | 'description'>,
): { title: string; description: string } {
  const matched = ALL_CARDS.find(
    (c) => c.deck === card.deck && c.title === card.title,
  );
  if (matched && FRENCH_CARD_COPY[matched.id]) {
    return FRENCH_CARD_COPY[matched.id];
  }
  return { title: card.title, description: card.description };
}

export interface MonopolyDieRotation3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Computes a cumulative multi-axis (X, Y, Z) 3D cube tumble for Monopoly dice
 * so each roll visibly spins >= 2 full turns in 3D space and lands squarely
 * upright on the exact rolled face (1..6) with zero sudden reset.
 */
export function computeMonopolyDieRotation3D(
  current: MonopolyDieRotation3D,
  targetValue: number,
  variant: 'a' | 'b',
  rollSeq: number,
): MonopolyDieRotation3D {
  const base = getDieFaceAngle(targetValue);
  const alt = rollSeq % 2 === 0 ? 1 : -1;

  const xDir = variant === 'a' ? 1 : -1;
  const yDir = variant === 'a' ? alt : -alt;
  const zDir = variant === 'a' ? -alt : alt;

  const minSpinX = 720; // 2 full X rotations
  const minSpinY = 720; // 2 full Y rotations
  const minSpinZ = 360; // 1 full Z twist (always settles at modulo 360 === 0 so pips stay upright!)

  const nextX =
    xDir > 0
      ? base.x + Math.ceil((current.x + minSpinX - base.x) / 360) * 360
      : base.x + Math.floor((current.x - minSpinX - base.x) / 360) * 360;

  const nextY =
    yDir > 0
      ? base.y + Math.ceil((current.y + minSpinY - base.y) / 360) * 360
      : base.y + Math.floor((current.y - minSpinY - base.y) / 360) * 360;

  const nextZ =
    zDir > 0
      ? Math.ceil((current.z + minSpinZ) / 360) * 360
      : Math.floor((current.z - minSpinZ) / 360) * 360;

  return { x: nextX, y: nextY, z: nextZ };
}

/** Verify helper for tests: check that a 3D rotation settles on exact face angle */
export function doesRotationMatchFace(rot: MonopolyDieRotation3D, face: number): boolean {
  const expected = getDieFaceAngle(face);
  return (
    normalizeDeg(rot.x) === normalizeDeg(expected.x) &&
    normalizeDeg(rot.y) === normalizeDeg(expected.y) &&
    normalizeDeg(rot.z) === 0
  );
}

/**
 * Returns WCAG-AA compliant foreground text color for any street color group banner.
 */
export function getDeedHeaderTextColor(group: MonopolyColorGroup): string {
  return group === 'yellow' || group === 'light_blue' ? '#1F242D' : '#FFFFFF';
}

/**
 * Formats cash values cleanly with comma grouping (e.g. 1500 -> "$1,500").
 */
export function formatMonopolyCash(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return amount < 0 ? `-$${grouped}` : `$${grouped}`;
}
