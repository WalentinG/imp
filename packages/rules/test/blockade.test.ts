// Блокада и перехват: правила Щ34–Щ41, Щ50 свода «Флот», по одному тесту на правило. Часть 8в, пункт 2.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portZone } from '../src/board/index.ts';
import type { Bundle, ShipKind } from '../src/content/index.ts';
import type { Game, Order } from '../src/index.ts';
import type { Caught, Raided } from '../src/modules/navy/api.ts';
import { catchOf, caughtOf } from '../src/modules/navy/intercept.ts';
import { capitalOf } from '../src/modules/politics/api.ts';
import { turnOrder } from '../src/modules/trade/api.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { E, F, sail, squads, type Squad } from './fleets.ts';
import { at, built, chance, deal, pol, shelf, stocked, studying, trio } from './helpers.ts';
import { said, step, warring } from './lands.ts';
import { sea } from './sea.ts';
import { SIX } from './six.ts';

const H = 'holland';
/** Порты Франции: дальний у зоны 8, ближний у зоны столицы 2. */
const FAR: [number, number] = [13, 10];
const NEAR: [number, number] = [13, 8];
/** Малая страна вне карты продаёт уголь и покупает ткань. */
const SAXONY = { trade: { minors: [{ id: 'saxony', sells: { coal: 9 }, buys: { cloth: 9 } }] } };

/** Франция возит рыбу, шерсть и древесину из портов; у всех есть еда и деньги. Корабли — только названные. */
function world(list: Squad[], { wars = [[E, F]] as [string, string][], ports = [FAR], levels = [] as [number, number, number][] } = {}): Game {
  const game = built(warring(stocked(sea(SAXONY), Object.fromEntries(SIX.map((p) => [p, { grain: 200, money: 9000, cloth: 9 }]))), ...wars), { ports, levels });
  return squads(game, ...list);
}
const home = (kind: ShipKind = 'carrack', n = 2): Squad => ({ owner: F, kind, n });
const cell = (game: Game, power: string): number => capitalOf(pol(game), power);
const CAPITAL = cell(sea(), F);
const blockade = (port: number) => ({ kind: 'blockade', port });
const hunt = (kind: ShipKind, n = 1, more: Partial<Squad> = {}): Squad => ({ owner: E, kind, n, at: 2, mission: blockade(CAPITAL), ...more });
const buy = (n: number, good = 'coal'): Order => deal(F, { [good]: n });
const total = (goods: Bundle): number => Object.values(goods).reduce((sum, n) => sum + n, 0);
const play = (game: Game, orders: Order[] = []) => {
  const { events, game: after } = step(game, orders);
  return { events, after, caught: said(events, 'navy/caught') as Caught[], shipped: said(events, 'transport/shipped').find((s: Shipment) => s.power === F) as Shipment };
};
const sum = (caught: Caught[]): number => caught.reduce((n, c) => n + total(c.goods), 0);

test('Щ34: блокада столицы угрожает перевозке и торговле, блокада другого порта — перевозке из него, дозор — портам своей зоны; нужна война', () => {
  const far = at(world([]), ...FAR);
  assert.deepEqual([portZone(sea().board, far), portZone(sea().board, at(world([]), ...NEAR)), portZone(sea().board, CAPITAL)], [8, 2, 2]);
  const rich = { ports: [FAR, NEAR], levels: [[13, 9, 2]] as [number, number, number][] };
  const seen = (squad: Squad, more = {}): string[] => [...new Set(play(world([home('steamship', 1), squad], { ...rich, ...more }), [buy(3)]).caught.map((c) => `${c.port === CAPITAL ? 'столица' : c.port === far ? 'дальний' : 'ближний'} ${c.kind}`))];
  const big = { kind: 'raider', n: 9 } as const;
  assert.deepEqual(seen(hunt(big.kind, big.n)), ['столица transport', 'столица trade']);
  assert.deepEqual(seen(hunt(big.kind, big.n, { at: 8, mission: blockade(far) })), ['дальний transport']);
  assert.deepEqual(seen(hunt(big.kind, big.n, { mission: 'patrol' })), ['столица transport', 'столица trade']);
  assert.deepEqual(seen(hunt(big.kind, big.n, { at: 8, mission: 'patrol' })), ['дальний transport']);
  for (const mission of ['anchor', { kind: 'landing', to: 2 }]) assert.deepEqual(seen(hunt(big.kind, big.n, { mission })), []);
  assert.deepEqual(seen(hunt(big.kind, big.n, { mission: 'patrol' }), { wars: [[E, H]] }), []);
  // Блокада столицы ловит груз всех портов, блокада порта — только его груз.
  const game = world([home('steamship', 1), hunt('raider', 9, { at: 8, mission: blockade(far) })], rich);
  const from = said(step(game).events, 'transport/booked').find((b) => b.power === F).ports as { port: number; goods: Bundle }[];
  assert.equal(from.length, 2);
  const only = play(game).caught;
  for (const [good, n] of Object.entries(only[0]!.goods)) assert.ok(n <= (from.find((p) => p.port === far)!.goods as Record<string, number>)[good]!);
});

test('Щ35: торговый груз под угрозой у того, чьи трюмы его везут; груз по суше не трогают', () => {
  const ships: Squad[] = [home('steamship', 1), { owner: H, kind: 'steamship' }, hunt('raider', 9)];
  // Франция покупает у Голландии: везёт Франция.
  const bought = play(world(ships, { ports: [] }), [deal(F, { cloth: 4 }), deal(H, {}, { cloth: 4 })]).caught;
  assert.deepEqual(bought.map((c) => [c.power, c.kind, Object.keys(c.goods)]), [[F, 'trade', ['cloth']]]);
  // Франция продаёт Голландии: везёт Голландия, с ней войны нет.
  const sold = play(world(ships, { ports: [] }), [deal(F, {}, { cloth: 4 }), deal(H, { cloth: 4 })]);
  assert.ok(said(sold.events, 'trade/deal').length > 0);
  assert.deepEqual(sold.caught, []);
  // Продаёт малой стране: везёт сама.
  assert.deepEqual(play(world(ships, { ports: [] }), [deal(F, {}, { cloth: 4 })]).caught.map((c) => [c.power, c.kind]), [[F, 'trade']]);
  // Без портов и торговли по воде не едет ничего, а по суше приходит всё.
  const land = play(world(ships, { ports: [] }));
  assert.deepEqual(land.caught, []);
  assert.ok(total(land.shipped.byLand) > 0);
});

test('Щ36: улов — меньшее из огня и хода; у дозора вдвое меньше, вниз', () => {
  const one = (kind: ShipKind, n = 1) => Array.from({ length: n }, (_, i) => ({ id: `${i}`, owner: E, kind, damage: 0, points: 0 }));
  const table: Record<ShipKind, number> = { raider: 6, ironclad: 6, frigate: 5, sloop: 4, trader: 3, indiaman: 3, steamship: 3, shipOfTheLine: 3, carrack: 2, fluyte: 2, clipper: 2, galleon: 2 };
  for (const [kind, n] of Object.entries(table)) assert.equal(catchOf(one(kind as ShipKind)), n, kind);
  assert.equal(catchOf(one('sloop', 2), 100, true), 4);
  assert.equal(catchOf(one('frigate', 3), 100, true), 7); // 15 пополам — 7, а не 3 × 2
});

test('Щ37: поймано груз × улов / (улов + охрана), но не больше улова; таблица раздела 6', () => {
  // Без правил хода: везут 6 двумя каракками, охрана 4; потом к ней 2 шлюпа.
  assert.deepEqual([caughtOf(6, 4, 4), caughtOf(6, 4, 12), caughtOf(60, 4, 0), caughtOf(6, 0, 0)], [3, 1, 4, 0]);
  const rows: [ShipKind, number, boolean, number, number][] = [['sloop', 1, false, 3, 1], ['sloop', 2, false, 4, 2], ['galleon', 2, false, 3, 1], ['frigate', 3, false, 4, 3], ['sloop', 2, true, 3, 1]];
  for (const [kind, n, patrol, alone, guarded] of rows) {
    const caught = (...more: Squad[]): number => sum(play(world([home(), ...more, hunt(kind, n, patrol ? { mission: 'patrol' } : {})], { ports: [] }), [buy(6)]).caught);
    assert.equal(caught(), alone, `${kind} ${n}`);
    assert.equal(caught(home('sloop', 2)), guarded, `${kind} ${n} против охраны`);
  }
});

test('Щ37: охраняет домашний флот; кто в этот ход вышел или вернулся, не охраняет', () => {
  const caught = (guards: Partial<Squad>, orders: (game: Game) => Order[] = () => []): number => {
    const game = world([home(), { owner: F, kind: 'sloop', n: 2, ...guards }, hunt('sloop', 2, { courage: 'careful' })], { ports: [] });
    return sum(play(game, [buy(6), ...orders(game)]).caught);
  };
  const sloops = ['france-sloop-1', 'france-sloop-2'];
  assert.equal(caught({}), 2); // дома
  assert.equal(caught({ at: 3 }), 4); // в море
  assert.equal(caught({}, (game) => [sail(game, sloops, 4, F)]), 4); // вышли
  assert.equal(caught({ at: 3 }, (game) => [sail(game, sloops, 'home', F)]), 4); // вернулись
});

test('Щ38: добычи — сколько влезет в трюмы охотника, она приходит на его склад в поступлении; остальное пропадает', () => {
  const orders = [buy(6)];
  const run = (kind: ShipKind, n: number) => {
    const { caught, after, events } = play(world([home(), hunt(kind, n)], { ports: [] }), orders);
    assert.deepEqual([shelf(after, E).coal, shelf(after, F).coal], [caught[0]!.prize.coal ?? 0, 6 - caught[0]!.goods.coal!]);
    const types = events.map((e) => e.type);
    assert.ok(types.indexOf('navy/caught') < types.indexOf('stock/received'));
    return [caught[0]!.goods.coal, caught[0]!.prize.coal];
  };
  assert.deepEqual(run('sloop', 2), [4, 2]); // по трюму у шлюпа
  assert.deepEqual(run('galleon', 2), [3, 3]); // у галеонов двенадцать
  assert.deepEqual(run('raider', 1), [3, undefined]); // у рейдера трюмов нет
});

test('Щ39: ловят по единице по кругу между товарами, сначала перевозку; покупатель уже заплатил, продавец малой стране денег не получает', () => {
  // Из порта едет груз нескольких товаров, и ещё три угля куплены: пока перевозка не кончилась, уголь не трогают.
  const mixed = { ports: [FAR], levels: [[13, 9, 2], [12, 11, 2]] as [number, number, number][] };
  const some = play(world([home('steamship', 1), hunt('sloop', 1)], mixed), [buy(3)]).caught;
  assert.deepEqual(some.map((c) => c.kind), ['transport']);
  const counts = Object.values(some[0]!.goods);
  assert.ok(counts.length > 1 && Math.max(...counts) - Math.min(...counts) <= 1, 'по кругу');
  const all = play(world([home('steamship', 1), hunt('raider', 9)], mixed), [buy(3)]).caught;
  assert.deepEqual(all.map((c) => c.kind), ['transport', 'trade']);
  // Покупка: деньги ушли целиком, хотя доехало меньше.
  const money = (game: Game, orders: Order[], power = F) => shelf(play(game, orders).after, power).money;
  const both = (orders: Order[]) => [false, true].map((hunted) => money(world([home(), { owner: H, kind: 'carrack', n: 2 }, ...(hunted ? [hunt('sloop', 2)] : [])], { ports: [] }), orders));
  const [calm, raided] = both([buy(6)]);
  assert.equal(raided, calm);
  // Держава-продавец своё получает: везёт покупатель.
  const seller = [false, true].map((hunted) => money(world([home(), { owner: H, kind: 'carrack', n: 2 }, ...(hunted ? [hunt('sloop', 2)] : [])], { ports: [] }), [deal(F, { cloth: 6 }), deal(H, {}, { cloth: 6 })], H));
  assert.equal(seller[1], seller[0]);
  // Продажа малой стране: за пойманные единицы денег нет.
  const orders = [deal(F, {}, { cloth: 6 })];
  const sale = play(world([home(), hunt('sloop', 2)], { ports: [] }), orders);
  const { count, price } = said(sale.events, 'trade/deal')[0];
  assert.deepEqual([count, sum(sale.caught)], [6, 4]);
  const [full, cut] = both(orders);
  assert.equal(full! - cut!, 4 * price);
});

test('Щ40: у чьего порта поймали груз, того суда под огнём и отвечают; блокада бьёт дважды, дозор раз; груза нет — огня нет', () => {
  const ships = (game: Game, owner: string) => (game.state.modules.navy as { ships: { owner: string; damage: number }[] }).ships.filter((s) => s.owner === owner);
  const run = (kind: ShipKind, n: number, orders: Order[], more = {}) => play(world([home(), hunt(kind, n, more)], { ports: [] }), orders);
  const raided = run('galleon', 1, [buy(6)]);
  const [{ hunter, power, ships: hits }] = said(raided.events, 'navy/raided') as [Raided];
  assert.deepEqual([hunter, power, hits.map((h) => h.owner)], [E, F, [E, F, F]]);
  assert.deepEqual(ships(raided.after, F).map((s) => s.damage), hits.filter((h) => h.owner === F).map((h) => h.after));
  const hurt = ({ after }: ReturnType<typeof play>): number => ships(after, F).reduce((sum, s) => sum + s.damage, 0);
  assert.ok(hurt(raided) > hurt(run('galleon', 1, [buy(6)], { mission: 'patrol' })) && hurt(run('galleon', 1, [buy(6)], { mission: 'patrol' })) > 0);
  assert.ok(ships(raided.after, E)[0]!.damage > 0);
  // Сильный топит.
  const sunk = run('raider', 9, [buy(6)]);
  assert.deepEqual([ships(sunk.after, F).length, said(sunk.events, 'navy/lost').map((l) => l.reason)], [0, ['перехват', 'перехват']]);
  assert.deepEqual([said(run('galleon', 1, []).events, 'navy/raided'), hurt(run('galleon', 1, []))], [[], 0]);
});

test('Щ41: охотники ловят по очереди Б3, каждый из того, что осталось; уклонившийся и проигравший не ловят', () => {
  const two = play(world([home(), hunt('sloop', 1), hunt('sloop', 1, { owner: H })], { wars: [[E, F], [H, F]], ports: [] }), [buy(6)]).caught;
  assert.deepEqual(two.map((c) => c.hunter), turnOrder([...SIX], 1).filter((p) => p === E || p === H));
  assert.deepEqual(two.map((c) => total(c.goods)), [3, 1]); // 6 × 4 / 8, потом 3 × 4 / 8
  // Флот с разной смелостью — всё равно один охотник.
  const split = play(world([home(), hunt('sloop', 1), hunt('sloop', 1, { courage: 'bold' })], { ports: [] }), [buy(6)]).caught;
  assert.deepEqual(split.map((c) => total(c.goods)), [4]);
  // Шлюпы в дозоре уходят от галеонов Франции и в этот ход не ловят.
  const patrol: Squad = { owner: F, kind: 'galleon', n: 3, at: 2, mission: 'patrol' };
  const chased = world([home(), patrol, hunt('sloop', 2)], { ports: [] });
  const evaded = [...Array(200).keys()].map((seed) => play(chance(chased, seed), [buy(6)])).find(({ events }) => said(events, 'navy/evaded').length)!;
  assert.deepEqual([said(evaded.events, 'navy/evaded').length, evaded.caught], [1, []]);
  // Галеон не быстрее: принял бой, проиграл и не ловит; победитель остаётся на задании и ловит.
  const beaten = play(world([home(), patrol, hunt('galleon', 1)], { ports: [] }), [buy(6)]);
  assert.deepEqual([said(beaten.events, 'navy/battle')[0].winner, beaten.caught], [F, []]);
  const winner = play(world([home(), { owner: F, kind: 'fluyte', at: 2 }, hunt('galleon', 3, { mission: 'patrol' })], { ports: [] }), [buy(6)]);
  assert.deepEqual([said(winner.events, 'navy/battle')[0].winner, winner.caught.length], [E, 1]);
});

test('Щ41: улов у флота один на весь ход, даже если в его зону выходят порты двух врагов', () => {
  // Карта одной Португалии: в зону 3 выходят столица Франции и построенный порт Испании (7,3).
  const P = 'portugal';
  const S = 'spain';
  const hunted = (...foes: string[]): number[] => {
    const game = built(warring(stocked(trio(SAXONY), { [F]: { money: 9000 } }), ...foes.map((f): [string, string] => [P, f])), { ports: [[7, 3]] });
    const { caught } = play(squads(game, home(), { owner: S, kind: 'fluyte' }, { owner: P, kind: 'sloop', at: 3, mission: 'patrol' }), [buy(6)]);
    return foes.map((f) => sum(caught.filter((c) => c.power === f)));
  };
  assert.deepEqual([hunted(F), hunted(S)], [[2], [1]]);
  assert.deepEqual(hunted(F, S).reduce((a, b) => a + b), 2);
});

test('Щ50: «каперские компании» поднимают улов в полтора раза — и на охоте, и в охране', () => {
  const caught = (hunter: boolean, guard: boolean): number => {
    let game = world([home(), home('sloop', 1), hunt('sloop', 2)], { ports: [] });
    for (const [power, wise] of [[E, hunter], [F, guard]] as const) if (wise) game = studying(game, { known: ['privateeringCompanies'] }, power);
    return sum(play(game, [buy(6)]).caught);
  };
  assert.deepEqual([caught(false, false), caught(true, false), caught(false, true)], [3, 3, 2]); // 6 × 8/16, 6 × 12/20, 6 × 8/20
  const raised = (n: number, percent: number): number => catchOf(Array.from({ length: n }, (_, i) => ({ id: `${i}`, owner: E, kind: 'frigate' as const, damage: 0, points: 0 })), percent);
  assert.deepEqual([raised(1, 150), raised(2, 150)], [7, 15]); // вниз один раз на весь флот
});
