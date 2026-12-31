// Полки: правила Ш1–Ш10 и Э12 свода «Армия и бой», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HUNGER_LOSS, REGIMENTS } from '../src/content/index.ts';
import { createGame, resolveTurn, validate, type Game, type Grid, type Order } from '../src/index.ts';
import { arm, civ, duo, fleet, ind, patch, pol, shelf, solo, staff } from './helpers.ts';
import { lands, said, ties, to } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const enlist = (kind: unknown, count: unknown = 1, power = 'portugal'): Order => ({ power, order: 'enlist', kind, count });
const train = (count: number): Order => ({ power: 'portugal', order: 'train', plan: { apprentice: count } });
const produce = (plan: object): Order => ({ power: 'portugal', order: 'produce', plan });
/** Материалов вдоволь, крестьян десять; подмастерьев учить можно. */
const RICH = { stock: { start: { cloth: 20, castIron: 20, bronze: 20, lumber: 20, horses: 20, timber: 20, paper: 20, grain: 100, money: 5000 } }, technology: { known: ['apprenticeWorkers'] } };
const rich = (peasant = 10): Game => staff(solo(RICH), { peasant });
const peasants = (game: Game): number => ind(game).workers.portugal!.peasant.total;

test('Ш1: полк стоит в области; полки там одного владельца, их число не ограничено', () => {
  const { game } = resolveTurn(staff(duo(RICH), { peasant: 20 }), [enlist('levies', 20), enlist('pikemen', 2, 'spain')]);
  assert.equal(arm(game).filter((r) => r.province === 1).length, 20);
  assert.equal(arm(game).filter((r) => r.province === 3).length, 2);
  assert.ok(arm(game).every((r) => pol(game).owners[r.province] === r.owner));
});

test('Ш2: держава начинает без полков; в столице малой страны 2 пикинёра и 2 аркебузира', () => {
  assert.deepEqual(arm(solo()), []);
  assert.deepEqual(arm(lands()).map((r) => [r.id, r.owner, r.province, r.losses]), [
    ['alba-pikemen-1', 'alba', 2, 0], ['alba-pikemen-2', 'alba', 2, 0], ['alba-arquebusiers-1', 'alba', 2, 0], ['alba-arquebusiers-2', 'alba', 2, 0],
    // В Берне две области, столица — в четвёртой.
    ['bern-pikemen-1', 'bern', 4, 0], ['bern-pikemen-2', 'bern', 4, 0], ['bern-arquebusiers-1', 'bern', 4, 0], ['bern-arquebusiers-2', 'bern', 4, 0],
  ]);
});

test('Ш3: полк стоит материалов по таблице и крестьянина; платят в фазе 0, раньше строек и промышленности', () => {
  // Виды эпохи 1; остальные — в test/military.test.ts.
  const first = Object.entries(REGIMENTS).slice(0, 7);
  assert.deepEqual(Object.fromEntries(first.map(([kind, { cost }]) => [kind, cost])), {
    levies: { cloth: 1 }, pikemen: { cloth: 1, castIron: 1 }, arquebusiers: { cloth: 1, castIron: 1, bronze: 1 }, bowmen: { cloth: 1, lumber: 1 },
    squires: { cloth: 1, horses: 1 }, knights: { cloth: 1, castIron: 1, horses: 1 }, culverin: { lumber: 1, bronze: 2 },
  });
  for (const [kind, { cost }] of first) {
    const { game, events } = resolveTurn(rich(), [enlist(kind)]);
    assert.deepEqual(said(events, 'stock/spent')[0].cost, cost, kind);
    assert.equal(peasants(game), 9, kind);
  }
  for (const kind of ['dragoons', 'toString', undefined]) assert.deepEqual(validate(rich(), enlist(kind)), refuse('нет такого вида полка'));
  for (const count of [0, 1.5, '2', undefined]) assert.deepEqual(validate(rich(), { ...enlist('levies'), count }), refuse('число не целое или меньше 1'));
  assert.deepEqual(validate(rich(2), enlist('levies', 3)), refuse('не хватает крестьян'));
  assert.deepEqual(validate(rich(20), enlist('culverin', 11)), refuse('не хватает материалов')); // бронзы 20
  assert.deepEqual(validate(solo(), enlist('culverin')), refuse('не хватает материалов'));

  // Чугун один: полку хватило, дороге инженера — нет, хотя её приказ стоит первым.
  const road: Order = { power: 'portugal', order: 'road', unit: 'portugal-engineer-1', x: 4, y: 3 };
  const { events } = resolveTurn(solo({ stock: { start: { cloth: 1, castIron: 1, lumber: 1 } } }), [road, enlist('pikemen')]);
  assert.equal(said(events, 'army/enlisted').length, 1);
  assert.deepEqual(said(events, 'civilians/orderDropped').map((d) => d.reason), ['не хватило материалов']);

  // Одинаковые приказы складываются, каждый полк оплачивается отдельно: ткани на три полка из четырёх.
  const split = resolveTurn(solo({ stock: { start: { cloth: 3, grain: 20 } } }), [enlist('levies', 2), enlist('levies', 2)]);
  assert.deepEqual(arm(split.game).map((r) => r.id), ['portugal-levies-1', 'portugal-levies-2', 'portugal-levies-3']);
  assert.deepEqual(said(split.events, 'army/orderDropped'), [{ order: enlist('levies', 2), reason: 'не хватило материалов' }]);
  // Крестьян на оба приказа не хватает: за лишний полк материалов не берут.
  const few = resolveTurn(rich(3), [enlist('levies', 2), enlist('bowmen', 2)]);
  assert.deepEqual(arm(few.game).map((r) => r.kind), ['levies', 'levies', 'bowmen']);
  assert.deepEqual(said(few.events, 'army/orderDropped').map((d) => d.reason), ['не хватает крестьян']);
  assert.deepEqual([peasants(few.game), shelf(few.game).lumber], [0, 19]);
});

test('Ш4: крестьянин, уходящий в полк, в этот ход труда не даёт; отказал склад — остаётся, но ход пропускает', () => {
  const made = (orders: Order[]) => said(resolveTurn(rich(4), [...orders, produce({ lumber: 2 })]).events, 'industry/produced')[0]?.goods;
  assert.deepEqual(made([]), { lumber: 2 });
  assert.deepEqual(made([enlist('levies', 2)]), { lumber: 1 });
  // Ткань одна на два полка: второй крестьянин остался, но труда нет и от него.
  const poor = staff(solo({ stock: { start: { cloth: 1, timber: 8, grain: 20 } } }), { peasant: 4 });
  const { game, events } = resolveTurn(poor, [enlist('levies'), enlist('levies'), produce({ lumber: 2 })]);
  assert.deepEqual(said(events, 'industry/produced')[0].goods, { lumber: 1 });
  assert.deepEqual([peasants(game), arm(game).length], [3, 1]);
});

test('Ш5: крестьян не хватает на полки и обучение вместе — отменяется обучение', () => {
  const both = resolveTurn(rich(4), [train(2), enlist('levies', 2)]);
  assert.equal(said(both.events, 'industry/trained').length, 1);
  assert.equal(arm(both.game).length, 2);
  const { game, events } = resolveTurn(rich(4), [train(2), enlist('levies', 3), produce({ lumber: 2 })]);
  assert.deepEqual(said(events, 'industry/trained'), []);
  assert.deepEqual(said(events, 'industry/orderDropped'), [{ order: train(2), reason: 'крестьяне уходят в полки' }]);
  assert.deepEqual([arm(game).length, peasants(game), shelf(game).paper], [3, 1, 20]);
});

test('Ш6: полк появляется в столице в фазе производства', () => {
  const { game, events } = resolveTurn(rich(), [enlist('knights')]);
  assert.deepEqual(arm(game), [{ id: 'portugal-knights-1', owner: 'portugal', kind: 'knights', province: 1, losses: 0, points: 0 }]);
  assert.deepEqual(said(events, 'army/enlisted'), [{ power: 'portugal', regiment: 'portugal-knights-1', kind: 'knights' }]);
  const order = events.map((e) => e.type);
  // В ход найма приказать полку нельзя, в следующий — можно.
  const march: Order = { power: 'portugal', order: 'march', regiments: ['portugal-knights-1'], to: 2 };
  assert.deepEqual(validate(rich(), march), refuse('нет такого полка'));
  assert.equal(validate(game, march).ok, true);
  assert.ok(order.indexOf('stock/spent') < order.indexOf('army/enlisted') && order.indexOf('army/enlisted') < order.indexOf('transport/shipped'));
});

/** Столица в горах, без рыбы: вся еда — со склада. */
const INLAND = { politics: { powers: { portugal: { provinces: [1, 2, 3, 4, 5], capital: [7, 6] } } } };
/** Полки Португалии с такими потерями; земля еды не даёт, на складе только это. */
function troops(losses: number[], food: object, peasant = 0): Game {
  const regiments = losses.map((n, i) => ({ id: `portugal-levies-${i + 1}`, owner: 'portugal', kind: 'levies', province: 1, losses: n, points: 0 }));
  const game = staff(solo({ ...INLAND, ...fleet(0), stock: { start: food } }), { peasant });
  return patch(patch(game, 'civilians', { ...civ(game), levels: {} }), 'army', { regiments });
}
const losses = (game: Game): number[] => arm(game).map((r) => r.losses);

test('Ш7: полк державы съедает 1 еду за ход, после рабочих и ту, которой больше; гарнизоны не едят', () => {
  const { game, events } = resolveTurn(troops([0, 0, 0], { grain: 5, meat: 4 }, 2), []);
  assert.deepEqual(said(events, 'industry/fed')[0].eaten, { grain: 2 }); // потом 4 мяса против 3 зерна
  assert.deepEqual(said(events, 'army/fed'), [{ power: 'portugal', eaten: { meat: 2, grain: 1 }, hungry: 0 }]);
  assert.deepEqual([shelf(game).grain, shelf(game).meat], [2, 2]);
  // Еды только на рабочих: они сыты, полк голоден.
  const poor = resolveTurn(troops([0], { grain: 2 }, 2), []);
  assert.equal(said(poor.events, 'industry/fed')[0].died, 0);
  assert.deepEqual(said(poor.events, 'army/fed'), [{ power: 'portugal', eaten: {}, hungry: 1 }]);
  // Новый полк ест с первого же хода, а крестьянин, ставший полком, второй раз не ест.
  const fresh = resolveTurn(troops([], { grain: 9, cloth: 1 }, 3), [enlist('levies')]);
  assert.equal(shelf(fresh.game).grain, 6);
  const minors = resolveTurn(lands(), []);
  assert.deepEqual(said(minors.events, 'army/fed'), []);
  assert.deepEqual(arm(minors.game), arm(lands()));
});

test('Ш7: полк, нанятый в этот ход, без еды не слабеет, а со следующего голодает', () => {
  const first = resolveTurn(troops([0], { grain: 3, cloth: 1 }, 3), [enlist('levies')]); // два крестьянина и старый полк
  assert.deepEqual(losses(first.game), [0, 0]);
  assert.deepEqual(said(first.events, 'army/fed'), [{ power: 'portugal', eaten: { grain: 1 }, hungry: 0 }]);
  assert.deepEqual(losses(resolveTurn(patch(first.game, 'stock', { ...first.game.state.modules.stock as object, portugal: { ...shelf(first.game), grain: 3 } }), []).game), [0, HUNGER_LOSS]);
});

test('Ш16: названные едят последними; хватило на всех — едят и они; чужих и дважды не назвать', () => {
  const ration = (...last: string[]) => ({ power: 'portugal', order: 'ration', last });
  const [one, two] = ['portugal-levies-1', 'portugal-levies-2'];
  assert.deepEqual(losses(resolveTurn(troops([0, 0], { grain: 1 }), []).game), [0, HUNGER_LOSS]);
  assert.deepEqual(losses(resolveTurn(troops([0, 0], { grain: 1 }), [ration(one!)]).game), [HUNGER_LOSS, 0]);
  assert.deepEqual(losses(resolveTurn(troops([0, 0], { grain: 2 }), [ration(one!)]).game), [0, 0]);
  const start = troops([0, 0], {});
  for (const bad of [ration(), ration(one!, one!), ration('spain-levies-1')]) assert.equal(validate(start, bad).ok, false);
  assert.equal(validate(start, ration(one!, two!)).ok, true);
});

test('Ш8: полк без еды теряет 15; на 100 полк погибает', () => {
  let game = troops([0, 84, 85, 90], {});
  const { game: next, events } = resolveTurn(game, []);
  assert.deepEqual(losses(next), [15, 99]);
  assert.deepEqual(said(events, 'army/died'), [
    { power: 'portugal', regiment: 'portugal-levies-3', reason: 'голод' },
    { power: 'portugal', regiment: 'portugal-levies-4', reason: 'голод' },
  ]);
  // Новый полк без еды живёт семь ходов.
  game = troops([0], {});
  const seen: number[][] = [];
  for (let i = 0; i < 7; i++) seen.push(losses((game = resolveTurn(game, []).game)));
  assert.deepEqual(seen, [[15], [30], [45], [60], [75], [90], []]);
});

test('Ш9: сытый полк восстанавливает 10 потерь; голодный — нет', () => {
  assert.deepEqual(losses(resolveTurn(troops([0, 4, 10, 60], { grain: 10 }), []).game), [0, 0, 0, 50]);
  assert.deepEqual(losses(resolveTurn(troops([60, 60], { grain: 1 }), []).game), [50, 75]);
});

const march = (to: unknown, ...names: string[]): Order => ({ power: 'portugal', order: 'march', regiments: names, to });

test('Ш10: полк переходит в любую свою область за один ход, и через море; у полка один приказ за ход', () => {
  // Двое в столичной области 1, третий в области 3.
  const [a, b, c] = ['portugal-levies-1', 'portugal-levies-2', 'portugal-levies-3'] as const;
  const base = troops([0, 0, 0], { grain: 50 });
  const start = patch(base, 'army', { regiments: arm(base).map((r) => (r.id === c ? { ...r, province: 3 } : r)) });
  const { game, events } = resolveTurn(start, [march(5, a, c), march(2, b, a), march(4, b)]);
  assert.deepEqual(arm(game).map((r) => r.province), [5, 4, 5]);
  assert.deepEqual(said(events, 'army/marched'), [
    { power: 'portugal', regiments: [a], from: 1, to: 5 },
    { power: 'portugal', regiments: [c], from: 3, to: 5 },
    { power: 'portugal', regiments: [b], from: 1, to: 4 },
  ]);
  assert.deepEqual(said(events, 'army/orderDropped'), [{ order: march(2, b, a), reason: 'полку уже отдан приказ' }]);

  assert.deepEqual(validate(start, march(1, c, a)), refuse('полк уже там'));
  assert.deepEqual(validate(start, march(2, a, a)), refuse('полк повторяется'));
  assert.deepEqual(validate(start, march(2, 'spain-levies-1')), refuse('нет такого полка'));
  assert.deepEqual(validate(start, { ...march(2, a), power: 'spain' }), refuse('нет державы spain'));
  assert.deepEqual(validate(start, march(2)), refuse('нужен regiments: список имён полков'));
  for (const to of [9, 0, '2', undefined]) assert.deepEqual(validate(start, march(to, a)), refuse('область не своя'));
  const spain = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 2: 'spain' } });
  assert.deepEqual(validate(spain, march(2, a)), refuse('область не своя'));

  // Через море: в область 2 пути по суше нет.
  const grid: Grid = { version: 1, layout: 'staggered', w: 7, h: 3, seed: 1, cells: ['ggg~~gg', 'ggg~~gg', 'ggg~~gg'], provinces: ['1110022', '1110022', '1110022'], towns: [{ x: 1, y: 1, type: 'capital', name: 'A' }] };
  const hired = resolveTurn(createGame(grid, { powers: ['portugal'] }, 1), [enlist('levies')]).game;
  assert.deepEqual(arm(resolveTurn(hired, [march(2, 'portugal-levies-1')]).game).map((r) => r.province), [2]);
});

test('Э12: гарнизон присоединённой страны переходит державе и ест со следующего хода', () => {
  const start = ties(lands(), { missions: { portugal: { alba: 'embassy' } }, relations: { portugal: { alba: 100, bern: 0 } } });
  const first = resolveTurn(start, [to('alba', 'join')]);
  const names = ['alba-pikemen-1', 'alba-pikemen-2', 'alba-arquebusiers-1', 'alba-arquebusiers-2'];
  assert.deepEqual(said(first.events, 'army/joined'), [{ power: 'portugal', minor: 'alba', regiments: names }]);
  assert.deepEqual(arm(first.game).map((r) => r.owner), [...Array(4).fill('portugal'), ...Array(4).fill('bern')]);
  assert.ok(arm(first.game).slice(0, 4).every((r) => r.province === 2));
  assert.deepEqual([said(first.events, 'army/fed'), losses(first.game)], [[], Array(8).fill(0)]);
  // Дальше это обычные полки державы: едят и слушаются приказов.
  const next = resolveTurn(first.game, [march(1, names[0]!)]);
  assert.deepEqual(said(next.events, 'army/fed').map((d) => [d.power, d.hungry, Object.values(d.eaten).reduce((x: number, y) => x + (y as number), 0)]), [['portugal', 0, 4]]);
  assert.equal(arm(next.game)[0]!.province, 1);
});
