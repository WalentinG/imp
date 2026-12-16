// Корабли и трюмы: правила Щ1–Щ14, Щ49 свода «Флот», по одному тесту на правило. Часть 8а.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHIPS, SHIP_KINDS } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { holdsOf, type Holds } from '../src/modules/navy/api.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { built, duo, fleet, nav, patch, solo, turn } from './helpers.ts';
import { SIX } from './six.ts';
import { twelve } from './twelve.ts';

const P = 'portugal';
const order = (split: unknown): Order => ({ power: P, order: 'holds', split });
const said = <T>(game: Game, type: string, orders: Order[] = []): T[] => resolveTurn(game, orders).events.filter((e) => e.type === type).map((e) => e.data as T);

test('раздел 2: таблица на 12 кораблей, роды и цены по своду', () => {
  assert.equal(SHIP_KINDS.length, 12);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'merchant'), ['carrack', 'fluyte', 'trader', 'indiaman', 'clipper', 'steamship']);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'fast'), ['sloop', 'frigate', 'raider']);
  assert.deepEqual(SHIP_KINDS.filter((k) => SHIPS[k].class === 'battle'), ['galleon', 'shipOfTheLine', 'ironclad']);
  assert.deepEqual(SHIPS.shipOfTheLine.cost, { lumber: 14, bronze: 8, cloth: 4 });
  assert.deepEqual([SHIPS.carrack.holds, SHIPS.indiaman.holds, SHIPS.steamship.holds, SHIPS.raider.holds], [3, 8, 10, 0]);
});

test('Щ1: корабль принадлежит державе; имя — держава, вид и номер, у каждой державы свой счёт', () => {
  const ships = nav(duo()).ships;
  assert.deepEqual(ships.map((s) => s.id), ['portugal-carrack-1', 'portugal-carrack-2', 'spain-carrack-1', 'spain-carrack-2']);
  assert.deepEqual(ships[0], { id: 'portugal-carrack-1', owner: P, kind: 'carrack', damage: 0, points: 0 });
});

test('Щ2: держава начинает с двумя каракками, у малых стран кораблей нет; настройка navy.start меняет список', () => {
  assert.deepEqual(nav(solo()).ships.map((s) => s.kind), ['carrack', 'carrack']);
  const map = nav(twelve()).ships; // шесть держав и шесть малых стран на карте
  assert.equal(map.length, 12);
  assert.deepEqual([...new Set(map.map((s) => s.owner))], [...SIX]);
  assert.deepEqual(nav(duo({ navy: { start: ['galleon'] } })).ships.map((s) => s.id), ['portugal-galleon-1', 'spain-galleon-1']);
  assert.deepEqual(nav(solo({ navy: { start: [] } })).ships, []);
  assert.throws(() => solo({ navy: { start: ['raft'] } }), /нет корабля raft/);
});

test('Щ12: трюмы державы — сумма трюмов её кораблей; приказ holds не раздаёт больше', () => {
  assert.equal(holdsOf(nav(solo()), P), 6);
  assert.equal(holdsOf(nav(solo(fleet(9))), P), 9);
  assert.equal(holdsOf(nav(solo({ navy: { start: ['indiaman', 'sloop'] } })), P), 9);
  assert.deepEqual(said<Holds>(solo(), 'navy/holds'), [{ power: P, holds: 6 }]);
  assert.equal(validate(solo(), order({ grain: 3, fish: 3 })).ok, true);
  assert.deepEqual(validate(solo(), order({ grain: 4, fish: 3 })), { ok: false, reason: 'трюмов всего 6, а роздано 7' });
  assert.equal(validate(solo(), order({ gold: 1 })).ok, false);
  assert.equal(said<Shipment>(built(solo(fleet(0)), { ports: [[1, 4]], levels: [[1, 4, 1]] }), 'transport/shipped')[0]!.holdsUsed, 0);
});

test('Щ14: трюмов стало меньше, чем роздано, — деление урезается с конца порядка товаров', () => {
  const port = { ports: [[1, 4]] as [number, number][], levels: [[1, 4, 1], [2, 4, 1], [1, 5, 2]] as [number, number, number][] };
  const game = turn(built(solo(fleet(3)), port), [order({ wool: 2, timber: 1 })]);
  assert.deepEqual(said<Shipment>(game, 'transport/shipped')[0]!.byWater, { wool: 2, timber: 1 });
  // Остался один трюм: сперва уходит древесина, потом лишняя шерсть.
  const smaller = patch(game, 'navy', { ships: [{ id: 'portugal-sloop-1', owner: P, kind: 'sloop', damage: 0, points: 0 }] });
  assert.deepEqual(said<Shipment>(smaller, 'transport/shipped')[0]!.byWater, { wool: 1 });
  assert.equal(said<Shipment>(smaller, 'transport/shipped')[0]!.holdsUsed, 1);
});
