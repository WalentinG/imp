import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '@imp/rules';
import { FOODS, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { INDUSTRY, type IndustryState } from '@imp/rules/modules/industry';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { check, seenOf } from '../src/draft.ts';
import { swapped, troopsOf } from '../src/ration.ts';
import { industry } from '../src/economyOrders.ts';
import { foodBudget, foodPast, mouthsOf } from '../src/foodBudget.ts';
import { luxuryOf } from '../src/luxury.ts';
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

test('Е8–Е10: своей роскоши нет, выручает чужая; больных — как у движка', () => {
  for (const party of [trained({ apprentice: 2, master: 1 }, { cigars: 5, hats: 1 }), trained({ apprentice: 2, journeyman: 3, master: 1 }, { sugar: 3, cigars: 1 })]) {
    const { events } = resolveTurn(party.game, []);
    const fed = events.find((e) => e.type === 'industry/fed' && (e.data as { power: string }).power === party.me)!.data as { sick: number };
    assert.equal(luxuryOf(seenOf(party), [], party.me).short, fed.sick);
  }
});

test('Ш16: кого не кормить — касание меняет едоков местами, а прогноз сходится с ходом', () => {
  const party = trained({}, { grain: 0, meat: 0, fish: 0 });
  const seen = seenOf(party);
  const troops = troopsOf(seen, [], party.me);
  const { workers } = mouthsOf(seen, party.me);
  const coming = foodBudget(seen, [], party.me).coming;
  // Еды хватает всем, кроме одного.
  const stock = party.game.state.modules[STOCK] as StockState;
  const short = { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [STOCK]: { ...stock, [party.me]: { ...stock[party.me]!, grain: Math.max(0, workers + troops.length - 1 - coming) } } } } } };
  const view = seenOf(short);
  const before = foodBudget(view, [], party.me).starving;
  assert.equal(before.length, 1);
  assert.equal(before[0]!.id, troops.at(-1)!.id);
  const chosen = troops[0]!;
  const draft = swapped([], party.me, troops, before, chosen.id);
  assert.deepEqual(foodBudget(view, draft, party.me).starving.map((e) => e.id), [chosen.id]);
  assert.equal(check(view, draft[0]!).ok, true);
  const { events } = resolveTurn(short.game, [...draft]);
  const past = foodPast(events, party.me);
  assert.deepEqual([past.hungryShips, past.hungryRegiments], chosen.group === 'ships' ? [1, 0] : [0, 1]);
  // Голодного накормить — уступает другой, число голодных прежнее.
  const back = foodBudget(view, swapped(draft, party.me, troops, foodBudget(view, draft, party.me).starving, chosen.id), party.me).starving;
  assert.equal(back.length, 1);
  assert.notEqual(back[0]!.id, chosen.id);
});
