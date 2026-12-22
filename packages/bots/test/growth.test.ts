// Рост: свод «Соперники», Ъ55–Ъ57.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game } from '@imp/rules';
import { bot } from '../src/index.ts';
import { foodRoom, young } from '../src/bot/growth.ts';
import { regiment, ship } from '../src/bot/muster.ts';
import { homePort } from '../src/bot/port.ts';
import type { Unit } from '@imp/rules/modules/civilians';
import { eatersOf, homeOf } from '../src/bot/parts.ts';
import { foodIncome } from '../src/bot/works.ts';
import { PLAIN } from '../src/index.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withStock } from './state.ts';

const US = 'france';
const base = MAPS.neighbours(1);
const PLENTY = { lumber: 20, castIron: 20, cloth: 20, bronze: 20 };
function peopled(peasants: number, goods: object, game = base): Game {
  const { workers } = game.state.modules.industry as { workers: Record<string, { peasant: object }> };
  return withStock(patch(game, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { total: peasants, sick: 0 } } } }), US, goods);
}

test('Ъ55: едоков бот набирает и по запасу: его хватит на двадцать ходов', () => {
  const gap = foodIncome(base, US) - eatersOf(base, US);
  const room = (grain: number): number => foodRoom(withStock(base, US, { grain, meat: 0, fish: 0 }), US);
  assert.deepEqual([room(0), room(19), room(20), room(80)], [gap, gap, gap + 1, gap + 4]);
});

test('Ъ56: строитель и старатель берутся за работу сразу, без хода на дорогу', () => {
  // Первую клетку строитель находит, когда к ней подошла дорога.
  let game = base;
  while (game.state.turn < 10 && !bot(game, US).some((o) => o.order === 'improve')) game = resolveTurn(game, bot(game, US)).game;
  const orders = bot(game, US);
  for (const kind of ['builder', 'explorer']) assert.notEqual(orders.find((o) => o.unit === `${US}-${kind}-1`)?.order, 'move', kind);
  const [improve] = orders.filter((o) => o.order === 'improve');
  assert.ok(improve && typeof improve.x === 'number' && validate(game, improve).ok);
});

test('Ъ57: пока держава мала, полк — на двух рабочих, корабль — после двенадцати', () => {
  const fed = { ...PLENTY, grain: 200 };
  const armed = (peasants: number, n: number): Game => withArmy(peopled(peasants, fed), troops(US, homeOf(base, US), n));
  assert.deepEqual([young(armed(7, 0), US), young(armed(8, 0), US)], [true, false]);
  assert.ok(regiment(armed(6, 3), US));
  assert.equal(regiment(armed(6, 4), US), null);
  assert.ok(regiment(armed(9, 6), US));
  // На `islands` остров строит корабли сразу: без них ему не воевать; здесь моря до соперников нет вовсе.
  assert.equal(ship(armed(6, 0), US, 0, PLAIN).build, null);
});

test('Ъ56: порт ради рыбы ставит только выросший остров', () => {
  const isle = MAPS.islands(1);
  const engineer = (game: Game) => (game.state.modules.civilians as { units: Unit[] }).units.find((u) => u.id === `${US}-engineer-1`)!;
  const port = (game: Game): string | undefined => homePort(game, US, engineer(game))[0]?.order;
  assert.ok(port(peopled(9, PLENTY, isle)));
  assert.equal(port(peopled(7, PLENTY, isle)), undefined);
  assert.equal(port(peopled(9, { ...PLENTY, castIron: 4 }, isle)), undefined);
  assert.equal(port(peopled(9, PLENTY)), undefined, 'материк');
});
