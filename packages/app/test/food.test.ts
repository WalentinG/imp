import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '@imp/rules';
import { FOODS, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { seenOf } from '../src/draft.ts';
import { industry } from '../src/economyOrders.ts';
import { foodBudget, foodPast, mouthsOf } from '../src/foodBudget.ts';
import { firstFood, foodLands, luxuryOf } from '../src/foodLands.ts';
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

test('Е2, Е3: «едят сперва» — та привезённая еда, которой больше; не везут — та, которой больше на складе', () => {
  const party = start();
  const budget = foodBudget(seenOf(party), [], party.me);
  const most = budget.rows.reduce((a, b) => (b.coming > a.coming ? b : a));
  assert.equal(firstFood(budget), most.coming > 0 ? most.good : budget.rows.reduce((a, b) => (b.stock > a.stock ? b : a)).good);
  const none = { ...budget, rows: budget.rows.map((r) => ({ ...r, coming: 0, stock: 0 })) };
  assert.equal(firstFood(none), null);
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
