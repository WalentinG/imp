// Сделки между державами: правила Т5–Т7, Ф1–Ф3, Б1–Б7 свода торговли, по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game, type Order } from '../src/index.ts';
import type { Cut, Deal } from '../src/modules/trade/api.ts';
import { turnOrder } from '../src/modules/trade/deals.ts';
import { built, deal, duo, ind, onTurn, patch, shelf, stocked, trd, trio, turn } from './helpers.ts';

const P = 'portugal';
const S = 'spain';
const F = 'france';
const run = (game: Game, orders: Order[]) => {
  const result = resolveTurn(game, orders);
  assert.deepEqual(result.events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  const of = (type: string): any[] => result.events.filter((e) => e.type === type).map((e) => e.data);
  return {
    game: result.game,
    events: result.events,
    deals: (of('trade/deal') as Deal[]).map((d) => `${d.seller}→${d.buyer} ${d.good} ${d.count}`),
    cuts: (of('trade/cut') as Cut[]).map((c) => `${c.power} ${c.side} ${c.good} ${c.count}/${c.planned} ${c.reason}`),
  };
};
/** Порт Португалии у моря занимает перевозкой все 6 трюмов. */
const BUSY = { ports: [[1, 4]] as [number, number][], levels: [[1, 4, 1], [2, 4, 1], [1, 5, 2]] as [number, number, number][] };

test('Т5: держава берёт всё, что предложат, но не больше заявки', () => {
  const game = stocked(duo(), { [S]: { coal: 6 } });
  assert.deepEqual(run(game, [deal(P, { coal: 4 }), deal(S, {}, { coal: 6 })]).deals, ['spain→portugal coal 4']);
  const less = run(game, [deal(P, { coal: 6 }), deal(S, {}, { coal: 4 })]);
  assert.deepEqual(less.deals, ['spain→portugal coal 4']);
  assert.deepEqual(less.cuts, ['portugal bid coal 4/6 market']);
});

test('Т6: продаётся только оставшееся после фазы 0; предложение урезано на ход, план остаётся', () => {
  // Испания нанимает крестьянина за 2 ткани из 4: на продажу остаётся 2.
  const result = run(duo(), [deal(P, { cloth: 4 }), deal(S, {}, { cloth: 4 }), { power: S, order: 'recruit', count: 1 }]);
  assert.deepEqual(result.deals, ['spain→portugal cloth 2']);
  assert.deepEqual(result.cuts, ['spain offer cloth 2/4 stock', 'portugal bid cloth 2/4 market']);
  assert.deepEqual(trd(result.game).plans[S]!.offers, { cloth: 4 });
});

test('Т7: предложение товара не больше трюмов, свободных для торговли', () => {
  // Трюмов 8, перевозка займёт 6. Каждого товара предложено по 2: своих трюмов продавец не тратит, везёт Испания.
  const game = built(stocked(duo({ transport: { holds: 8 } }), { [P]: { coal: 5 } }), BUSY);
  const result = run(game, [deal(P, {}, { coal: 5, lumber: 5 }), deal(S, { coal: 4, lumber: 4 })]);
  assert.deepEqual(result.deals, ['portugal→spain lumber 2', 'portugal→spain coal 2']);
  assert.deepEqual(result.cuts.filter((c) => c.startsWith(P)), ['portugal offer lumber 2/5 holds', 'portugal offer coal 2/5 holds']);
});

test('Ф1: трюмы, занятые перевозкой этого хода, для торговли не годятся; holds их освобождает', () => {
  const game = built(stocked(duo(), { [S]: { coal: 6 } }), BUSY);
  const orders = [deal(P, { coal: 6 }), deal(S, {}, { coal: 6 })];
  const busy = run(game, orders);
  assert.deepEqual(busy.deals, []);
  assert.deepEqual(busy.cuts, ['spain offer coal 0/6 market', 'portugal bid coal 0/6 holds']);
  assert.deepEqual(run(game, [...orders, { power: P, order: 'holds', split: { wool: 1 } }]).deals, ['spain→portugal coal 5']);
});

test('Ф2: трюм везёт 1 единицу любого товара и только один раз за ход', () => {
  const game = stocked(duo(), { [S]: { coal: 5, iron: 5 } });
  const result = run(game, [deal(P, { coal: 5, iron: 5 }), deal(S, {}, { coal: 5, iron: 5 })]);
  assert.deepEqual(result.deals, ['spain→portugal iron 5', 'spain→portugal coal 1']); // трюмов 6
});

test('Ф3: между державами везёт покупатель; без трюмов товар уходит следующему', () => {
  const game = onTurn(built(stocked(trio(), { [S]: { coal: 4 } }), BUSY), 6); // очередь: Португалия, Испания, Франция
  const result = run(game, [deal(P, { coal: 4 }), deal(F, { coal: 4 }), deal(S, {}, { coal: 4 })]);
  assert.deepEqual(result.deals, ['spain→france coal 4']);
  // Продавцу свои трюмы для этой сделки не нужны: он их не тратит и покупает на все 6.
  const both = run(stocked(duo(), { [S]: { coal: 6 }, [P]: { iron: 6 } }), [deal(S, { iron: 6 }, { coal: 6 }), deal(P, { coal: 6 }, { iron: 6 })]);
  assert.deepEqual(both.deals, ['portugal→spain iron 6', 'spain→portugal coal 6']);
});

test('Б1: товары идут по порядку Т2; деньги, потраченные на ранний товар, поздним не достаются', () => {
  const game = stocked(duo(), { [S]: { coal: 3 }, [P]: { money: 600 } });
  const result = run(game, [deal(P, { coal: 3, cloth: 2 }), deal(S, {}, { coal: 3, cloth: 2 })]);
  assert.deepEqual(result.deals, ['spain→portugal cloth 2', 'spain→portugal coal 1']); // 600 − 2 × 250 = 100
  assert.ok(result.cuts.includes('portugal bid coal 1/3 money'));
});

test('Б2: продавец предлагает всё первому покупателю, остаток — следующему', () => {
  const game = onTurn(stocked(trio(), { [P]: { coal: 5 } }), 2); // очередь: Испания, Франция, Португалия
  const result = run(game, [deal(P, {}, { coal: 5 }), deal(F, { coal: 4 }), deal(S, { coal: 3 })]);
  assert.deepEqual(result.deals, ['portugal→spain coal 3', 'portugal→france coal 2']);
});

test('Б3: очередь держав — круг с разворотом; за 2n ходов каждая дважды первая и n раз впереди любой другой', () => {
  assert.deepEqual([2, 3, 4, 5].map((n) => turnOrder([P, S, F], n)), [[S, F, P], [P, F, S], [F, P, S], [S, P, F]]);
  const powers = ['a', 'b', 'c', 'd', 'e', 'f'];
  const rows = Array.from({ length: 12 }, (_, i) => turnOrder(powers, i + 1));
  for (const a of powers) {
    assert.equal(rows.filter((row) => row[0] === a).length, 2);
    for (const b of powers) if (a !== b) assert.equal(rows.filter((row) => row.indexOf(a) < row.indexOf(b)).length, 6, `${a} ${b}`);
  }
});

test('Б4: продавцы тоже идут в очереди Б3', () => {
  const game = stocked(trio(), { [S]: { coal: 3 }, [F]: { coal: 3 } });
  const orders = [deal(P, { coal: 4 }), deal(S, {}, { coal: 3 }), deal(F, {}, { coal: 3 })];
  assert.deepEqual(run(onTurn(game, 2), orders).deals, ['spain→portugal coal 3', 'france→portugal coal 1']);
  assert.deepEqual(run(onTurn(game, 3), orders).deals, ['france→portugal coal 3', 'spain→portugal coal 1']);
});

test('Б5: размер сделки — наименьшее из остатка, заявки, трюмов везущего и денег покупателя', () => {
  const count = (offer: number, bid: number, holds: number, money: number): string[] =>
    run(stocked(duo({ transport: { holds } }), { [S]: { coal: 9 }, [P]: { money } }), [deal(P, { coal: bid }), deal(S, {}, { coal: offer })]).deals;
  assert.deepEqual(count(2, 4, 4, 2500), ['spain→portugal coal 2']);
  assert.deepEqual(count(4, 3, 4, 2500), ['spain→portugal coal 3']);
  assert.deepEqual(count(4, 4, 4, 2500), ['spain→portugal coal 4']);
  assert.deepEqual(count(4, 4, 4, 199), ['spain→portugal coal 1']);
  const part = patch(stocked(duo(), { [S]: { coal: 5 } }), 'transport', { holds: { [P]: 2, [S]: 6 }, split: { [P]: null, [S]: null }, used: { [P]: 0, [S]: 0 } });
  const later = turn(part, [deal(S, {}, { coal: 5 })]);
  assert.deepEqual(run(later, [deal(P, { coal: 2 })]).deals, ['spain→portugal coal 2']);
});

test('Б6: платят деньгами, оставшимися после фазы 0; выручка хода на его покупки не идёт', () => {
  const game = stocked(duo(), { [S]: { coal: 3 }, [P]: { money: 100 } });
  const result = run(game, [deal(P, { coal: 3 }, { cloth: 2 }), deal(S, { cloth: 2 }, { coal: 3 })]);
  assert.deepEqual(result.deals, ['portugal→spain cloth 2', 'spain→portugal coal 1']);
  assert.equal(shelf(result.game).money, 500);
  // Отряд куплен в фазе 0: на торговлю остаётся меньше.
  const hired = run(stocked(duo(), { [S]: { coal: 3 }, [P]: { money: 600 } }), [{ power: P, order: 'hire', kind: 'builder' }, deal(P, { coal: 3 }), deal(S, {}, { coal: 3 })]);
  assert.deepEqual(hired.deals, ['spain→portugal coal 1']);
});

test('Б7: проданное и плата списываются в фазе trade, купленное и выручка приходят в поступлении', () => {
  const { game, events } = run(stocked(duo(), { [S]: { coal: 3 } }), [deal(P, { coal: 3 }), deal(S, {}, { coal: 3 })]);
  const types = events.map((e) => e.type);
  assert.ok(types.lastIndexOf('stock/spent') > types.indexOf('trade/deal'));
  assert.ok(types.indexOf('stock/spent') < types.indexOf('transport/shipped'));
  assert.ok(types.indexOf('stock/received') > types.indexOf('transport/shipped'));
  assert.deepEqual([shelf(game).coal, shelf(game).money], [3, 2500 - 300]);
  assert.deepEqual([shelf(game, S).coal, shelf(game, S).money], [0, 2500 + 300]);
  // Проданный сахар рабочие продавца уже не едят, а купленный достаётся рабочим покупателя в тот же ход (Е9).
  const crew = { peasant: { total: 0, sick: 0 }, apprentice: { total: 1, sick: 0 }, journeyman: { total: 0, sick: 0 }, master: { total: 0, sick: 0 } };
  const sweet = stocked(duo(), { [S]: { sugar: 1 }, [P]: { sugar: 0 } });
  const fed = run(patch(sweet, 'industry', { ...ind(sweet), workers: { [P]: crew, [S]: crew } }), [deal(P, { sugar: 1 }), deal(S, {}, { sugar: 1 })]);
  const eaten = fed.events.filter((e) => e.type === 'industry/fed').map((e) => (e.data as { eaten: { sugar?: number } }).eaten.sugar ?? 0);
  assert.deepEqual(eaten, [1, 0]);
});
