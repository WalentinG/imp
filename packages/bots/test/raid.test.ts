// Ответ на высадку у своих берегов: свод «Соперники», Ъ73–Ъ75. Карта островов: у первой державы области 1–3 (столица 3), у второй 4–6 (столица 6).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy, validate, type Game, type Order } from '@imp/rules';
import type { ShipKind } from '@imp/rules/content';
import { bot } from '../src/index.ts';
import { doomed } from '../src/bot/empire.ts';
import { risks, wins } from '../src/bot/force.ts';
import { garrison } from '../src/bot/garrison.ts';
import { sortie } from '../src/bot/sortie.ts';
import { raidsOn, reach, shoreOf } from '../src/bot/threat.ts';
import { homeOf, shipsOf } from '../src/bot/parts.ts';
import { MAPS } from '../tournament/maps.ts';
import { newWorld } from '../../rules/test/newWorld.ts';
import { patch, troops, withArmy } from './state.ts';

const US = 'england';
const FOE = 'france';
const HOME = 3;
const base = patch(MAPS.islands(1), 'diplomacy', { wars: [[FOE, US]] });
const ship = (owner: string, kind: ShipKind, n: number, to?: number) => ({ id: `${owner}-${kind}-${n}`, owner, kind, damage: 0, points: 0, ...(to === undefined ? {} : { at: shoreOf(base, to)!, mission: { kind: 'landing', courage: 'normal', to } }) });
/** Десант врага в области 6: пикинёры с кулевриной — без пушек стену не взять (Ч9), а на корабль первыми идут полки с огнём. */
const raiders = (n: number, guns = 1) => [...troops(FOE, 6, n - guns, 'pikemen'), ...troops(FOE, 6, guns, 'culverin')];
const afloat = (game: Game, ...ships: object[]): Game => patch(game, 'navy', { ships });
const at = (orders: readonly Order[], to: number): string[] => orders.filter((o) => o.order === 'march' && o.to === to).flatMap((o) => o.regiments as string[]);
const decide = (game: Game): Order[] => {
  const orders = bot(seenBy(game, US), US);
  for (const o of orders) assert.ok(validate(game, o).ok, JSON.stringify(o));
  return orders;
};

test('Ъ73: угроза с моря в этот ход — только корабли с высадкой, и у земли колонии тоже; худший случай — сильнейшие из портов', () => {
  const army = withArmy(base, troops(US, HOME, 6), raiders(6), troops(FOE, 6, 4, 'levies'), troops(FOE, 5, 3, 'arquebusiers'));
  const landing = ship(FOE, 'carrack', 1, 1);
  const moored = { ...landing, mission: { kind: 'anchor', courage: 'normal' } };
  const seen = seenBy(afloat(army, landing), US);
  assert.deepEqual(raidsOn(seen, US, [FOE]).map((r) => [r.to, r.ships.length]), [[1, 1]]);
  // В области 5 порта нет: оттуда не плывут.
  assert.deepEqual(new Set(reach(seen, FOE, 1).map((r) => `${r.kind} ${r.province}`)), new Set(['pikemen 6', 'culverin 6']));
  assert.equal(reach(afloat(army, moored), FOE, 1).length, 0);
  assert.deepEqual(raidsOn(seen, US, []), [], 'войны нет');
  // Область колонии: хозяин видит высадку и посылает туда полки.
  const world = newWorld(3);
  const { owners, colonies } = world.state.modules.politics as { owners: Record<number, string>; colonies: object };
  const land = Number(Object.keys(owners).find((p) => owners[Number(p)] === 'aztec' && shoreOf(world, Number(p)) !== null));
  const held = withArmy(patch(world, 'diplomacy', { wars: [[FOE, US]] }), troops(US, homeOf(world, US), 12), troops(FOE, homeOf(world, FOE), 4));
  const known = patch(held, 'civilians', { seen: { ...(held.state.modules.civilians as { seen: object }).seen, [US]: world.board.cells.map((c) => c.id) } });
  const colony = patch(patch(known, 'politics', { colonies: { ...colonies, aztec: US } }), 'navy', { ships: [{ ...ship(FOE, 'carrack', 1), at: shoreOf(world, land), mission: { kind: 'landing', courage: 'normal', to: land } }] });
  assert.deepEqual(raidsOn(colony, US, [FOE]).map((r) => r.to), [land]);
  assert.ok(at(decide(colony), land).length > 0, 'гарнизон колонии');
  // Флот у столицы без высадки ударит не в этот ход, но полки пора нанимать.
  const game = withArmy(base, troops(US, HOME, 1), raiders(9, 3));
  const near = [1, 2, 3].map((n) => ({ ...ship(FOE, 'carrack', n, HOME), mission: { kind: 'anchor', courage: 'normal' } }));
  assert.equal(doomed(afloat(game, ...near), US), true);
  assert.equal(doomed(afloat(game), US), false);
});

test('Ъ74: область с высадкой держат с запасом на случай, столицу — первой; не удержать — полков не шлют', () => {
  const foes = raiders(6);
  const own = troops(US, HOME, 14);
  const game = afloat(withArmy(base, own, foes), ship(FOE, 'carrack', 1, 1));
  const sent = at(decide(game), 1);
  const guard = own.filter((r) => sent.includes(r.id));
  assert.ok(guard.length > 0);
  assert.ok(!risks(game, reach(game, FOE, 1), guard, 1), 'с запасом');
  assert.ok(risks(game, reach(game, FOE, 1), guard.slice(1), 1), 'без лишних');
  // Враг с запасом сильнее, чем в среднем бою.
  assert.ok(own.some((_, n) => risks(game, foes, own.slice(0, n), 1) && !wins(game, foes, own.slice(0, n), 1)));
  // Высадка и у столицы: сперва она.
  const both = afloat(withArmy(base, troops(US, 2, 5), foes), ship(FOE, 'carrack', 1, 1), ship(FOE, 'carrack', 2, HOME));
  assert.equal([...garrison(both, US, [FOE], troops(US, 2, 5), [HOME, 1]).keys()][0], HOME);
  // Один полк области не удержит.
  const weak = afloat(withArmy(base, troops(US, HOME, 1), foes), ship(FOE, 'carrack', 1, 1), ship(FOE, 'carrack', 2, 1));
  assert.deepEqual(at(decide(weak), 1), []);
});

test('Ъ75: флот нападает на высадку, если в полтора раза мощнее; столицу при этом держат и полки', () => {
  const army = withArmy(base, troops(US, HOME, 14), raiders(6));
  const ours = (n: number, kind: ShipKind = 'galleon') => Array.from({ length: n }, (_, i) => ship(US, kind, i + 1));
  const plan = (game: Game) => sortie(game, US, [FOE], raidsOn(game, US, [FOE]), shipsOf(game, US));
  const strong = afloat(army, ship(FOE, 'carrack', 1, 1), ...ours(3));
  assert.equal(plan(strong).beaten.length, 1);
  assert.ok(plan(strong).ships.length < 3, 'не больше, чем нужно');
  const orders = decide(strong);
  const gone = orders.filter((o) => o.order === 'sail').flatMap((o) => o.ships as string[]);
  assert.ok(plan(strong).ships.every((s) => gone.includes(s.id)));
  assert.deepEqual(at(orders, 1), [], 'полки там не нужны');
  // Равный флот не рискует: область держат полки.
  const even = afloat(army, ship(FOE, 'carrack', 1, 1), ...ours(1, 'carrack'));
  assert.equal(plan(even).orders.length, 0);
  assert.ok(at(decide(even), 1).length > 0);
  // Столица: и флот, и гарнизон.
  const capital = afloat(withArmy(base, troops(US, 1, 14), raiders(6)), ship(FOE, 'carrack', 1, HOME), ...ours(3));
  assert.equal(plan(capital).beaten.length, 1);
  assert.ok(at(decide(capital), HOME).length > 0);
});
