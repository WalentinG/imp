// Военный совет и выбор жертвы: свод «Соперники», Ъ86, Ъ89–Ъ96. Карта border: у держав по три области, столицы 3, 6, 9, 12, 15, 18; соседи — 2 и 6, 5 и 9, 8 и 12.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { pairKey } from '@imp/rules/modules/diplomacy';
import { PLAIN, bot, type Character } from '../src/index.ts';
import { council, rally } from '../src/bot/council.ts';
import { armyOf } from '../src/bot/force.ts';
import { landTarget } from '../src/bot/land.ts';
import { risingOf } from '../src/bot/leader.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy } from './state.ts';

const [WEST, US, FOE, FAR] = ['england', 'france', 'holland', 'portugal'] as const;
const at = (game: Game, turn: number): Game => ({ ...game, state: { ...game.state, turn } });
const border = at(MAPS.border(1), 30);
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...(game.state.modules.politics as { owners: object }).owners, ...land } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });
const wars = (game: Game, power: string, character: Partial<Character> = {}): unknown[] => bot(game, power, { ...PLAIN, ...character }).filter((o) => o.order === 'war').map((o) => o.to);
const decide = (game: Game, power: string, foe: string) => council(game, power, [foe], [foe], armyOf(game, power), () => false, 1000);
const targets = (orders: readonly Order[]): unknown[] => orders.map((o) => o.to);

test('Ъ86: до 25-го хода столицу державы не берут, потом берут', () => {
  const game = fighting(withArmy(border, troops(US, 5, 12, 'musketeers'), troops(FOE, 7, 1)), [US, FOE]);
  const hits = (turn: number): unknown[] => targets(bot(at(game, turn), US, PLAIN).filter((o) => o.order === 'attack'));
  assert.ok(!hits(24).includes(9) && hits(25).includes(9));
});

test('Ъ89: растущий — у кого областей больше всех; повадка бьёт его раньше слабейшего', () => {
  const game = withArmy(owned(border, { 7: FOE, 10: FOE, 11: FOE, 13: FOE, 14: FOE }), troops(US, 6, 12, 'musketeers'), troops(WEST, 3, 1), troops(FOE, 7, 5));
  assert.deepEqual([risingOf(border), risingOf(game)], [null, FOE]);
  assert.deepEqual([wars(game, US, { press: true })], [[FOE]]);
});

test('Ъ90: тиски — на того, с кем воюет союзник, идут и без порога армии', () => {
  const allied = patch(fighting(withArmy(border, troops(US, 6, 6, 'musketeers'), troops(WEST, 3, 9), troops(FOE, 7, 5), troops(FAR, 12, 6)), [FAR, FOE]), 'diplomacy', { wars: [[FOE, FAR]], alliances: [pairKey(US, FAR)] });
  assert.deepEqual([wars(allied, US, { army: 20 }), wars(allied, US, { army: 20, pincer: true })], [[], [FOE]]);
});

test('Ъ91: набег — из равных областей берут застроенную', () => {
  const game = owned(border, { 9: FAR });
  const levels = (p: number): Record<number, number> => Object.fromEntries(game.board.provinces.get(p)!.cells.slice(0, 4).map((c) => [c, 2]));
  const rich = (p: number): Game => withArmy(owned(patch(border, 'civilians', { levels: levels(p) }), { 5: FOE, 4: FOE }), troops(US, 6, 12, 'musketeers'));
  for (const p of [4, 5]) assert.equal(landTarget(rich(p), US, [FOE], armyOf(rich(p), US), undefined, true)?.to, p);
});

test('Ъ92: союзника бьют, только когда он открыл столицу и у бота есть эта повадка', () => {
  const game = (guard: number): Game => patch(withArmy(border, troops(US, 5, 8, 'musketeers'), troops(WEST, 3, 14, 'musketeers'), troops(FOE, 9, guard, 'musketeers'), troops(FAR, 12, 14)), 'diplomacy', { alliances: [pairKey(US, FOE)] });
  assert.deepEqual([wars(game(0), US), wars(game(0), US, { betray: true }), wars(game(7), US, { betray: true })], [[], [FOE], []]);
});

test('Ъ94: слабую область бьют, даже когда всё войско врага больше', () => {
  // У врага четырнадцать полков далеко от границы, у нас шесть.
  const game = fighting(withArmy(owned(border, { 4: FOE }), troops(US, 6, 6, 'musketeers'), troops(FOE, 7, 14)), [US, FOE]);
  assert.ok(targets(decide(game, US, FOE).attacks).includes(4));
});

test('Ъ95: гарнизон — где враг рядом; туда, куда он не достаёт, полки не идут', () => {
  const game = fighting(withArmy(border, troops(US, 6, 12, 'musketeers'), troops(FOE, 9, 5)), [US, FOE]);
  const { posts } = decide(game, US, FOE);
  assert.ok(!posts.has(4) && !posts.has(6));
});

test('Ъ96: полки без дела собирают в одну область у фронта', () => {
  const game = fighting(withArmy(border, troops(US, 4, 3), troops(US, 6, 3), troops(FOE, 9, 14, 'musketeers')), [US, FOE]);
  const orders = rally(game, US, [FOE], armyOf(game, US), () => false);
  assert.deepEqual([...new Set(targets(orders))], [5]);
  assert.equal(orders.flatMap((o) => o.regiments as string[]).length, 6);
});
