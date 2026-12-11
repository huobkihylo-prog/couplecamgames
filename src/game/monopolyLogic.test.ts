import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_GROUP_META,
  getBoardGridCoord,
  MONOPOLY_SPACES,
  MONOPOLY_STARTING_CASH,
} from './monopolyData';
import {
  applyMonopolyAction,
  buildHouse,
  buyCurrentProperty,
  calculateRent,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  createInitialMonopolyState,
  createInitialMonopolyStateForPlayers,
  declareBankruptcy,
  declinePropertyToAuction,
  endTurn,
  getUnmortgageCost,
  mortgageProperty,
  passAuction,
  payJailFine,
  placeAuctionBid,
  proposeTrade,
  resolveDebtIfPaid,
  respondToTrade,
  rollDiceAndResolve,
  sellHouse,
  shouldAcceptIncomingMonopolyState,
  unmortgageProperty,
  useJailFreeCard,
} from './monopolyLogic';
import { decideNextAIAction } from './monopolyAI';

test('Board has 40 authentic classic spaces in strict real-world clockwise order', () => {
  assert.equal(MONOPOLY_SPACES.length, 40);
  assert.equal(MONOPOLY_SPACES[0].type, 'go');
  assert.equal(MONOPOLY_SPACES[10].type, 'jail');
  assert.equal(MONOPOLY_SPACES[20].type, 'free_parking');
  assert.equal(MONOPOLY_SPACES[30].type, 'go_to_jail');
  assert.equal(MONOPOLY_SPACES[39].name, 'Boardwalk');
  assert.equal(MONOPOLY_SPACES[39].price, 400);

  // Exact real-world clockwise corners:
  // 0 (GO) = bottom-right (11,11), 10 (Jail) = bottom-left (11,1),
  // 20 (Free Parking) = top-left (1,1), 30 (Go To Jail) = top-right (1,11)
  assert.deepEqual({ row: getBoardGridCoord(0).row, col: getBoardGridCoord(0).col }, { row: 11, col: 11 });
  assert.deepEqual({ row: getBoardGridCoord(10).row, col: getBoardGridCoord(10).col }, { row: 11, col: 1 });
  assert.deepEqual({ row: getBoardGridCoord(20).row, col: getBoardGridCoord(20).col }, { row: 1, col: 1 });
  assert.deepEqual({ row: getBoardGridCoord(30).row, col: getBoardGridCoord(30).col }, { row: 1, col: 11 });

  // 1..9 bottom row right -> left (col 10 down to 2)
  for (let i = 1; i <= 9; i += 1) {
    const c = getBoardGridCoord(i);
    assert.equal(c.row, 11);
    assert.equal(c.col, 11 - i);
    assert.equal(c.side, 'bottom');
  }
  // 11..19 left column bottom -> top (row 10 down to 2)
  for (let i = 11; i <= 19; i += 1) {
    const c = getBoardGridCoord(i);
    assert.equal(c.col, 1);
    assert.equal(c.row, 11 - (i - 10));
    assert.equal(c.side, 'left');
  }
  // 21..29 top row left -> right (col 2 up to 10)
  for (let i = 21; i <= 29; i += 1) {
    const c = getBoardGridCoord(i);
    assert.equal(c.row, 1);
    assert.equal(c.col, 1 + (i - 20));
    assert.equal(c.side, 'top');
  }
  // 31..39 right column top -> bottom (row 2 up to 10) looping into 0 (11,11)
  for (let i = 31; i <= 39; i += 1) {
    const c = getBoardGridCoord(i);
    assert.equal(c.col, 11);
    assert.equal(c.row, 1 + (i - 30));
    assert.equal(c.side, 'right');
  }

  const coords = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const c = getBoardGridCoord(i);
    coords.add(`${c.row},${c.col}`);
  }
  assert.equal(coords.size, 40);

  // Verify exact 1.55fr repeat(9, 1fr) 1.55fr percentage centers (total = 12.1)
  const expectedCornerMin = ((1.55 / 2) / 12.1) * 100;
  const expectedCornerMax = ((1.55 + 9 + 1.55 / 2) / 12.1) * 100;
  assert.ok(Math.abs(getBoardGridCoord(20).xPct - expectedCornerMin) < 0.001);
  assert.ok(Math.abs(getBoardGridCoord(20).yPct - expectedCornerMin) < 0.001);
  assert.ok(Math.abs(getBoardGridCoord(0).xPct - expectedCornerMax) < 0.001);
  assert.ok(Math.abs(getBoardGridCoord(0).yPct - expectedCornerMax) < 0.001);

  // Verify exact locked HEX photo colors across all 8 property groups
  assert.equal(COLOR_GROUP_META.brown.hex, '#8C472B');
  assert.equal(COLOR_GROUP_META.light_blue.hex, '#A3D6F5');
  assert.equal(COLOR_GROUP_META.pink.hex, '#E0218A');
  assert.equal(COLOR_GROUP_META.orange.hex, '#F48C16');
  assert.equal(COLOR_GROUP_META.red.hex, '#EE1C25');
  assert.equal(COLOR_GROUP_META.yellow.hex, '#FFF200');
  assert.equal(COLOR_GROUP_META.green.hex, '#11A64A');
  assert.equal(COLOR_GROUP_META.dark_blue.hex, '#0066B3');
});

test('Step animations preserve clockwise path for Passing GO, Go To Jail, and Go Back 3 Spaces', () => {
  // 1. Passing GO: 38 -> 39 -> 0 -> 1
  let sGo = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 77);
  sGo.players.host.position = 38;
  sGo = rollDiceAndResolve(sGo, 'host', [1, 2]);
  assert.deepEqual(sGo.lastMoveAnim?.steps, [39, 0, 1]);
  assert.equal(sGo.lastMoveAnim?.secondarySteps, undefined);
  assert.equal(sGo.players.host.cash, 1700);

  // 2. Landing on Go To Jail (30): walks 28 -> 29 -> 30 FIRST, then teleports to Jail (10)
  let sJail = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 78);
  sJail.players.host.position = 27;
  sJail = rollDiceAndResolve(sJail, 'host', [1, 2]);
  assert.deepEqual(sJail.lastMoveAnim?.steps, [28, 29, 30]);
  assert.deepEqual(sJail.lastMoveAnim?.secondarySteps, [10]);
  assert.equal(sJail.lastMoveAnim?.secondaryIsTeleport, true);
  assert.equal(sJail.players.host.position, 10);
  assert.equal(sJail.players.host.inJail, true);

  // 3. Chance "Go Back 3 Spaces" from space 7: walks 5 -> 6 -> 7 FIRST, then steps back 6 -> 5 -> 4
  let sBack = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 79);
  sBack.players.host.position = 4;
  sBack.chanceDeck = ['ch_back_3', ...sBack.chanceDeck.filter((id) => id !== 'ch_back_3')];
  sBack = rollDiceAndResolve(sBack, 'host', [1, 2]);
  assert.deepEqual(sBack.lastMoveAnim?.steps, [5, 6, 7]);
  assert.deepEqual(sBack.lastMoveAnim?.secondarySteps, [6, 5, 4]);
  assert.equal(sBack.players.host.position, 4);
  // Also paid $200 Income Tax on space 4
  assert.equal(sBack.players.host.cash, 1300);
});

test('Initial setup gives both players $1,500 on GO and enforces distinct tokens', () => {
  const s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'hat', 42);
  assert.equal(s.players.host.cash, MONOPOLY_STARTING_CASH);
  assert.equal(s.players.guest.cash, MONOPOLY_STARTING_CASH);
  assert.equal(s.players.host.position, 0);
  assert.equal(s.players.guest.position, 0);
  assert.notEqual(s.players.host.token, s.players.guest.token);
  assert.equal(s.phase, 'WAIT_ROLL');
  assert.equal(s.turn, 'host');
});

test('Passing GO pays +$200 and 3 consecutive doubles sends player straight to Jail without $200', () => {
  let s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 100);
  s.players.host.position = 37; // Park Place
  s = rollDiceAndResolve(s, 'host', [2, 3]); // +5 -> space 2 (Community Chest) or pass GO
  assert.equal(s.players.host.position, 2);
  // Passed GO -> got +200 (may also have drawn Community Chest, so check strictly with non-card space 1)
  let s2 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 100);
  s2.players.host.position = 38;
  s2 = rollDiceAndResolve(s2, 'host', [1, 2]); // lands on space 1 (Mediterranean)
  assert.equal(s2.players.host.position, 1);
  assert.equal(s2.players.host.cash, 1700);

  // 3 consecutive doubles -> Jail
  let s3 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 101);
  s3 = rollDiceAndResolve(s3, 'host', [3, 3]); // lands on 6 (Oriental), extraRollPending = true
  s3 = buyCurrentProperty(s3, 'host');
  assert.equal(s3.phase, 'WAIT_ROLL');
  assert.equal(s3.doublesCount, 1);

  s3 = rollDiceAndResolve(s3, 'host', [2, 2]); // lands on 10 (Just Visiting)
  assert.equal(s3.phase, 'WAIT_ROLL');
  assert.equal(s3.doublesCount, 2);

  s3.players.host.position = 38;
  const cashBefore = s3.players.host.cash;
  s3 = rollDiceAndResolve(s3, 'host', [4, 4]); // 3rd double -> Jail, NO +$200!
  assert.equal(s3.players.host.inJail, true);
  assert.equal(s3.players.host.position, 10);
  assert.equal(s3.players.host.cash, cashBefore);
  assert.equal(s3.phase, 'MANAGE_TURN');
});

test('Rent math covers base, 2x monopoly, houses, hotel, railroads, utilities, and mortgaged $0', () => {
  const s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 7);
  // Mediterranean Ave (index 1, brown, base rent $2)
  s.ownership['1'] = 'host';
  assert.equal(calculateRent(s, 1, 7), 2);

  // Complete Brown monopoly (1 & 3) -> 2x base rent ($4)
  s.ownership['3'] = 'host';
  assert.equal(calculateRent(s, 1, 7), 4);
  assert.equal(calculateRent(s, 3, 7), 8);

  // Houses & hotel
  s.houses['1'] = 1;
  assert.equal(calculateRent(s, 1, 7), 10);
  s.houses['1'] = 4;
  assert.equal(calculateRent(s, 1, 7), 160);
  s.houses['1'] = 5; // Hotel
  assert.equal(calculateRent(s, 1, 7), 250);

  // Mortgaged = $0
  delete s.houses['1'];
  s.mortgaged['1'] = true;
  assert.equal(calculateRent(s, 1, 7), 0);

  // Railroads: 25, 50, 100, 200
  s.ownership['5'] = 'guest';
  assert.equal(calculateRent(s, 5, 6), 25);
  s.ownership['15'] = 'guest';
  assert.equal(calculateRent(s, 5, 6), 50);
  s.ownership['25'] = 'guest';
  assert.equal(calculateRent(s, 5, 6), 100);
  s.ownership['35'] = 'guest';
  assert.equal(calculateRent(s, 5, 6), 200);
  // Chance 2x railroad multiplier
  assert.equal(calculateRent(s, 5, 6, { railroadMultiplier: 2 }), 400);

  // Utilities: 4x for 1, 10x for 2
  s.ownership['12'] = 'host';
  assert.equal(calculateRent(s, 12, 8), 32);
  s.ownership['28'] = 'host';
  assert.equal(calculateRent(s, 12, 8), 80);
});

test('Declining unowned property starts Auction; bidding and passing awards property cleanly', () => {
  let s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 11);
  s = rollDiceAndResolve(s, 'host', [1, 2]); // space 3 (Baltic Ave, $60)
  assert.equal(s.phase, 'BUY_OR_AUCTION');

  s = declinePropertyToAuction(s, 'host');
  assert.equal(s.phase, 'AUCTION');
  assert.equal(s.auction?.activeBidder, 'guest');

  s = placeAuctionBid(s, 'guest', 35);
  assert.equal(s.auction?.currentBid, 35);
  assert.equal(s.auction?.activeBidder, 'host');

  s = placeAuctionBid(s, 'host', 50);
  assert.equal(s.auction?.currentBid, 50);
  assert.equal(s.auction?.activeBidder, 'guest');

  s = passAuction(s, 'guest');
  assert.equal(s.phase, 'MANAGE_TURN');
  assert.equal(s.ownership['3'], 'host');
  assert.equal(s.players.host.cash, 1450);
});

test('Strict even-building, even-selling, 4 houses -> hotel, 50% sell refund, mortgage & +10% unmortgage', () => {
  let s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 12);
  s.phase = 'MANAGE_TURN';
  s.ownership['1'] = 'host';
  s.ownership['3'] = 'host';

  // Build evenly on Brown group ($50/house)
  assert.equal(canBuildHouse(s, 'host', 1), true);
  s = buildHouse(s, 'host', 1); // 1 has 1 house, 3 has 0
  assert.equal(s.houses['1'], 1);
  assert.equal(s.players.host.cash, 1450);

  // Cannot build 2nd house on 1 until 3 also has 1 house!
  assert.equal(canBuildHouse(s, 'host', 1), false);
  assert.equal(canBuildHouse(s, 'host', 3), true);
  s = buildHouse(s, 'host', 3); // both have 1
  assert.equal(canBuildHouse(s, 'host', 1), true);

  // Cannot mortgage while any house exists in the color group
  assert.equal(canMortgageProperty(s, 'host', 1), false);

  // Build up to Hotel (5) on tile 1
  s = buildHouse(s, 'host', 1); // 2, 1
  s = buildHouse(s, 'host', 3); // 2, 2
  s = buildHouse(s, 'host', 1); // 3, 2
  s = buildHouse(s, 'host', 3); // 3, 3
  s = buildHouse(s, 'host', 1); // 4, 3
  s = buildHouse(s, 'host', 3); // 4, 4
  s = buildHouse(s, 'host', 1); // 5 (Hotel), 4
  assert.equal(s.houses['1'], 5);

  // Even-selling: must sell from tile 1 (5) before tile 3 (4)
  assert.equal(canSellHouse(s, 'host', 3), false);
  assert.equal(canSellHouse(s, 'host', 1), true);
  const cashBeforeSell = s.players.host.cash;
  s = sellHouse(s, 'host', 1);
  assert.equal(s.houses['1'], 4);
  assert.equal(s.players.host.cash, cashBeforeSell + 25); // 50% refund of $50

  // Strip houses and test mortgage (+30) & unmortgage (-33 = +10%)
  s.houses = {};
  const beforeMort = s.players.host.cash;
  s = mortgageProperty(s, 'host', 1);
  assert.equal(s.mortgaged['1'], true);
  assert.equal(s.players.host.cash, beforeMort + 30);

  const unmortCost = getUnmortgageCost(MONOPOLY_SPACES[1]);
  assert.equal(unmortCost, 33);
  s = unmortgageProperty(s, 'host', 1);
  assert.equal(Boolean(s.mortgaged['1']), false);
  assert.equal(s.players.host.cash, beforeMort + 30 - 33);
});

test('All 3 Jail exit paths: pay $50, Get Out of Jail Free card, and Roll for Doubles / 3rd failed roll', () => {
  // Path 1: Pay $50
  let s1 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 21);
  s1.players.host.inJail = true;
  s1.players.host.position = 10;
  s1 = payJailFine(s1, 'host');
  assert.equal(s1.players.host.inJail, false);
  assert.equal(s1.players.host.cash, 1450);
  assert.equal(s1.phase, 'WAIT_ROLL');

  // Path 2: Use Get Out of Jail Free card
  let s2 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 22);
  s2.players.host.inJail = true;
  s2.players.host.position = 10;
  s2.players.host.getOutOfJailCards = 1;
  s2 = useJailFreeCard(s2, 'host');
  assert.equal(s2.players.host.inJail, false);
  assert.equal(s2.players.host.getOutOfJailCards, 0);

  // Path 3a: Roll doubles out of Jail (moves, no extra doubles roll)
  let s3 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 23);
  s3.players.host.inJail = true;
  s3.players.host.position = 10;
  s3 = rollDiceAndResolve(s3, 'host', [3, 3]); // moves to 16 (St. James Place)
  assert.equal(s3.players.host.inJail, false);
  assert.equal(s3.players.host.position, 16);
  assert.equal(s3.extraRollPending, false);

  // Path 3b: 3rd failed roll pays $50 automatically and moves
  let s4 = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 24);
  s4.players.host.inJail = true;
  s4.players.host.position = 10;
  s4.players.host.jailTurns = 2;
  s4 = rollDiceAndResolve(s4, 'host', [1, 3]); // moves to 14 (Virginia Ave), pays $50
  assert.equal(s4.players.host.inJail, false);
  assert.equal(s4.players.host.position, 14);
  assert.equal(s4.players.host.cash, 1450);
});

test('Player-to-player Trading: propose, counter, and accept transfers cash, properties, and jail cards', () => {
  let s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 30);
  s.phase = 'MANAGE_TURN';
  s.ownership['1'] = 'host';
  s.ownership['3'] = 'guest';
  s.players.host.getOutOfJailCards = 1;

  s = proposeTrade(s, 'host', {
    offerCash: 100,
    requestCash: 0,
    offerSpaces: [],
    requestSpaces: [3],
    offerJailCards: 1,
    requestJailCards: 0,
  });
  assert.equal(s.phase, 'TRADE_PENDING');
  assert.equal(s.trade?.to, 'guest');

  // Counter-offer by guest asking for $150 + tile 1? No, asking for $150 + jail card for tile 3
  s = respondToTrade(s, 'guest', 'counter', {
    offerCash: 0,
    requestCash: 150,
    offerSpaces: [3],
    requestSpaces: [],
    offerJailCards: 0,
    requestJailCards: 1,
  });
  assert.equal(s.trade?.from, 'guest');
  assert.equal(s.trade?.to, 'host');

  s = respondToTrade(s, 'host', 'accept');
  assert.equal(s.phase, 'MANAGE_TURN');
  assert.equal(s.ownership['3'], 'host');
  assert.equal(s.players.host.cash, 1350);
  assert.equal(s.players.guest.cash, 1650);
  assert.equal(s.players.host.getOutOfJailCards, 0);
  assert.equal(s.players.guest.getOutOfJailCards, 1);
});

test('Raise Funds -> mortgage to pay debt OR Declare Bankruptcy transfers assets & ends game', () => {
  let s = createInitialMonopolyState('Alex', 'Sam', 'hat', 'car', 40);
  s.ownership['39'] = 'guest'; // Boardwalk
  s.ownership['37'] = 'guest'; // Park Place (monopoly -> $100 rent unimproved)
  s.players.host.cash = 40;
  s.ownership['5'] = 'host'; // Reading RR (mortgage $100)
  s.players.host.position = 36;

  s = rollDiceAndResolve(s, 'host', [1, 2]); // lands on 39 Boardwalk, owes $100
  assert.equal(s.phase, 'RAISE_FUNDS');
  assert.equal(s.debt?.amount, 100);
  assert.equal(s.debt?.creditor, 'guest');

  // Path A: Mortgage Reading RR (+$100) -> pay debt
  let sPay = mortgageProperty(s, 'host', 5);
  assert.equal(sPay.players.host.cash, 140);
  sPay = resolveDebtIfPaid(sPay, 'host');
  assert.equal(sPay.phase, 'MANAGE_TURN');
  assert.equal(sPay.players.host.cash, 40);
  assert.equal(sPay.players.guest.cash, 1600);

  // Path B: Declare Bankruptcy -> guest wins & receives remaining cash + Reading RR
  const sBankrupt = declareBankruptcy(s, 'host');
  assert.equal(sBankrupt.phase, 'GAME_OVER');
  assert.equal(sBankrupt.winner, 'guest');
  assert.equal(sBankrupt.ownership['5'], 'guest');
  assert.equal(sBankrupt.players.guest.cash, 1540);
});

test('Smart AI completes full turn decisions and monotonic stateVersion guard rejects stale snapshots', () => {
  let s = createInitialMonopolyState('Alex', 'Camille AI', 'hat', 'car', 50);
  s.turn = 'guest';
  s.phase = 'WAIT_ROLL';

  const rollAction = decideNextAIAction(s, 'guest');
  assert.equal(rollAction?.type, 'ROLL_DICE');

  s = applyMonopolyAction(s, 'guest', { type: 'ROLL_DICE', forcedDice: [2, 3] }); // space 5 Reading RR
  assert.equal(s.phase, 'BUY_OR_AUCTION');

  const buyAction = decideNextAIAction(s, 'guest');
  assert.equal(buyAction?.type, 'BUY_PROPERTY');
  s = applyMonopolyAction(s, 'guest', buyAction!);
  assert.equal(s.ownership['5'], 'guest');

  const endAction = decideNextAIAction(s, 'guest');
  assert.equal(endAction?.type, 'END_TURN');
  const next = endTurn(s, 'guest');
  assert.equal(next.turn, 'host');

  // Monotonic stateVersion check
  assert.equal(shouldAcceptIncomingMonopolyState(next, s), false);
  assert.equal(shouldAcceptIncomingMonopolyState(s, next), true);
  const newMatch = createInitialMonopolyState('Alex', 'Camille AI', 'hat', 'car', 99);
  assert.equal(shouldAcceptIncomingMonopolyState(next, newMatch), true);

  // Ensure all 8 color groups exist
  assert.equal(Object.keys(COLOR_GROUP_META).length, 8);
});

test('4-Player Monopoly supports unique tokens, 4P auction rotation, targeted trade to p2/p3, and non-terminal bankruptcy', () => {
  let s = createInitialMonopolyStateForPlayers(
    [
      { id: 'host', name: 'Alex', token: 'hat' },
      { id: 'guest', name: 'Sam', token: 'hat' },
      { id: 'p2', name: 'Nora', token: 'dog' },
      { id: 'p3', name: 'Leo', token: 'ship' },
    ],
    777,
  );
  assert.deepEqual(s.playerOrder, ['host', 'guest', 'p2', 'p3']);
  assert.equal(new Set(Object.values(s.players).map((p) => p.token)).size, 4);

  // 4-player auction: host declines space 3 -> guest bids -> p2 passes -> p3 bids -> host passes -> guest passes -> p3 wins
  s = rollDiceAndResolve(s, 'host', [1, 2]);
  s = declinePropertyToAuction(s, 'host');
  assert.equal(s.phase, 'AUCTION');
  assert.equal(s.auction?.activeBidder, 'guest');

  s = placeAuctionBid(s, 'guest', 30);
  assert.equal(s.auction?.activeBidder, 'p2');
  s = passAuction(s, 'p2');
  assert.equal(s.auction?.activeBidder, 'p3');
  s = placeAuctionBid(s, 'p3', 45);
  assert.equal(s.auction?.activeBidder, 'host');
  s = passAuction(s, 'host');
  assert.equal(s.auction?.activeBidder, 'guest');
  s = passAuction(s, 'guest');

  assert.equal(s.phase, 'MANAGE_TURN');
  assert.equal(s.ownership['3'], 'p3');
  assert.equal(s.players.p3.cash, 1455);

  // Targeted 4-player trade: host proposes trade specifically to p3
  s = proposeTrade(s, 'host', {
    targetPlayerId: 'p3',
    offerCash: 120,
    requestCash: 0,
    offerSpaces: [],
    requestSpaces: [3],
    offerJailCards: 0,
    requestJailCards: 0,
  });
  assert.equal(s.phase, 'TRADE_PENDING');
  assert.equal(s.trade?.from, 'host');
  assert.equal(s.trade?.to, 'p3');
  s = respondToTrade(s, 'p3', 'accept');
  assert.equal(s.ownership['3'], 'host');
  assert.equal(s.players.p3.cash, 1575);

  // Non-terminal bankruptcy: p2 goes bankrupt -> match stays active with 3 remaining players and skips p2
  s = endTurn(s, 'host');
  assert.equal(s.turn, 'guest');
  s = rollDiceAndResolve(s, 'guest', [4, 6]); // space 10 Just Visiting -> MANAGE_TURN
  s = endTurn(s, 'guest');
  assert.equal(s.turn, 'p2');
  s.players.p2.cash = 10;
  s.debt = {
    debtor: 'p2',
    creditor: 'host',
    amount: 150,
    reason: 'Rent',
    nextPhaseAfterPaid: 'MANAGE_TURN',
  };
  s.phase = 'RAISE_FUNDS';
  s = declareBankruptcy(s, 'p2');

  assert.equal(s.players.p2.bankrupt, true);
  assert.equal(s.phase, 'WAIT_ROLL');
  assert.equal(s.winner, null);
  assert.equal(s.turn, 'p3');
});

