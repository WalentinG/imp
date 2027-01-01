// Цена завоевания: свод «Соперники», Ъ78–Ъ80. Карта border: у первой державы области 1–3 (столица 3), у второй 4–6, у третьей 7–9; islands — то же на островах.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game, type Order } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { PLAIN, bot } from '../src/index.ts';
import { conqueror, squeezes, tied } from '../src/bot/rear.ts';
import { homeOf } from '../src/bot/parts.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy } from './state.ts';

const [WEST, US, FOE] = ['england', 'france', 'holland'] as const;
const owned = (game: Game, land: Record<number, string>): Game => patch(game, 'politics', { owners: { ...(game.state.modules.politics as { owners: object }).owners, ...land } });
const fighting = (game: Game, ...wars: [string, string][]): Game => patch(game, 'diplomacy', { wars });
const decide = (game: Game, power: string, since = 1): Order[] => {
  const orders = bot(game, power, { ...PLAIN, since });
  for (const o of orders) assert.ok(validate(game, o).ok, JSON.stringify(o));
  return orders;
};
const told = (orders: readonly Order[], order: string): unknown[] => orders.filter((o) => o.order === order).map((o) => o.to);

test('Ъ78: свою потерянную область отбивают, даже когда у врага полков больше, — если рядом с ней его мало', () => {
  const lost = fighting(owned(MAPS.border(1), { 4: WEST, 5: WEST }), [WEST, US]);
  const attacks = (near: number, far: number): unknown[] => told(decide(withArmy(lost, troops(WEST, 4, 1), troops(WEST, 5, near, 'musketeers'), troops(WEST, 1, far, 'musketeers'), troops(US, 6, 6, 'musketeers'), troops(US, 6, 3, 'culverin')), US), 'attack');
  assert.ok(attacks(0, 14).includes(4), 'войско врага далеко');
  assert.ok(!attacks(14, 0).includes(4), 'войско врага рядом: не удержать');
});

test('Ъ79: завоеватель — кто воюет и держит больше, чем на старте; его занятые полки против нас не в счёт', () => {
  const game = withArmy(owned(MAPS.border(1), { 10: FOE }), troops(WEST, 3, 12), troops(US, 6, 5, 'musketeers'), troops(US, 6, 2, 'culverin'), troops(FOE, 7, 7), troops('portugal', 12, 5));
  const war = fighting(game, [FOE, 'portugal']);
  assert.deepEqual([conqueror(game, FOE), conqueror(war, FOE), conqueror(war, 'portugal')], [false, true, false]);
  assert.deepEqual([tied(game, US, FOE), tied(war, US, FOE)], [0, 5]);
  // Полков поровну, по семь: одни не идём, а пока пятеро бьют его с другой стороны — идём, и раньше своего срока.
  const late = (g: Game): Game => ({ ...g, state: { ...g.state, turn: 25 } });
  assert.deepEqual([told(decide(late(game), US, 50), 'war'), told(decide(late(war), US, 50), 'war')], [[], [FOE]]);
});

test('Ъ150: ради блокады воюют только с уловом в два шлюпа; одним запирают столицу врага, с которым уже война', () => {
  const ship = (n: number) => ({ id: `${WEST}-sloop-${n}`, owner: WEST, kind: 'sloop' as ShipKind, damage: 0, points: 0 });
  const sea = (n: number): Game => patch(fighting(withArmy(MAPS.islands(1), troops(WEST, 3, 4), troops(US, 6, 12)), [US, WEST]), 'navy', { ships: [...[1, 2].slice(0, n).map(ship), ...[1, 2].map((i) => ({ id: `${US}-carrack-${i}`, owner: US, kind: 'carrack', damage: 0, points: 0 }))] }); // в порту есть что ловить (Ъ188)
  assert.deepEqual([squeezes(sea(1), WEST, US), squeezes(sea(2), WEST, US)], [false, true]);
  assert.ok(decide(sea(1), WEST).some((o) => o.order === 'sail'), 'вышел запирать');
});

test('Ъ80: боевые корабли без десанта запирают столицу врага, у которого флот слабее', () => {
  const ship = (owner: string, kind: ShipKind, n: number) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage: 0, points: 0 });
  const sea = (...ships: object[]): Game => patch(fighting(withArmy(MAPS.islands(1), troops(WEST, 3, 4), troops(US, 6, 12)), [US, WEST]), 'navy', { ships });
  const strong = sea(ship(WEST, 'sloop', 1), ship(WEST, 'sloop', 2), ship(US, 'sloop', 1), ship(US, 'carrack', 1));
  const weak = sea(ship(WEST, 'sloop', 1), ship(US, 'galleon', 1), ship(US, 'galleon', 2));
  assert.deepEqual([squeezes(strong, WEST, US), squeezes(weak, WEST, US)], [true, false]);
  // Идёт к порту, а придя, ставит блокаду.
  assert.ok(decide(strong, WEST).some((o) => o.order === 'sail'), 'вышли в море');
  const at = shoreOf(strong, homeOf(strong, US))!;
  const there = sea({ ...ship(WEST, 'sloop', 1), at, mission: { kind: 'anchor', courage: 'normal' } }, ship(US, 'carrack', 1));
  assert.deepEqual(decide(there, WEST).filter((o) => o.order === 'mission').map((o) => o.kind), ['blockade']);
});
