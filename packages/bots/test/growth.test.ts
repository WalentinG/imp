// Рост: свод «Соперники», Ъ55–Ъ57.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game } from '@imp/rules';
import { bot } from '../src/index.ts';
import { fedBy, young } from '../src/bot/growth.ts';
import { regiment, ship } from '../src/bot/muster.ts';
import { homePort } from '../src/bot/port.ts';
import { NO_PORT_TERRAIN } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { eatersOf, homeOf, pol } from '../src/bot/parts.ts';
import { goodAt } from '../src/bot/prospect.ts';
import { foodIncome, works } from '../src/bot/works.ts';
import { PLAIN } from '../src/index.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const US = 'france';
const base = MAPS.neighbours(1);
const PLENTY = { lumber: 20, castIron: 20, cloth: 20, bronze: 20 };
function peopled(peasants: number, goods: object, game = base): Game {
  const { workers } = game.state.modules.industry as { workers: Record<string, { peasant: object }> };
  return withStock(patch(game, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { total: peasants, sick: 0 } } } }), US, goods);
}

test('Ъ55: едоков бот набирает и по запасу: его хватит на двадцать ходов', () => {
  const gap = foodIncome(base, US) - eatersOf(base, US);
  const room = (grain: number): number => fedBy(withStock(base, US, { grain, meat: 0, fish: 0 }), US);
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
  const fed = { ...PLENTY, grain: 400 };
  const armed = (peasants: number, n: number): Game => withArmy(peopled(peasants, fed), troops(US, homeOf(base, US), n));
  assert.deepEqual([young(armed(7, 0), US), young(armed(8, 0), US)], [true, false]);
  assert.ok(regiment(armed(6, 2), US));
  assert.equal(regiment(armed(6, 3), US), null);
  assert.ok(regiment(armed(9, 6), US));
  // На `islands` остров строит корабли сразу: без них ему не воевать; здесь моря до соперников нет вовсе.
  assert.equal(ship(armed(6, 0), US, 0, PLAIN).build, null);
});

test('Ъ66: пока держава мала, остров строит купцов; боевой корабль ему — с пяти рабочих (Ъ140)', () => {
  const isle = withScience(MAPS.islands(1), US, 'navigation');
  const fleet = (peasants: number, carracks: number): ReturnType<typeof ship> => {
    const ships = Array.from({ length: carracks }, (_, i) => ({ id: `${US}-carrack-${i}`, owner: US, kind: 'carrack', damage: 0, points: 0 }));
    return ship(patch(peopled(peasants, { ...PLENTY, grain: 400 }, isle), 'navy', { ships }), US, 0, PLAIN);
  };
  assert.equal(fleet(4, PLAIN.merchants - 1).build, 'carrack');
  assert.deepEqual(fleet(4, PLAIN.merchants), { build: null, goal: {} });
  assert.equal(fleet(5, PLAIN.merchants).build, 'sloop');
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

test('Г21, Ъ56: порт бот ставит только там, где его примут: река рядом даёт рыбу, но берега не заменяет', () => {
  const isle = peopled(9, PLENTY, MAPS.islands(1));
  const id = `${US}-engineer-1`;
  const { units } = isle.state.modules.civilians as { units: Unit[] };
  const { cells } = isle.board;
  // Сухая клетка острова, вокруг неё реки: рыбы больше, чем где-либо, а строить порт нельзя.
  const dry = cells.find((c) => pol(isle).owners[c.province] === US && c.id !== units.find((u) => u.id === id)!.cell && !c.river && !NO_PORT_TERRAIN.includes(c.code) && c.neighbors.length === 6 && c.neighbors.every((n) => !cells[n]!.terrain!.water))!;
  const wet = { ...isle, board: { ...isle.board, cells: cells.map((c) => (dry.neighbors.includes(c.id) ? { ...c, river: true } : c)) } } as Game;
  const there = patch(wet, 'civilians', { units: units.map((u) => (u.id === id ? { ...u, cell: dry.id } : u)) });
  assert.equal(validate(there, { power: US, order: 'port', unit: id }).ok, false);
  const [order] = homePort(there, US, { ...units.find((u) => u.id === id)!, cell: dry.id });
  assert.ok(order && validate(there, order).ok && order.order === 'move', 'идёт туда, где есть берег');
});

/** Что поднимет строитель, когда дороги ведут ко всей земле, а клеток первого уровня у каждого сырья — сколько в `levels`. */
function raises(peasants: number, hungry: boolean, levels: Readonly<Record<string, number>>): string | null {
  const game = peopled(peasants, PLENTY);
  const { cells } = game.board;
  const own = cells.filter((c) => pol(game).owners[c.province] === US && !c.terrain!.water);
  const roads = own.flatMap((c) => c.neighbors.filter((n) => n > c.id && own.some((o) => o.id === n)).map((n) => [c.id, n]));
  const { deposits } = game.state.modules.civilians as { deposits: Record<number, string> };
  const seen = patch(game, 'civilians', { roads, surveys: { [US]: Object.fromEntries(own.map((c) => [c.id, deposits[c.id] ?? null])) } });
  const raised = Object.entries(levels).flatMap(([good, n]) => {
    const found = own.filter((c) => goodAt(seen, US, c.id) === good).slice(0, n);
    assert.equal(found.length, n, `клеток «${good}» на карте мало`);
    return found.map((c) => [c.id, 1]);
  });
  const order = works(patch(seen, 'civilians', { levels: Object.fromEntries(raised) }), US, hungry).find((o) => o.order === 'improve')!;
  return goodAt(seen, US, cells.find((c) => c.x === order.x && c.y === order.y)!.id);
}

test('Ъ69: пока держава мала и еда впритык, после первого леса и железа на чугун строитель поднимает еду, а не следующие', () => {
  assert.ok(['iron', 'timber'].includes(raises(5, true, {})!));
  // Ъ113: чугуна на складе не больше, чем досок, — железа нужно два.
  assert.equal(raises(5, true, { iron: 1, timber: 1 }), 'iron');
  assert.ok(['grain', 'meat'].includes(raises(5, true, { iron: 2, timber: 1 })!));
  assert.ok(['iron', 'timber'].includes(raises(9, true, { iron: 2, timber: 1 })!));
});

test('Ъ69: своя шерсть — раньше третьего железа и леса', () => {
  assert.equal(raises(5, false, { iron: 4, timber: 2 }), 'wool');
});
