import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANCE_CARDS,
  COLOR_GROUP_META,
  COMMUNITY_CHEST_CARDS,
} from '../../game/monopolyData';
import type { MonopolyColorGroup } from '../../game/monopolyTypes';
import {
  computeMonopolyDieRotation3D,
  doesRotationMatchFace,
  formatMonopolyCash,
  getDeedHeaderTextColor,
  getLocalizedCardCopy,
  resolveCardArtKind,
  type MonopolyCardArtKind,
  type MonopolyDieRotation3D,
} from './monopolyArtMeta';

const VALID_KINDS = new Set<MonopolyCardArtKind>([
  'go_arrow',
  'railroad',
  'utility',
  'money_bag',
  'fine_pay',
  'repairs',
  'jail_bars',
  'jail_free_key',
  'detour_back',
  'birthday_gift',
  'move_advance',
]);

test('all 32 Chance and Community Chest cards map to an exact bespoke SVG illustration kind and French luxury copy', () => {
  const all = [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS];
  assert.equal(all.length, 32);

  for (const card of all) {
    const kind = resolveCardArtKind({
      deck: card.deck,
      title: card.title,
      description: card.description,
    });
    assert.ok(VALID_KINDS.has(kind), `Card ${card.id} resolved to unexpected kind: ${kind}`);

    const copy = getLocalizedCardCopy(card);
    assert.ok(copy.title.length >= 6, `Card ${card.id} missing French title`);
    assert.ok(copy.description.length >= 12, `Card ${card.id} missing French description`);
    assert.notEqual(copy.title, card.title, `Card ${card.id} should be localized in French`);
  }

  // Spot-check key iconic cards
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_go')!), 'go_arrow');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_reading')!), 'railroad');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_nearest_rr_1')!), 'railroad');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_nearest_util')!), 'utility');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_repairs')!), 'repairs');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_jail')!), 'jail_bars');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_gojf')!), 'jail_free_key');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_back_3')!), 'detour_back');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_speeding')!), 'fine_pay');
  assert.equal(resolveCardArtKind(CHANCE_CARDS.find((c) => c.id === 'ch_dividend')!), 'money_bag');
  assert.equal(
    resolveCardArtKind(COMMUNITY_CHEST_CARDS.find((c) => c.id === 'cc_birthday')!),
    'birthday_gift',
  );
  assert.equal(
    resolveCardArtKind(COMMUNITY_CHEST_CARDS.find((c) => c.id === 'cc_gojf')!),
    'jail_free_key',
  );
  assert.equal(
    resolveCardArtKind(COMMUNITY_CHEST_CARDS.find((c) => c.id === 'cc_bank_error')!),
    'money_bag',
  );
});

test('computeMonopolyDieRotation3D executes full multi-axis X/Y/Z 3D spins and settles squarely on every face 1..6', () => {
  for (const variant of ['a', 'b'] as const) {
    let rot: MonopolyDieRotation3D = { x: 0, y: 0, z: 0 };
    for (let seq = 1; seq <= 12; seq++) {
      const targetFace = ((seq - 1) % 6) + 1;
      const next = computeMonopolyDieRotation3D(rot, targetFace, variant, seq);

      // Must spin at least 2 full rotations on X and Y, and 1 full rotation on Z
      assert.ok(Math.abs(next.x - rot.x) >= 720, `X spin too small: ${next.x - rot.x}`);
      assert.ok(Math.abs(next.y - rot.y) >= 720, `Y spin too small: ${next.y - rot.y}`);
      assert.ok(Math.abs(next.z - rot.z) >= 360, `Z spin too small: ${next.z - rot.z}`);
      assert.equal(
        doesRotationMatchFace(next, targetFace),
        true,
        `Variant ${variant} seq ${seq} did not settle squarely on face ${targetFace}`,
      );

      rot = next;
    }
  }
});

test('all 8 Monopoly color groups return readable foreground header text colors', () => {
  const groups = Object.keys(COLOR_GROUP_META) as MonopolyColorGroup[];
  assert.equal(groups.length, 8);
  assert.equal(getDeedHeaderTextColor('yellow'), '#1F242D');
  assert.equal(getDeedHeaderTextColor('light_blue'), '#1F242D');
  assert.equal(getDeedHeaderTextColor('dark_blue'), '#FFFFFF');
  assert.equal(getDeedHeaderTextColor('brown'), '#FFFFFF');
  assert.equal(getDeedHeaderTextColor('red'), '#FFFFFF');
});

test('formatMonopolyCash formats starting balance and deltas cleanly', () => {
  assert.equal(formatMonopolyCash(1500), '$1,500');
  assert.equal(formatMonopolyCash(200), '$200');
  assert.equal(formatMonopolyCash(0), '$0');
  assert.equal(formatMonopolyCash(-150), '-$150');
  assert.equal(formatMonopolyCash(12450), '$12,450');
});
