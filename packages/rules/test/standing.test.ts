// Отношения держав между собой: правила Ы1–Ы5 свода «Договоры», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { patch, deal, duo, stocked } from './helpers.ts';
import { pairKey, standingOf } from '../src/modules/diplomacy/api.ts';
import type { Game } from '../src/index.ts';
import { dip, foe, lands, said, step, ties, to, warring } from './lands.ts';
import { hit, post } from './front.ts';

const [P, S] = ['portugal', 'spain'];
const KEY = pairKey(P!, S!);
const EMBASSIES = { portugal: { alba: 'embassy', bern: 'embassy' } } as const;
/** Отношения Португалии и Испании равны `n`. */
const level = (game: Game, n: number): Game => patch(game, 'diplomacy', { ...dip(game), standing: { ...dip(game).standing, [KEY]: n } });
const now = (game: Game): number => standingOf(dip(game), P!, S!);
/** Две державы торгуют углём и лесом: две сделки за ход. */
const trading = (n: number): Game => level(stocked(duo(), { [S!]: { coal: 6, lumber: 6 } }), n);
const TRADE = [deal(P!, { coal: 2, lumber: 2 }), deal(S!, {}, { coal: 2, lumber: 2 })];

test('Ы1: у пары держав одно число, общее для обеих, в начале 0; пределы −100 и 100', () => {
  const game = lands();
  assert.deepEqual(dip(game).standing, { [KEY]: 0 });
  assert.equal(standingOf(dip(game), S!, P!), standingOf(dip(game), P!, S!));
  assert.equal(now(step(trading(100), TRADE).game), 100);
  assert.equal(now(step(level(lands(), -100), [foe(S!)]).game), -100);
});

test('Ы2: каждая сделка между державами за ход даёт +1', () => {
  const one = step(trading(0), [deal(P!, { coal: 2 }), deal(S!, {}, { coal: 2 })]);
  assert.equal(now(one.game), 1);
  const two = step(trading(5), TRADE);
  assert.equal(now(two.game), 7);
  assert.deepEqual(said(two.events, 'diplomacy/standing'), [{ a: P, b: S, from: 5, to: 7 }]);
  assert.deepEqual(said(step(trading(5)).events, 'diplomacy/standing'), []);
});

test('Ы3: отношения ниже нуля растут на 1 за ход, до нуля; выше нуля сами не меняются', () => {
  let game = level(lands(), -2);
  const seen: number[] = [];
  for (let i = 0; i < 4; i++) seen.push(now((game = step(game).game)));
  assert.deepEqual(seen, [-1, 0, 0, 0]);
  assert.equal(now(step(level(lands(), 30)).game), 30);
});

test('Ы4: за каждую присоединённую или захваченную область отношения со всеми державами падают на 5', () => {
  // Берн — две области: −10. Потом десять ходов роста, и снова 0 (пример раздела 2).
  const start = ties(lands(), { missions: EMBASSIES, relations: { portugal: { alba: 0, bern: 100 } } });
  let { game, events } = step(start, [to('bern', 'join')]);
  assert.equal(now(game), -10);
  assert.deepEqual(said(events, 'diplomacy/standing'), [{ a: P, b: S, from: 0, to: -10 }]);
  for (let i = 0; i < 10; i++) game = step(game).game;
  assert.equal(now(game), 0);
  // Захват одной области (Э10).
  const taken = step(warring(post(lands(), [['portugal', 'knights', 1]]), ['portugal', 'bern']), [hit(5, 'portugal-knights-1')]);
  assert.equal(now(taken.game), -5);
});

test('Ы5: война между державами — ещё −20 этой паре, один раз, при объявлении', () => {
  const first = step(lands(), [foe(S!)]);
  assert.equal(now(first.game), -20);
  assert.equal(now(step(first.game).game), -19);
  assert.equal(now(step(lands(), [foe('alba')]).game), 0);
  assert.equal(now(step(level(lands(), 10), [foe(S!)]).game), -10);
});
