import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '@imp/rules';
import { FOODS, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { INDUSTRY, type IndustryState } from '@imp/rules/modules/industry';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { seenOf } from '../src/draft.ts';
import { industry } from '../src/economyOrders.ts';
import { foodBudget, foodPast, mouthsOf } from '../src/foodBudget.ts';
import { foodLands, luxuryOf } from '../src/foodLands.ts';
import { begin } from '../src/party.ts';
import { findWorld } from './world.ts';

const start = () => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};

test('Е1, Щ6, Ш7: едят рабочие, корабли и полки — по одной еде; прогноз совпадает со складом после хода', () => {
  const party = start();
  const seen = seenOf(party);
  const budget = foodBudget(seen, [], party.me);
  const mouths = mouthsOf(seen, party.me);
  assert.ok(mouths.workers > 0);
  assert.equal(budget.eaten, mouths.workers + mouths.ships + mouths.regiments - budget.hungry.workers - budget.hungry.ships - budget.hungry.regiments);
  assert.equal(budget.net, budget.coming - (mouths.workers + mouths.ships + mouths.regiments));
  const after = resolveTurn(party.game, []);
  const shelf = (after.game.state.modules[STOCK] as StockState)[party.me]!;
  const left = budget.rows.reduce((n, r) => n + r.left, 0);
  assert.equal(FOODS.reduce((n, good) => n + shelf[good], 0), left, 'еды на складе после хода — сколько обещал прогноз');
  const past = foodPast(after.events, party.me);
  assert.equal(past.eaten.workers + past.eaten.ships + past.eaten.regiments, budget.eaten, 'съели столько, сколько обещал прогноз');
});

test('Е5: запас тает — прогноз говорит, на сколько ходов хватит', () => {
  const party = start();
  const seen = seenOf(party);
  const budget = foodBudget(seen, [], party.me);
  if (budget.net >= 0) assert.equal(budget.lasts, null);
  else assert.equal(budget.lasts, Math.floor(budget.rows.reduce((n, r) => n + r.stock, 0) / -budget.net));
});

test('К7, П5, П6: «Откуда везут» — еда клеток и рыба портов по областям; вместе — сколько привезут', () => {
  const party = start();
  const seen = seenOf(party);
  const lands = foodLands(seen, party.me);
  assert.ok(lands.length > 0);
  const sum = lands.reduce((n, l) => n + l.goods.reduce((m, g) => m + g.made - g.stuck, 0), 0);
  assert.equal(sum, foodBudget(seen, [], party.me).coming, 'трюмов на старте хватает — довезут всё');
});

test('Е8: роскошь обученным — у каждого уровня своя, нужно по одной на рабочего', () => {
  const party = start();
  const seen = seenOf(party);
  const { rows, short } = luxuryOf(seen, [], party.me);
  assert.deepEqual(rows.map((r) => r.level), WORKER_LEVELS.filter((level) => WORKERS[level].luxury));
  for (const r of rows) assert.equal(r.good, WORKERS[r.level].luxury);
  const workers = industry(seen).workers[party.me]!;
  for (const r of rows) assert.equal(r.need, workers[r.level].total);
  const need = rows.reduce((n, r) => n + r.need, 0);
  if (need === 0) assert.equal(short, 0, 'обученных нет — роскошь не нужна');
});

/** Партия с этими обученными и этой роскошью на складе. */
function trained(crew: Partial<Record<(typeof WORKER_LEVELS)[number], number>>, goods: Record<string, number>) {
  const party = start();
  const { modules } = party.game.state;
  const [works, stock] = [modules[INDUSTRY] as IndustryState, modules[STOCK] as StockState];
  const workers = { ...works.workers[party.me]!, ...Object.fromEntries(Object.entries(crew).map(([level, total]) => [level, { total, sick: 0 }])) };
  const next = { ...modules, [INDUSTRY]: { ...works, workers: { ...works.workers, [party.me]: workers } }, [STOCK]: { ...stock, [party.me]: { ...stock[party.me]!, sugar: 0, cigars: 0, hats: 0, grain: 90, ...goods } } };
  return { ...party, game: { ...party.game, state: { ...party.game.state, modules: next } } };
}

test('Е8–Е10: своей роскоши нет, выручает чужая; съеденное и больные — как у движка', () => {
  const cases = [
    trained({ apprentice: 2, master: 1 }, { sugar: 0, cigars: 5, hats: 1 }),
    trained({ apprentice: 2, journeyman: 3, master: 1 }, { sugar: 3, cigars: 1 }),
  ];
  for (const party of cases) {
    const { rows, short } = luxuryOf(seenOf(party), [], party.me);
    const { events } = resolveTurn(party.game, []);
    const fed = events.find((e) => e.type === 'industry/fed' && (e.data as { power: string }).power === party.me)!.data as { eaten: Record<string, number>; sick: number };
    assert.equal(short, fed.sick);
    for (const r of rows) assert.equal(r.eaten, fed.eaten[r.good] ?? 0, r.good);
  }
  const [sugar, cigars, hats] = luxuryOf(seenOf(cases[0]!), [], cases[0]!.me).rows;
  assert.deepEqual([sugar!.helped, sugar!.sick, cigars!.net, cigars!.lasts, hats!.lasts], [2, 0, -2, 2, 1]);
});

test('Е9, Р5: роскошь по плану прибавит склад после хода, но в этот ход её не едят', () => {
  const party = trained({ apprentice: 1 }, { sugarCane: 4 });
  const { modules } = party.game.state;
  const works = modules[INDUSTRY] as IndustryState;
  const planned = { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...modules, [INDUSTRY]: { ...works, plans: { ...works.plans, [party.me]: { sugar: 3 } } } } } } };
  const [sugar] = luxuryOf(seenOf(planned), [], party.me).rows;
  assert.deepEqual([sugar!.gain, sugar!.sick, sugar!.net], [2, 1, 1], 'сырья на два');
  const after = (resolveTurn(planned.game, []).game.state.modules[STOCK] as StockState)[party.me]!;
  assert.equal(after.sugar, 2);
});
