// Мерка «сопротивление» (tournament/resist.ts): чистые функции счёта, без партий.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { flips, idleWar, leadOf, mean, median, onLand, stalled, struck } from '../tournament/resist/count.ts';
import { resistReport } from '../tournament/resist/report.ts';
import type { Line, Mark } from '../tournament/resist/game.ts';

const POWERS = ['england', 'france', 'spain'];
/** Область 1 — Франции, 2 — малой страны, 3 — ничья. */
const OWNERS = { 1: 'france', 2: 'denmark', 3: null };
const land = (attacker: string, province: number, defender: string | null = null): GameEvent => ({ type: 'army/battle', data: { attacker, defender, province } });
const landing = (power: string, province: number): GameEvent => ({ type: 'navy/landing', data: { power, province } });
const sea = (seeker: string, found: string): GameEvent => ({ type: 'navy/battle', data: { seeker, found } });

test('сопротивление: атака державы — её бой на суше, её высадка и бой на море, который начала она', () => {
  const events = [land('england', 1, 'france'), land('france', 2, 'denmark'), landing('england', 2), sea('england', 'spain'), sea('spain', 'england'), { type: 'navy/raided', data: { hunter: 'england', power: 'france' } }];
  assert.deepEqual(struck(events, 'england', OWNERS), ['france', 'denmark', 'spain']);
  assert.deepEqual(struck(events, 'france', OWNERS), ['denmark']);
  assert.deepEqual(struck([land('england', 1)], 'england', OWNERS), ['france'], 'защитника нет — бьют хозяина области');
});

test('сопротивление: ход войны без атаки считается отдельно для держав и для малых стран', () => {
  const wars = [['england', 'france'], ['denmark', 'england'], ['france', 'spain']] as const;
  assert.deepEqual(idleWar(wars, [], 'england', POWERS, OWNERS), { any: true, powers: true, minors: true });
  assert.deepEqual(idleWar(wars, [land('england', 2, 'denmark')], 'england', POWERS, OWNERS), { any: false, powers: true, minors: false });
  assert.deepEqual(idleWar(wars, [landing('england', 1)], 'england', POWERS, OWNERS), { any: false, powers: false, minors: true });
  assert.deepEqual(idleWar(wars, [land('france', 2, 'denmark')], 'spain', POWERS, OWNERS), { any: true, powers: true }, 'чужая атака не в счёт, войны с малыми нет');
  assert.deepEqual(idleWar([['france', 'spain']], [land('england', 1, 'france')], 'england', POWERS, OWNERS), {}, 'мир — хода войны нет');
});

test('сопротивление: застой лидера — ходы сверх тридцати без прироста', () => {
  assert.equal(stalled(Array.from({ length: 31 }, () => 5)), 0);
  assert.equal(stalled(Array.from({ length: 40 }, () => 5)), 9);
  assert.equal(stalled([...Array.from({ length: 35 }, () => 5), 6, ...Array.from({ length: 32 }, () => 6)]), 4 + 2);
  assert.equal(stalled([5, 4, 4, 4, 5, 5, 5, 5], 2), 1 + 1, 'потеря — не прирост, возврат — прирост');
});

test('сопротивление: область ходит по рукам с третьего захвата', () => {
  assert.equal(flips([1, 2, 1, 3, 1, 2, 3, 3, 3]), 2);
  assert.equal(flips([]), 0);
});

test('сопротивление: лидер, второй и кто воюет с первым', () => {
  const held = [['england', 7], ['france', 12], ['spain', 12]] as const;
  assert.deepEqual(leadOf(held, [['england', 'france'], ['france', 'denmark'], ['spain', 'france'], ['spain', 'england']]), { first: 12, second: 12, foes: 2 });
  assert.deepEqual(leadOf([], []), { first: 0, second: 0, foes: 0 });
});

test('сопротивление: дорога своя, когда оба её конца на земле державы', () => {
  const owner = (cell: number): string => (cell < 10 ? 'england' : 'france');
  assert.equal(onLand([[1, 2], [2, 3], [9, 10], [10, 11]], owner, 'england'), 2);
  assert.equal(onLand([[1, 2], [2, 3], [9, 10], [10, 11]], owner, 'france'), 1);
});

test('сопротивление: среднее и медиана', () => {
  assert.equal(mean([1, 2, 6]), 3);
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([4, 1, 3, 2]), 2);
  assert.ok(Number.isNaN(mean([])) && Number.isNaN(median([])));
});

test('сопротивление: таблица — средние по державам и партиям, пустой ход — прочерк', () => {
  const mark = (workers: number): Mark => ({ regiments: 4, workers, known: 3, merchants: 2, warships: 0, held: 5, money: 1000, food: 12, eaters: 10, starved: 0, roads: 6, rails: 0 });
  const idle = { turns: 10, idle: 6 };
  const line = (world: number, winner: string | null, turns: number): Line => ({ world, winner, turns, need: 26, marks: { 30: [mark(6), mark(7)] }, war: { any: idle, powers: idle, minors: { turns: 0, idle: 0 } }, stall: 3, flips: 1, four: 90, three: winner ? 100 : null, minors: { 100: 8, end: 6 }, lead: { 60: { first: 9, second: 7, foes: 1 } } });
  const text = resistReport([line(1, 'england', 120), line(2, null, 250)]);
  assert.match(text, /\| 30 \| 2; 4 \| 4 \| 6,5 \| 3 \| 2 \| 0 \| 5 \| 1000 \| 12 \| 10 \| 0 \| 6 \| 0 \|/);
  assert.match(text, /\| 200 \| 0; 0 \| — \|/);
  assert.match(text, /Ходов войны без единой атаки \| 60% \(12 из 20\)/);
  assert.match(text, /малыми странами без атаки на малую \| — /);
  assert.match(text, /Партий с победой \| 1 из 2 \|/);
  assert.match(text, /Ход победы, медиана \| 120 \|/);
  assert.match(text, /Держав ≤3 с хода, медиана \| 100 \(в 1 из 2 партий\)/);
  assert.match(text, /до победы, медиана \| 20 \|/);
  assert.match(text, /Ход 60: у первого областей \/ нужно для победы \| 9 \/ 26 \|/);
  assert.match(text, /Малых стран живо на ходу 150 \| — \|/);
});
