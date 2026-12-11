import { MonopolyCard, MonopolyColorGroup, MonopolySpace, MonopolyTokenId } from './monopolyTypes';

export const MONOPOLY_STARTING_CASH = 1500;
export const MONOPOLY_GO_SALARY = 200;
export const MONOPOLY_JAIL_FINE = 50;
export const MONOPOLY_JAIL_SPACE = 10;
export const MONOPOLY_BOARD_SIZE = 40;

export const MONOPOLY_TOKENS: Record<
  MonopolyTokenId,
  { id: MonopolyTokenId; emoji: string; label: string; color: string; bg: string }
> = {
  hat: { id: 'hat', emoji: '🎩', label: 'Top Hat', color: '#1F242D', bg: '#F3EFEA' },
  car: { id: 'car', emoji: '🚗', label: 'Race Car', color: '#E11D48', bg: '#FFE4E6' },
  dog: { id: 'dog', emoji: '🐕', label: 'Scottie Dog', color: '#B45309', bg: '#FEF3C7' },
  ship: { id: 'ship', emoji: '🚢', label: 'Battleship', color: '#1D4ED8', bg: '#DBEAFE' },
};

export const COLOR_GROUP_META: Record<
  MonopolyColorGroup,
  { name: string; hex: string; softBg: string; border: string; spaces: number[] }
> = {
  brown: { name: 'Brown', hex: '#8C472B', softBg: '#F6EDE4', border: '#8C472B', spaces: [1, 3] },
  light_blue: { name: 'Light Blue', hex: '#A3D6F5', softBg: '#EBF7FD', border: '#A3D6F5', spaces: [6, 8, 9] },
  pink: { name: 'Pink', hex: '#E0218A', softBg: '#FDF2F8', border: '#E0218A', spaces: [11, 13, 14] },
  orange: { name: 'Orange', hex: '#F48C16', softBg: '#FFF7ED', border: '#F48C16', spaces: [16, 18, 19] },
  red: { name: 'Red', hex: '#EE1C25', softBg: '#FEF2F2', border: '#EE1C25', spaces: [21, 23, 24] },
  yellow: { name: 'Yellow', hex: '#FFF200', softBg: '#FEFCE8', border: '#FFF200', spaces: [26, 27, 29] },
  green: { name: 'Green', hex: '#11A64A', softBg: '#F0FDF4', border: '#11A64A', spaces: [31, 32, 34] },
  dark_blue: { name: 'Dark Blue', hex: '#0066B3', softBg: '#EFF6FF', border: '#0066B3', spaces: [37, 39] },
};

export const RAILROAD_SPACES = [5, 15, 25, 35];
export const UTILITY_SPACES = [12, 28];

export const MONOPOLY_SPACES: MonopolySpace[] = [
  { index: 0, name: 'GO', shortName: 'GO', type: 'go' },
  {
    index: 1,
    name: 'Mediterranean Avenue',
    shortName: 'Mediterr.',
    type: 'street',
    colorGroup: 'brown',
    price: 60,
    mortgageValue: 30,
    houseCost: 50,
    rents: [2, 10, 30, 90, 160, 250],
  },
  { index: 2, name: 'Community Chest', shortName: 'Chest', type: 'community_chest' },
  {
    index: 3,
    name: 'Baltic Avenue',
    shortName: 'Baltic',
    type: 'street',
    colorGroup: 'brown',
    price: 60,
    mortgageValue: 30,
    houseCost: 50,
    rents: [4, 20, 60, 180, 320, 450],
  },
  { index: 4, name: 'Income Tax', shortName: 'Inc. Tax', type: 'tax', taxAmount: 200 },
  {
    index: 5,
    name: 'Reading Railroad',
    shortName: 'Reading RR',
    type: 'railroad',
    price: 200,
    mortgageValue: 100,
  },
  {
    index: 6,
    name: 'Oriental Avenue',
    shortName: 'Oriental',
    type: 'street',
    colorGroup: 'light_blue',
    price: 100,
    mortgageValue: 50,
    houseCost: 50,
    rents: [6, 30, 90, 270, 400, 550],
  },
  { index: 7, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    index: 8,
    name: 'Vermont Avenue',
    shortName: 'Vermont',
    type: 'street',
    colorGroup: 'light_blue',
    price: 100,
    mortgageValue: 50,
    houseCost: 50,
    rents: [6, 30, 90, 270, 400, 550],
  },
  {
    index: 9,
    name: 'Connecticut Avenue',
    shortName: 'Connect.',
    type: 'street',
    colorGroup: 'light_blue',
    price: 120,
    mortgageValue: 60,
    houseCost: 50,
    rents: [8, 40, 100, 300, 450, 600],
  },
  { index: 10, name: 'Jail / Just Visiting', shortName: 'JAIL', type: 'jail' },
  {
    index: 11,
    name: 'St. Charles Place',
    shortName: 'St. Charles',
    type: 'street',
    colorGroup: 'pink',
    price: 140,
    mortgageValue: 70,
    houseCost: 100,
    rents: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 12,
    name: 'Electric Company',
    shortName: 'Electric',
    type: 'utility',
    price: 150,
    mortgageValue: 75,
  },
  {
    index: 13,
    name: 'States Avenue',
    shortName: 'States',
    type: 'street',
    colorGroup: 'pink',
    price: 140,
    mortgageValue: 70,
    houseCost: 100,
    rents: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 14,
    name: 'Virginia Avenue',
    shortName: 'Virginia',
    type: 'street',
    colorGroup: 'pink',
    price: 160,
    mortgageValue: 80,
    houseCost: 100,
    rents: [12, 60, 180, 500, 700, 900],
  },
  {
    index: 15,
    name: 'Pennsylvania Railroad',
    shortName: 'Penn. RR',
    type: 'railroad',
    price: 200,
    mortgageValue: 100,
  },
  {
    index: 16,
    name: 'St. James Place',
    shortName: 'St. James',
    type: 'street',
    colorGroup: 'orange',
    price: 180,
    mortgageValue: 90,
    houseCost: 100,
    rents: [14, 70, 200, 550, 750, 950],
  },
  { index: 17, name: 'Community Chest', shortName: 'Chest', type: 'community_chest' },
  {
    index: 18,
    name: 'Tennessee Avenue',
    shortName: 'Tennessee',
    type: 'street',
    colorGroup: 'orange',
    price: 180,
    mortgageValue: 90,
    houseCost: 100,
    rents: [14, 70, 200, 550, 750, 950],
  },
  {
    index: 19,
    name: 'New York Avenue',
    shortName: 'New York',
    type: 'street',
    colorGroup: 'orange',
    price: 200,
    mortgageValue: 100,
    houseCost: 100,
    rents: [16, 80, 220, 600, 800, 1000],
  },
  { index: 20, name: 'Free Parking', shortName: 'PARKING', type: 'free_parking' },
  {
    index: 21,
    name: 'Kentucky Avenue',
    shortName: 'Kentucky',
    type: 'street',
    colorGroup: 'red',
    price: 220,
    mortgageValue: 110,
    houseCost: 150,
    rents: [18, 90, 250, 700, 875, 1050],
  },
  { index: 22, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    index: 23,
    name: 'Indiana Avenue',
    shortName: 'Indiana',
    type: 'street',
    colorGroup: 'red',
    price: 220,
    mortgageValue: 110,
    houseCost: 150,
    rents: [18, 90, 250, 700, 875, 1050],
  },
  {
    index: 24,
    name: 'Illinois Avenue',
    shortName: 'Illinois',
    type: 'street',
    colorGroup: 'red',
    price: 240,
    mortgageValue: 120,
    houseCost: 150,
    rents: [20, 100, 300, 750, 925, 1100],
  },
  {
    index: 25,
    name: 'B. & O. Railroad',
    shortName: 'B&O RR',
    type: 'railroad',
    price: 200,
    mortgageValue: 100,
  },
  {
    index: 26,
    name: 'Atlantic Avenue',
    shortName: 'Atlantic',
    type: 'street',
    colorGroup: 'yellow',
    price: 260,
    mortgageValue: 130,
    houseCost: 150,
    rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 27,
    name: 'Ventnor Avenue',
    shortName: 'Ventnor',
    type: 'street',
    colorGroup: 'yellow',
    price: 260,
    mortgageValue: 130,
    houseCost: 150,
    rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 28,
    name: 'Water Works',
    shortName: 'Water Wks',
    type: 'utility',
    price: 150,
    mortgageValue: 75,
  },
  {
    index: 29,
    name: 'Marvin Gardens',
    shortName: 'Marvin G.',
    type: 'street',
    colorGroup: 'yellow',
    price: 280,
    mortgageValue: 140,
    houseCost: 150,
    rents: [24, 120, 360, 850, 1025, 1200],
  },
  { index: 30, name: 'Go To Jail', shortName: 'GO JAIL', type: 'go_to_jail' },
  {
    index: 31,
    name: 'Pacific Avenue',
    shortName: 'Pacific',
    type: 'street',
    colorGroup: 'green',
    price: 300,
    mortgageValue: 150,
    houseCost: 200,
    rents: [26, 130, 390, 900, 1100, 1275],
  },
  {
    index: 32,
    name: 'North Carolina Avenue',
    shortName: 'N. Carolina',
    type: 'street',
    colorGroup: 'green',
    price: 300,
    mortgageValue: 150,
    houseCost: 200,
    rents: [26, 130, 390, 900, 1100, 1275],
  },
  { index: 33, name: 'Community Chest', shortName: 'Chest', type: 'community_chest' },
  {
    index: 34,
    name: 'Pennsylvania Avenue',
    shortName: 'Pennsylv.',
    type: 'street',
    colorGroup: 'green',
    price: 320,
    mortgageValue: 160,
    houseCost: 200,
    rents: [28, 150, 450, 1000, 1200, 1400],
  },
  {
    index: 35,
    name: 'Short Line Railroad',
    shortName: 'Short Line',
    type: 'railroad',
    price: 200,
    mortgageValue: 100,
  },
  { index: 36, name: 'Chance', shortName: 'Chance', type: 'chance' },
  {
    index: 37,
    name: 'Park Place',
    shortName: 'Park Place',
    type: 'street',
    colorGroup: 'dark_blue',
    price: 350,
    mortgageValue: 175,
    houseCost: 200,
    rents: [35, 175, 500, 1100, 1300, 1500],
  },
  { index: 38, name: 'Luxury Tax', shortName: 'Lux. Tax', type: 'tax', taxAmount: 100 },
  {
    index: 39,
    name: 'Boardwalk',
    shortName: 'Boardwalk',
    type: 'street',
    colorGroup: 'dark_blue',
    price: 400,
    mortgageValue: 200,
    houseCost: 200,
    rents: [50, 200, 600, 1400, 1700, 2000],
  },
];

export const CHANCE_CARDS: MonopolyCard[] = [
  {
    id: 'ch_go',
    deck: 'chance',
    title: 'Advance to GO',
    description: 'Advance to GO and collect $200.',
    effect: 'advance_to',
    targetSpace: 0,
  },
  {
    id: 'ch_illinois',
    deck: 'chance',
    title: 'Advance to Illinois Ave.',
    description: 'Advance to Illinois Avenue. If you pass GO, collect $200.',
    effect: 'advance_to',
    targetSpace: 24,
  },
  {
    id: 'ch_st_charles',
    deck: 'chance',
    title: 'Advance to St. Charles Place',
    description: 'Advance to St. Charles Place. If you pass GO, collect $200.',
    effect: 'advance_to',
    targetSpace: 11,
  },
  {
    id: 'ch_boardwalk',
    deck: 'chance',
    title: 'Take a Walk on Boardwalk',
    description: 'Advance token directly to Boardwalk.',
    effect: 'advance_to',
    targetSpace: 39,
  },
  {
    id: 'ch_reading',
    deck: 'chance',
    title: 'Trip to Reading Railroad',
    description: 'Take a trip to Reading Railroad. If you pass GO, collect $200.',
    effect: 'advance_to',
    targetSpace: 5,
  },
  {
    id: 'ch_nearest_rr_1',
    deck: 'chance',
    title: 'Advance to Nearest Railroad',
    description: 'Advance to the nearest Railroad. If owned, pay twice the rental.',
    effect: 'advance_nearest_railroad',
    railroadMultiplier: 2,
  },
  {
    id: 'ch_nearest_rr_2',
    deck: 'chance',
    title: 'Express Train Ticket',
    description: 'Advance to the nearest Railroad. If owned, pay twice the rental.',
    effect: 'advance_nearest_railroad',
    railroadMultiplier: 2,
  },
  {
    id: 'ch_nearest_util',
    deck: 'chance',
    title: 'Advance to Nearest Utility',
    description: 'Advance to the nearest Utility. If owned, pay 10× dice roll.',
    effect: 'advance_nearest_utility',
    utilityMultiplier: 10,
  },
  {
    id: 'ch_dividend',
    deck: 'chance',
    title: 'Bank Dividend',
    description: 'Bank pays you a dividend of $50.',
    effect: 'collect',
    amount: 50,
  },
  {
    id: 'ch_building_loan',
    deck: 'chance',
    title: 'Building Loan Matures',
    description: 'Your building loan matures. Collect $150.',
    effect: 'collect',
    amount: 150,
  },
  {
    id: 'ch_speeding',
    deck: 'chance',
    title: 'Speeding Fine',
    description: 'Pay speeding fine of $15.',
    effect: 'pay',
    amount: 15,
  },
  {
    id: 'ch_chairman',
    deck: 'chance',
    title: 'Chairman of the Board',
    description: 'You have been elected Chairman. Pay your partner $50.',
    effect: 'pay_opponent',
    amount: 50,
  },
  {
    id: 'ch_back_3',
    deck: 'chance',
    title: 'Detour Ahead',
    description: 'Go back 3 spaces.',
    effect: 'go_back',
    amount: 3,
  },
  {
    id: 'ch_repairs',
    deck: 'chance',
    title: 'General Repairs',
    description: 'Make general repairs on all your properties: $25 per house, $100 per hotel.',
    effect: 'repairs',
    houseRepairCost: 25,
    hotelRepairCost: 100,
  },
  {
    id: 'ch_jail',
    deck: 'chance',
    title: 'Go Directly to Jail',
    description: 'Go to Jail. Do not pass GO, do not collect $200.',
    effect: 'go_to_jail',
  },
  {
    id: 'ch_gojf',
    deck: 'chance',
    title: 'Get Out of Jail Free',
    description: 'Keep this card until needed, or trade it with your partner.',
    effect: 'get_out_of_jail_free',
  },
];

export const COMMUNITY_CHEST_CARDS: MonopolyCard[] = [
  {
    id: 'cc_go',
    deck: 'community_chest',
    title: 'Advance to GO',
    description: 'Advance to GO and collect $200.',
    effect: 'advance_to',
    targetSpace: 0,
  },
  {
    id: 'cc_bank_error',
    deck: 'community_chest',
    title: 'Bank Error in Your Favor',
    description: 'Bank error in your favor. Collect $200.',
    effect: 'collect',
    amount: 200,
  },
  {
    id: 'cc_doctor',
    deck: 'community_chest',
    title: "Doctor's Fee",
    description: "Doctor's fees. Pay $50.",
    effect: 'pay',
    amount: 50,
  },
  {
    id: 'cc_stock',
    deck: 'community_chest',
    title: 'From Sale of Stock',
    description: 'From sale of stock you get $50.',
    effect: 'collect',
    amount: 50,
  },
  {
    id: 'cc_holiday',
    deck: 'community_chest',
    title: 'Holiday Fund Matures',
    description: 'Holiday fund matures. Receive $100.',
    effect: 'collect',
    amount: 100,
  },
  {
    id: 'cc_tax_refund',
    deck: 'community_chest',
    title: 'Income Tax Refund',
    description: 'Income tax refund. Collect $20.',
    effect: 'collect',
    amount: 20,
  },
  {
    id: 'cc_birthday',
    deck: 'community_chest',
    title: 'It Is Your Birthday',
    description: 'Collect $10 from your partner.',
    effect: 'collect_from_opponent',
    amount: 10,
  },
  {
    id: 'cc_life_insurance',
    deck: 'community_chest',
    title: 'Life Insurance Matures',
    description: 'Life insurance matures. Collect $100.',
    effect: 'collect',
    amount: 100,
  },
  {
    id: 'cc_hospital',
    deck: 'community_chest',
    title: 'Hospital Fees',
    description: 'Pay hospital fees of $100.',
    effect: 'pay',
    amount: 100,
  },
  {
    id: 'cc_school',
    deck: 'community_chest',
    title: 'School Fees',
    description: 'Pay school fees of $50.',
    effect: 'pay',
    amount: 50,
  },
  {
    id: 'cc_consultancy',
    deck: 'community_chest',
    title: 'Consultancy Fee',
    description: 'Receive $25 consultancy fee.',
    effect: 'collect',
    amount: 25,
  },
  {
    id: 'cc_beauty',
    deck: 'community_chest',
    title: 'Second Prize in Beauty Contest',
    description: 'You won second prize in a beauty contest. Collect $10.',
    effect: 'collect',
    amount: 10,
  },
  {
    id: 'cc_inherit',
    deck: 'community_chest',
    title: 'You Inherit $100',
    description: 'You inherit $100.',
    effect: 'collect',
    amount: 100,
  },
  {
    id: 'cc_repairs',
    deck: 'community_chest',
    title: 'Street Repairs Assessment',
    description: 'You are assessed for street repairs: $40 per house, $115 per hotel.',
    effect: 'repairs',
    houseRepairCost: 40,
    hotelRepairCost: 115,
  },
  {
    id: 'cc_jail',
    deck: 'community_chest',
    title: 'Go Directly to Jail',
    description: 'Go to Jail. Do not pass GO, do not collect $200.',
    effect: 'go_to_jail',
  },
  {
    id: 'cc_gojf',
    deck: 'community_chest',
    title: 'Get Out of Jail Free',
    description: 'Keep this card until needed, or trade it with your partner.',
    effect: 'get_out_of_jail_free',
  },
];

export const ALL_CARDS_BY_ID: Record<string, MonopolyCard> = Object.fromEntries(
  [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS].map((card) => [card.id, card])
);

export function isOwnableSpace(space: MonopolySpace): boolean {
  return space.type === 'street' || space.type === 'railroad' || space.type === 'utility';
}

export interface BoardGridCoord {
  /** 1-indexed CSS grid row (1..11) */
  row: number;
  /** 1-indexed CSS grid col (1..11) */
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
  /** Percentage center X (0..100) for token animation */
  xPct: number;
  /** Percentage center Y (0..100) for token animation */
  yPct: number;
}

/**
 * Maps 40 classic Monopoly spaces around an 11×11 perimeter grid.
 * Grid track sizes: corners = 1.55fr, regular tiles = 1fr (total = 12.1fr).
 */
export function getBoardGridCoord(spaceIndex: number): BoardGridCoord {
  const idx = ((spaceIndex % MONOPOLY_BOARD_SIZE) + MONOPOLY_BOARD_SIZE) % MONOPOLY_BOARD_SIZE;
  let row = 11;
  let col = 11;
  let side: BoardGridCoord['side'] = 'corner';

  if (idx === 0) {
    row = 11;
    col = 11;
    side = 'corner';
  } else if (idx > 0 && idx < 10) {
    row = 11;
    col = 11 - idx;
    side = 'bottom';
  } else if (idx === 10) {
    row = 11;
    col = 1;
    side = 'corner';
  } else if (idx > 10 && idx < 20) {
    row = 11 - (idx - 10);
    col = 1;
    side = 'left';
  } else if (idx === 20) {
    row = 1;
    col = 1;
    side = 'corner';
  } else if (idx > 20 && idx < 30) {
    row = 1;
    col = 1 + (idx - 20);
    side = 'top';
  } else if (idx === 30) {
    row = 1;
    col = 11;
    side = 'corner';
  } else {
    row = 1 + (idx - 30);
    col = 11;
    side = 'right';
  }

  // Exact percentage center matching gridTemplate: "1.55fr repeat(9, 1fr) 1.55fr"
  const cornerTrack = 1.55;
  const total = cornerTrack + 9 + cornerTrack; // 12.1
  const trackCenter = (pos1to11: number) => {
    if (pos1to11 === 1) return (cornerTrack / 2 / total) * 100;
    if (pos1to11 === 11) return ((cornerTrack + 9 + cornerTrack / 2) / total) * 100;
    return ((cornerTrack + (pos1to11 - 2) + 0.5) / total) * 100;
  };

  return {
    row,
    col,
    side,
    xPct: trackCenter(col),
    yPct: trackCenter(row),
  };
}
