// Завод и общие свитки «Хозяйства»: слова о товаре верны ценам движка, полотно и таблички считают черновик.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORT_WORK, PORT_WORK, RECIPES, REGIMENTS, SHIPS, UNIT_COST, WORKERS } from '@imp/rules/content';
import { seenOf } from '../src/draft.ts';
import { shelfOf } from '../src/economyNeeds.ts';
import { withCount, type Line } from '../src/economyOrders.ts';
import type { Scene } from '../src/economyParts.ts';
import { freeLabor, hiredOf, outputOf } from '../src/economyTags.ts';
import { begin } from '../src/party.ts';
import { USE } from '../src/plantUse.ts';
import { clothRow } from '../src/stockShelf.ts';
import { findWorld } from './world.ts';

const start = (): Scene => {
  const found = findWorld(1);
  const party = begin(found, found.made.options.powers[0]!);
  return { seen: seenOf(party), me: party.me, draft: [], set() {}, preview() {} };
};
const give = (scene: Scene, ...lines: [Line, number][]): Scene => lines.reduce((s, [line, n]) => ({ ...s, draft: withCount(s.seen, s.draft, s.me, line, n) }), scene);

test('Завод: «для чего» есть у каждого изделия и верно ценам движка', () => {
  for (const { output } of Object.values(RECIPES)) assert.ok(USE[output], output);
  const takes = (cost: object, good: string): boolean => good in cost;
  const [ships, regiments] = [Object.values(SHIPS), Object.values(REGIMENTS)];
  assert.ok(ships.every((s) => takes(s.cost, 'lumber')) && takes(PORT_WORK.cost, 'lumber'), 'доски: корабли и стройка');
  assert.ok(takes(WORKERS.apprentice.cost, 'paper') && takes(UNIT_COST, 'paper'), 'бумага: учёба и отряды');
  assert.ok(takes(PORT_WORK.cost, 'castIron') && regiments.some((r) => takes(r.cost, 'castIron')), 'чугун: стройка и оружие');
  assert.ok(takes(WORKERS.peasant.cost, 'cloth') && regiments.filter((r) => !r.arm.endsWith('Artillery')).every((r) => takes(r.cost, 'cloth')), 'ткань: солдаты и крестьяне');
  assert.ok(takes(REGIMENTS.culverin.cost, 'bronze') && takes(FORT_WORK[1]!.cost, 'bronze'), 'бронза: пушки и форты');
  assert.ok(takes(REGIMENTS.guards.cost, 'steel') && !takes(REGIMENTS.levies.cost, 'steel'), 'сталь: лучшие полки');
  assert.deepEqual([WORKERS.apprentice.luxury, WORKERS.journeyman.luxury, WORKERS.master.luxury], ['sugar', 'cigars', 'hats']);
});

test('Полотно: на заводе всё сырьё и все изделия рецептов, в найме изделия, лошади и деньги; уголь парохода встаёт вместо лошадей', () => {
  const { seen, me } = start();
  const row = (...rest: [name: 'raw' | 'made', price?: Record<string, number>]): string[] => clothRow(seen, [], me, ...rest).map((w) => w.good);
  const goods = Object.values(RECIPES).flatMap((r) => [...Object.keys(r.input), r.output]);
  assert.deepEqual(row('raw').sort(), [...new Set(goods)].sort());
  assert.deepEqual(row('made'), ['cloth', 'lumber', 'castIron', 'bronze', 'steel', 'horses', 'paper', 'money']);
  const steam = row('made', SHIPS.steamship.cost);
  assert.ok(steam.includes('coal') && !steam.includes('horses') && steam.length === 8);
});

test('Полотно и таблички: остаток и «из …» после приказов, нанятые по разделам, свободный труд, что выйдет', () => {
  const bare = start();
  const scene = give(bare, [{ order: 'build', of: 'carrack' }, 1], [{ order: 'enlist', of: 'levies' }, 1], [{ order: 'recruit', of: '' }, 2], [{ order: 'hire', of: 'builder' }, 2]);
  const { seen, draft, me } = scene;
  const lumber = clothRow(seen, draft, me, 'made').find((w) => w.good === 'lumber')!;
  assert.deepEqual([lumber.was, lumber.n], [shelfOf(seen, me).lumber, shelfOf(seen, me).lumber - SHIPS.carrack.cost.lumber!]);
  assert.deepEqual(hiredOf(draft, me).map(({ section, of, n }) => [section, of, n]), [['Армия', 'levies', 1], ['Флот', 'carrack', 1], ['Рабочие', 'peasant', 2], ['Отряды', 'builder', 2]]);
  // Двое крестьян ушли в полк и на корабль — труда меньше на два.
  assert.equal(freeLabor(bare, []).have - freeLabor(scene, draft).have, 2);
  const plan = give(bare, [{ order: 'produce', of: 'clothWool' }, 1], [{ order: 'produce', of: 'clothCotton' }, 2], [{ order: 'produce', of: 'lumber' }, 1]);
  assert.deepEqual(outputOf(plan, plan.draft), [{ good: 'lumber', n: 1 }, { good: 'cloth', n: 3 }]);
});
