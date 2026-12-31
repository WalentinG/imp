// Война с моря: свод «Соперники», Ъ97–Ъ100. Карта островов: у Англии области 1–3 (столица 3), у Франции 4–6 (столица 6).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { PLAIN, bot } from '../src/index.ts';
import { armyOf } from '../src/bot/force.ts';
import { homeOf, pol } from '../src/bot/parts.ts';
import { landings } from '../src/bot/sea.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy } from './state.ts';

const [FOE, US] = ['england', 'france'] as const;
const start = MAPS.islands(1);
const base = patch({ ...start, state: { ...start.state, turn: 30 } }, 'diplomacy', { wars: [[US, FOE]] });
const ship = (n: number, to?: number, kind = 'landing') => ({ id: `${US}-carrack-${n}`, owner: US, kind: 'carrack', damage: 0, points: 0, ...(to === undefined ? {} : { at: shoreOf(base, to)!, mission: { kind, courage: 'normal', ...(kind === 'landing' ? { to } : {}) } }) });
/** Войско Англии стоит в области 2: берега 1 и 3, оба у одной зоны, пусты. */
const scene = (ours: number, theirs: number, ...ships: object[]): Game => patch(withArmy(base, troops(US, 6, ours, 'culverin'), troops(FOE, 2, theirs, 'musketeers')), 'navy', { ships });
const plans = (game: Game) => landings(game, US, [FOE], armyOf(game, US));
const tasks = (orders: readonly Order[]): unknown[] => orders.filter((o) => o.order === 'mission' && o.kind === 'landing').map((o) => o.to).sort();

test('Ъ97: высадка верная, когда побьёт и всё войско врага, стянутое к берегу; малая страна полков не двигает', () => {
  const at = (theirs: number) => plans(scene(6, theirs, ship(1), ship(2))).find((p) => p.to === 1)!;
  assert.deepEqual([at(1).sure, at(9).sure], [true, false]);
  assert.ok(at(1).enough >= at(9).enough, 'неверной хватает тех, кто побьёт стоящих сейчас');
});

test('Ъ98: из берегов первый — где флот уже встал, потом где ценность на ход пути больше', () => {
  for (const to of [1, 3]) assert.equal(plans(scene(6, 9, ship(1, to), ship(2, to)))[0]!.to, to);
  // Области 1 и 3 у одной зоны: столица врага раньше.
  const order = plans(scene(9, 9, ship(1), ship(2), ship(3), ship(4))).map((p) => p.to);
  assert.ok(order.includes(1) && order.indexOf(homeOf(base, FOE)) < order.indexOf(1));
});

test('Ъ99: победа неверная — грозят разным берегам одной зоны; отбитый флот ждёт у берега, пока полки ранены', () => {
  const near = [1, 2, 3, 4].map((n) => ship(n, 1, 'anchor'));
  const orders = bot(scene(12, 14, ...near), US, PLAIN);
  assert.deepEqual(tasks(orders), [1, 3]);
  const hurt = scene(0, 9, ship(1, 1), ship(2, 1));
  assert.deepEqual(bot(hurt, US, PLAIN).filter((o) => o.order === 'sail'), []);
});

test('Ъ100: пока у врага есть куда высадиться, за ничьей землёй не плывут', () => {
  // Область 10 (Португалия) ничья, и флот уже у её берега.
  const { 10: _, ...owners } = pol(base).owners;
  const war = patch(scene(9, 9, ship(1, 10, 'anchor'), ship(2, 10, 'anchor'), ship(3, 10, 'anchor')), 'politics', { owners });
  const calm = patch(war, 'diplomacy', { wars: [] });
  assert.deepEqual(tasks(bot(calm, US, PLAIN)), [10]);
  assert.ok(landings(war, US, [FOE], armyOf(war, US)).length > 0);
  assert.deepEqual(tasks(bot(war, US, PLAIN)), []);
  assert.ok(bot(war, US, PLAIN).some((o) => o.order === 'sail' && o.to !== 'home'), 'уходят к берегу врага');
});
