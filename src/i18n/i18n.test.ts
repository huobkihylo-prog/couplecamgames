import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultAiName,
  getDefaultPlayerName,
  getLocalizedColorName,
  getLocalizedMonopolyGroupName,
  getLocalizedTokenName,
  TRANSLATIONS,
} from './i18n';
import { getLocalizedCardCopy, getLocalizedSpaceName } from './monopolyI18n';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS, MONOPOLY_SPACES } from '../game/monopolyData';
import type { Language } from '../types/duoplay';

const LANGS: readonly Language[] = ['fr', 'en', 'ar'];

test('TRANSLATIONS has identical non-empty keys across FR, EN, AR with strict pure single-language copy and correct dir', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.ok(enKeys.length > 150);

  for (const lang of LANGS) {
    const dict = TRANSLATIONS[lang];
    assert.deepEqual(Object.keys(dict).sort(), enKeys, `Key mismatch for ${lang}`);
    assert.equal(dict.brandName, 'TitritGames');
    assert.equal(dict.dir, lang === 'ar' ? 'rtl' : 'ltr');

    for (const key of enKeys) {
      const value = dict[key as keyof typeof dict];
      assert.equal(typeof value, 'string', `${lang}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `${lang}.${key} must be non-empty`);
      // Enforce zero legacy brand strings
      assert.equal(/couple\s*cam/i.test(value), false, `${lang}.${key} contains legacy brand`);
      // Enforce zero bilingual mixed-language headings (e.g. "BIENVENUE / WELCOME")
      assert.equal(value.includes(' / '), false, `${lang}.${key} contains mixed bilingual slash: ${value}`);
    }
  }
});

test('Localized default seat names produce Joueur 1..4 (FR), Player 1..4 (EN), لاعب 1..4 (AR)', () => {
  assert.equal(getDefaultPlayerName(0, 'fr'), 'Joueur 1');
  assert.equal(getDefaultPlayerName(1, 'fr'), 'Joueur 2');
  assert.equal(getDefaultPlayerName(2, 'fr'), 'Joueur 3');
  assert.equal(getDefaultPlayerName(3, 'fr'), 'Joueur 4');

  assert.equal(getDefaultPlayerName(0, 'en'), 'Player 1');
  assert.equal(getDefaultPlayerName(3, 'en'), 'Player 4');

  assert.equal(getDefaultPlayerName(0, 'ar'), 'لاعب 1');
  assert.equal(getDefaultPlayerName(2, 'ar'), 'لاعب 3');
  assert.equal(getDefaultPlayerName(3, 'ar'), 'لاعب 4');

  // Clamping out-of-range seats safely
  assert.equal(getDefaultPlayerName(-2, 'en'), 'Player 1');
  assert.equal(getDefaultPlayerName(9, 'en'), 'Player 4');

  // AI names are distinct across 3 slots per language
  for (const lang of LANGS) {
    const names = [0, 1, 2].map((i) => getDefaultAiName(i, lang));
    assert.equal(new Set(names).size, 3);
  }
});

test('Monopoly 40 spaces, 32 Chance/Community Chest cards, tokens, and colors localize cleanly in FR, EN, AR', () => {
  for (const lang of LANGS) {
    for (let i = 0; i < MONOPOLY_SPACES.length; i += 1) {
      const loc = getLocalizedSpaceName(i, lang);
      assert.ok(loc.name.trim().length > 0);
      assert.ok(loc.shortName.trim().length > 0);
    }

    for (const card of [...CHANCE_CARDS, ...COMMUNITY_CHEST_CARDS]) {
      const copy = getLocalizedCardCopy(card.id, card.title, card.description, lang);
      assert.ok(copy.title.trim().length > 0);
      assert.ok(copy.description.trim().length > 0);
    }

    assert.ok(getLocalizedTokenName('hat', lang).length > 0);
    assert.ok(getLocalizedTokenName('ship', lang).length > 0);
    assert.ok(getLocalizedColorName('red', lang).length > 0);
    assert.ok(getLocalizedColorName('blue', lang).length > 0);
    assert.ok(getLocalizedMonopolyGroupName('dark_blue', lang).length > 0);
  }

  // Spot-check distinct localization across languages
  assert.equal(getLocalizedSpaceName(0, 'fr').name, 'Départ');
  assert.equal(getLocalizedSpaceName(0, 'en').name, 'GO');
  assert.equal(getLocalizedSpaceName(0, 'ar').name, 'البداية');
});
