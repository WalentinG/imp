import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '@imp/rules';
import { FOODS } from '@imp/rules/content';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { seenOf } from '../src/draft.ts';
import { foodBudget, foodPast, mouthsOf } from '../src/foodBudget.ts';
import { begin, findWorld } from '../src/party.ts';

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
