import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { seenOf } from '../src/draft.ts';
import { begin, findWorld } from '../src/party.ts';
import { pricesOf } from '../src/shortage.ts';
import { turnsWord } from '../src/unitCosts.ts';
import { jobsOf, portNote, roadNote, searchOf } from '../src/unitJobs.ts';

const party = begin(findWorld(1), 'england');
const seen = seenOf(party);
const units = (seen.state.modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === 'england');
const kind = (k: string): Unit => units.find((u) => u.kind === k)!;
const jobs = (u: Unit, game = seen) => jobsOf(game, [], 'england', pricesOf(game, u));

test('Г20: дорога — 1 ход, по холмам и болоту 2, в горы 3', () => {
  assert.equal(jobs(kind('engineer'))[0]!.turns, 1);
  assert.equal(roadNote(), 'холмы, болото — 2 · горы — 3');
});

test('Г21: порт — 2 хода, на берегу, не на холмах и в горах', () => {
  const port = jobs(kind('engineer'))[1]!;
  assert.equal(port.turns, 2);
  assert.equal(portNote(), 'на берегу, не: холмы, горы');
});

test('Г26, Г27: форт I не хватает бронзы, форты II–III закрыты наукой — с её именем', () => {
  const [, , one, two, three] = jobs(kind('engineer'));
  assert.deepEqual([one!.state, two!.state, three!.state], ['short', 'off', 'off']);
  assert.deepEqual(one!.needs.map((n) => [n.good, n.need, n.have]), [['lumber', 3, 10], ['bronze', 3, 0]]);
  assert.deepEqual(one!.gaps.map((g) => [g.good, g.lack]), [['bronze', 3]]);
  assert.equal(two!.tech, 'Горное дело');
  assert.equal(three!.tech, 'Современные форты');
});

test('Г11, Г13, Ж8: строитель — уровни I–IV со сроками 2, 2, 3, 4; IV не хватает; город закрыт наукой', () => {
  const list = jobs(kind('builder'));
  assert.deepEqual(list.map((j) => [j.turns, j.state]), [[2, 'ok'], [2, 'ok'], [3, 'ok'], [4, 'short'], [3, 'off']]);
  assert.deepEqual(list[3]!.gaps.map((g) => [g.good, g.lack]), [['lumber', 6], ['castIron', 6]]);
  assert.equal(list[4]!.tech, 'Государственный аппарат');
});

test('Р1: склад после приказов хода — нехватки нет, когда товара хватает', () => {
  const stock = seen.state.modules[STOCK] as StockState;
  const rich = { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [STOCK]: { ...stock, england: { ...stock.england!, lumber: 16, castIron: 16 } } } } } as typeof seen;
  assert.equal(jobs(kind('builder'), rich)[3]!.state, 'ok');
});

test('К5, К6: исследователь ищет руду в холмах и горах (железо, уголь, медь) и в болоте (олово), в одной клетке из двух', () => {
  assert.deepEqual(searchOf(seen, kind('explorer')).map((s) => [s.where, s.ores.join(), s.oneIn]), [['голые холмы, горы', 'iron,coal,copper', 2], ['болото', 'tin', 2]]);
});

test('срок словами: 1 ход, 2 хода, 5 ходов', () => {
  assert.deepEqual([1, 2, 4, 5, 11, 21].map(turnsWord), ['1 ход', '2 хода', '4 хода', '5 ходов', '11 ходов', '21 ход']);
});
