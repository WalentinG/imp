// Свобода стратегии: свод «Честная карта», Ь49.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fair, worldOf, type FairWorld } from '../tournament/fair/game.ts';
import { STYLE_NAMES, isFree, styleWins } from '../tournament/fair/styles.ts';

test('Ь49: на каждом мире каждая земля видит все шесть характеров, раздача — «вперемешку» по номеру мира', () => {
  const [one, two] = [1, 2].map((n) => fair('mixed', worldOf('mixed', n)!, () => [], 1));
  for (const { games } of [one!, two!])
    for (let place = 0; place < 6; place++) assert.deepEqual(games.map((g) => g.characters![place]!).sort(), [...STYLE_NAMES].sort());
  assert.notDeepEqual(one!.games.map((g) => g.characters), two!.games.map((g) => g.characters));
});

test('Ь49: земля свободна, когда хотя бы три характера берут не меньше 10% её побед каждый', () => {
  /** Победы первой земли по характерам. */
  const wins = (...counts: number[]): FairWorld[] => counts.map((n, i) => ({
    sample: 'mixed', world: i, spread: 0, prices: [6, 5, 4, 3, 2, 1],
    games: Array.from({ length: n }, () => ({ place: 0, turns: 100, held: [], characters: [STYLE_NAMES[i]!, ...STYLE_NAMES.filter((_, j) => j !== i)] })),
  }));
  assert.deepEqual(styleWins(wins(8, 1, 1), 0), [8, 1, 1, 0, 0, 0]);
  assert.ok(isFree(wins(8, 1, 1), 0));
  assert.ok(!isFree(wins(9, 1), 0));
  assert.ok(!isFree(wins(18, 1, 1, 1), 0));
  // Без побед судить не по чему.
  assert.ok(!isFree(wins(8, 1, 1), 1));
});
