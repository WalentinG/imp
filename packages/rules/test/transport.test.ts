// Перевозки: правила П1–П10, П12 и К7 свода, по одному тесту на правило. П11 заменён правилами Щ2 и Щ12 свода «Флот».
// Карта Португалии: столица Лиссабон (4,4); вокруг неё две пашни, два пастбища и холмы уровня 1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { cargoForecast, links, type Booking, type Shipment, type TransportState } from '../src/modules/transport/api.ts';
import { ENGINEER, at, built, civ, cmd, fleet, nav, patch, pol, shelf, solo, staff, tec, turn } from './helpers.ts';

const link = (game: Game, x: number, y: number) => links(game.board, pol(game), civ(game), tec(game), 'portugal').get(at(game, x, y))!;
const shipped = (game: Game, orders: Order[] = []): Shipment =>
  resolveTurn(game, orders).events.find((e) => e.type === 'transport/shipped')!.data as Shipment;
const booked = (game: Game, orders: Order[] = []): Booking =>
  resolveTurn(game, orders).events.find((e) => e.type === 'transport/booked')!.data as Booking;
const holds = (split: unknown): Order => ({ power: 'portugal', order: 'holds', split });

/** Порт на кустарнике у моря (1,4), вдали от столицы: рядом кустарник (2,4) и холмы (1,5), у порта две клетки моря. */
const PORT = { ports: [[1, 4]] as [number, number][], levels: [[1, 4, 1], [2, 4, 1], [1, 5, 2]] as [number, number, number][] };

test('К7: море и клетка с рекой дают по 1 рыбе в ход каждому порту рядом', () => {
  assert.equal(shipped(solo()).byLand.fish, 3); // столица и две соседние клетки стоят на реке
  assert.equal(shipped(built(solo(), PORT)).byWater.fish, 2); // у порта две клетки моря
  assert.equal(shelf(turn(turn(staff(solo(), {})))).fish, 6);
});

test('П1: клетка столицы и 6 соседних связаны со столицей сразу, по суше', () => {
  const game = solo();
  for (const [x, y] of [[4, 4], [3, 4], [5, 4], [3, 3], [4, 3], [3, 5], [4, 5]] as const) assert.ok(link(game, x, y).land > 0, `${x},${y}`);
  assert.deepEqual(link(game, 5, 3), { land: 0, water: 0 });
  assert.deepEqual(shipped(game).byLand, { grain: 2, meat: 2, wool: 1, fish: 3 });
});

test('П2: клетка связана по суше, если она на дороге или рядом с ней и дорога без разрывов доходит до столицы', () => {
  const road = built(solo(), { roads: [[4, 4, 4, 3], [4, 3, 4, 2]] });
  assert.equal(link(road, 4, 2).land, 1); // на дороге
  assert.equal(link(road, 4, 1).land, 1); // рядом с дорогой
  assert.equal(link(road, 4, 0).land, 0); // через клетку от дороги
  const gap = built(solo(), { roads: [[4, 3, 4, 2]] }); // до столицы не доходит
  assert.equal(link(gap, 4, 2).land, 0);
  assert.equal(link(gap, 4, 1).land, 0);
});

test('П3: порт собирает со своей клетки и 6 соседних; столица всегда порт', () => {
  const game = built(solo(), PORT);
  for (const [x, y] of [[1, 4], [2, 4], [1, 3], [1, 5]] as const) assert.equal(link(game, x, y).water, 4, `${x},${y}`);
  assert.equal(link(game, 2, 5).water, 0);
  assert.deepEqual(shipped(game).byWater, { wool: 2, timber: 2, fish: 2 });
  assert.equal(validate(solo(), cmd('port', ENGINEER)).ok, false);
});

test('П4: порт не в столице и дорога, ведущая в него, связаны по воде; перевозка занимает трюмы', () => {
  const game = built(solo(), { ...PORT, roads: [[1, 4, 1, 5], [1, 5, 2, 5]], levels: [...PORT.levels, [3, 6, 3]] });
  assert.deepEqual(link(game, 2, 5), { land: 0, water: 1 }); // на дороге к порту
  assert.deepEqual(link(game, 3, 6), { land: 0, water: 1 }); // рядом с ней
  const result = shipped(game);
  assert.deepEqual(result.byWater, { wool: 2, timber: 2, fish: 2 }); // ждали 3 шерсти, 2 древесины и 2 рыбы, трюмов 6
  assert.equal(result.holdsUsed, 6);
  assert.deepEqual(result.lost, { wool: 3 }); // холмы (3,6) уровня 3 у дороги: 2 сверх уровня перевозки, 1 без трюма
});

test('П5: уровень перевозки 0 — не связана, 1 — дорога, 4 — порт; из нескольких путей берётся лучший', () => {
  const game = built(solo(), { ...PORT, roads: [[4, 4, 3, 4], [3, 4, 2, 4]], levels: [...PORT.levels, [2, 4, 3]] });
  assert.deepEqual(link(game, 6, 6), { land: 0, water: 0 });
  assert.deepEqual(link(game, 2, 4), { land: 1, water: 4 }); // дорога из столицы и порт рядом
  // Кустарник (2,4) поднят до 3 только в тесте. Он и кустарник порта (1,4) стоят у дороги из столицы:
  // по 1 древесине уходит по суше бесплатно, ещё 2 с (2,4) добирает порт, ничего не пропадает.
  const result = shipped(game);
  assert.equal(result.byLand.timber, 2);
  assert.equal(result.byWater.timber, 2);
  assert.equal(result.lost.timber, undefined);
});

test('П6: на склад уходит меньшее из выработки и уровня перевозки, остальное пропадает', () => {
  const game = built(solo(), { roads: [[4, 4, 4, 3]], levels: [[5, 3, 2]] }); // пашня уровня 2 у простой дороги
  const result = shipped(game);
  assert.equal(result.byLand.grain, 2 + 1);
  assert.deepEqual(result.lost, { grain: 1 });
});

test('П7: клетки вокруг столицы перевозятся с уровнем 4, без трюмов', () => {
  const game = built(solo(), { levels: [[5, 4, 4]] });
  assert.equal(link(game, 5, 4).land, 4);
  const result = shipped(game);
  assert.equal(result.byLand.grain, 4 + 1);
  assert.equal(result.holdsUsed, 0);
});

test('П8: перевезённое приходит на склад в конце хода и доступно со следующего', () => {
  const result = resolveTurn(staff(solo(fleet(0)), {}), []); // без рабочих и кораблей: никто не ест
  const types = result.events.map((e) => e.type).filter((type) => !type.startsWith('industry/') && !type.startsWith('navy/'));
  assert.deepEqual(types, ['transport/booked', 'transport/shipped', 'stock/deposit', 'stock/received']);
  const start = shelf(solo()).grain;
  assert.equal(shelf(result.game).grain, start + 2);
  assert.equal(shelf(turn(result.game)).grain, start + 4);
});

test('П9: по суше перевозка идёт сама; трюмы между товарами делит игрок, по умолчанию — движок поровну', () => {
  const game = built(solo(fleet(3)), PORT); // в порту ждут 2 шерсти, 2 древесины, 2 рыбы
  assert.deepEqual(shipped(game).byWater, { wool: 1, timber: 1, fish: 1 });
  assert.deepEqual(shipped(game, [holds({ wool: 2, timber: 1 })]).byWater, { wool: 2, timber: 1 });
  const kept = turn(game, [holds({ wool: 2, timber: 1 })]);
  assert.deepEqual(shipped(kept).byWater, { wool: 2, timber: 1 }); // деление держится, пока не сменят
  assert.deepEqual(shipped(kept, [holds(null)]).byWater, { wool: 1, timber: 1, fish: 1 });
  assert.deepEqual(shipped(game).byLand, { grain: 2, meat: 2, wool: 1, fish: 3 });
});

test('П10: трюм перевозит 1 единицу за ход; занятые перевозкой трюмы записаны', () => {
  const game = built(solo(fleet(4)), PORT);
  const result = shipped(game);
  assert.equal(result.holdsUsed, 4);
  assert.equal(Object.values(result.byWater).reduce((a, b) => a + b, 0), 4);
  assert.equal((turn(game).state.modules.transport as TransportState).used.portugal, 4);
  assert.equal((turn(solo()).state.modules.transport as TransportState).used.portugal, 0);
});

test('фаза 0: transport/booked называет трюмы, которые займёт перевозка этого хода, с учётом приказа holds', () => {
  const game = built(solo(), PORT);
  assert.deepEqual(booked(solo()), { power: 'portugal', holds: 0, shipment: shipped(solo()), ports: [] });
  assert.deepEqual(booked(game), { power: 'portugal', holds: 6, shipment: shipped(game), ports: [{ port: at(game, 1, 4), goods: shipped(game).byWater }] });
  const order = holds({ wool: 2, timber: 1 });
  assert.deepEqual(booked(game, [order]), { power: 'portugal', holds: 3, shipment: shipped(game, [order]), ports: [{ port: at(game, 1, 4), goods: { wool: 2, timber: 1 } }] });
  assert.equal(shipped(game, [order]).holdsUsed, 3);
  assert.equal(booked(turn(game, [order])).holds, 3); // деление держится
});

test('П9, П10: прогноз перевозки по состоянию совпадает с бронью хода, с трюмами дома и делением игрока', () => {
  const forecast = (game: Game) => cargoForecast(game.board, game.state.settings, pol(game), civ(game), tec(game), nav(game), game.state.modules.transport as TransportState, 'portugal');
  const game = built(solo(fleet(3)), PORT);
  const { shipment, ports } = booked(game);
  assert.deepEqual(forecast(game), { shipment, ports });
  const kept = turn(game, [holds({ wool: 2, timber: 1 })]);
  assert.deepEqual(forecast(kept).shipment, booked(kept).shipment);
});

test('Щ13, Щ14: прогноз с числом трюмов от экрана — без уходящих в море; деление урезается до него', () => {
  const game = turn(built(solo(fleet(3)), PORT), [holds({ wool: 2, timber: 1 })]);
  const forecast = (n: number) => cargoForecast(game.board, game.state.settings, pol(game), civ(game), tec(game), nav(game), game.state.modules.transport as TransportState, 'portugal', n).shipment;
  assert.equal(forecast(1).holdsUsed, 1);
  assert.deepEqual(forecast(1).byWater, { wool: 1 }); // урезано с конца порядка товаров
  assert.deepEqual(forecast(3), booked(game).shipment);
});

test('П12: связь рвётся, если область на пути к столице захвачена, и возвращается, когда область отбита', () => {
  // Дорога из столицы в лес (5,2) области 2 идёт через пашню (5,3) области 3.
  const game = built(solo(), { roads: [[4, 4, 5, 4], [5, 4, 5, 3], [5, 3, 5, 2]], levels: [[5, 2, 1]] });
  assert.equal(link(game, 5, 2).land, 1);
  assert.equal(shipped(game).byLand.timber, 1);
  const taken = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 3: 'spain' } });
  assert.equal(link(taken, 5, 2).land, 0);
  assert.deepEqual(shipped(taken).lost, { timber: 1 });
  const back = patch(taken, 'politics', pol(game));
  assert.equal(link(back, 5, 2).land, 1);
});

test('Щ34: бронь говорит, из какого порта какой груз: клетку возит порт с лучшим уровнем, при равенстве — построенный раньше', () => {
  const first = [1, 4] as [number, number];
  const second = [1, 6] as [number, number];
  const cargo = (ports: [number, number][], size = 40, levels = PORT.levels, roads: [number, number, number, number][] = []) => {
    const game = built(solo(fleet(size)), { ports, levels, roads });
    const { ports: list, shipment } = booked(game);
    const total: Record<string, number> = {};
    for (const { goods } of list) for (const [good, n] of Object.entries(goods)) total[good] = (total[good] ?? 0) + n;
    assert.deepEqual(total, { ...shipment.byWater }); // по портам разложен ровно груз по воде
    return Object.fromEntries(list.map(({ port, goods }) => [port === at(game, ...first) ? 'first' : 'second', goods]));
  };
  // Холмы (1,5) рядом с обоими портами: шерсть едет из того, который построен раньше.
  assert.deepEqual([cargo([first, second]).first?.wool, cargo([first, second]).second?.wool], [2, undefined]);
  assert.deepEqual([cargo([second, first]).first?.wool, cargo([second, first]).second?.wool], [undefined, 2]);
  // Дорога первого порта даёт холмам (0,7) уровень 1, а второй порт рядом — 4: возит второй, хотя построен позже.
  const road: [number, number, number, number][] = [[1, 4, 1, 5], [1, 5, 1, 6]];
  const far = cargo([first, second], 40, [[0, 7, 1]], road);
  const alone = cargo([first], 40, [[0, 7, 1]], road);
  assert.deepEqual([alone.first?.wool, far.first?.wool, far.second?.wool], [1, undefined, 1]);
  // Трюмов не хватило: раньше увозят из порта, построенного раньше.
  const tight = cargo([first, second], 3, []);
  assert.deepEqual(tight, { first: { fish: 2 }, second: { fish: 1 } });
});

test('П13: столица сама даёт зерно по суше, трюмов не занимая; без настройки — ничего', () => {
  const game = solo();
  const { settings } = game.state;
  const fed: Game = { ...game, state: { ...game.state, settings: { ...settings, modules: { ...settings.modules, transport: { homeGrain: 2 } } } } };
  const [was, now] = [shipped(game), shipped(fed)];
  assert.equal(now.byLand.grain, was.byLand.grain! + 2);
  assert.equal(now.holdsUsed, was.holdsUsed);
});
