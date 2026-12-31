// Стройка не встаёт: свод «Соперники», Ъ180–Ъ183 — общая клетка, железная яма, домашние отряды, ожидание чугуна.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, UNIT_COST, type Bundle, type Good, type RegimentKind } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { cellsOf } from '@imp/rules/modules/politics';
import { newWorld } from '../../rules/test/newWorld.ts';
import { bot } from '../src/index.ts';
import { develop } from '../src/bot/crew.ts';
import { economy } from '../src/bot/economy.ts';
import { abroad } from '../src/bot/estates.ts';
import { hands } from '../src/bot/hands.ts';
import { WAYOUT, income, lifeline, sealed, stranded, supplier } from '../src/bot/iron.ts';
import { civ, foreman, outlands, pol, shipsOf } from '../src/bot/parts.ts';
import { goodAt } from '../src/bot/prospect.ts';
import { works } from '../src/bot/works.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, withStock } from './state.ts';

const US = 'france';
const base = MAPS.neighbours(1);
const own = cellsOf(base.board, pol(base), US).filter((c) => !base.board.cells[c]!.terrain!.water);
const at = (game: Game, order: Order): number => game.board.cells.find((c) => c.x === order.x && c.y === order.y)!.id;

/** Вся своя руда — `ore` и разведана; дорог и рудников нет. */
function mined(ore: Good | null, goods: object): Game {
  const surveys = Object.fromEntries(own.filter((c) => base.board.cells[c]!.terrain!.needsSurvey).map((c) => [c, ore]));
  return withStock(patch(base, 'civilians', { surveys: { ...civ(base).surveys, [US]: surveys }, levels: {}, roads: [] }), US, goods);
}
const withUnits = (game: Game, units: readonly Unit[]): Game => patch(game, 'civilians', { units: [...civ(game).units.filter((u) => u.power !== US), ...units] });
const crew = (kind: Unit['kind'], n: number, cell: number, power: PowerId = US): Unit => ({ id: `${power}-${kind}-${n}`, power, kind, cell, asleep: false }) as Unit;

test('Ъ180: инженер идёт на начало дороги, даже если там стоит строитель', () => {
  const game = mined('iron', { lumber: 10, castIron: 10 });
  const engineer = foreman(game, US, 'engineer')!;
  const away = own.find((c) => c !== engineer.cell && !works(withUnits(game, [crew('engineer', 1, c)]), US, true).some((o) => o.order === 'road'))!;
  const go = works(withUnits(game, [crew('engineer', 1, away)]), US, true).find((o) => o.unit === engineer.id)!;
  assert.equal(go.order, 'move');
  const start = at(game, go);
  const shared = works(withUnits(game, [crew('engineer', 1, away), crew('builder', 1, start)]), US, true);
  assert.deepEqual(shared.find((o) => o.unit === engineer.id), go);
});

test('Ъ181: без своего железа последний чугун ждёт дороги к нему, а железо и чугун покупают первыми', () => {
  const game = mined('iron', { lumber: 10, castIron: 1, iron: 0, cloth: 8, money: 900 });
  assert.equal(income(game, US, 'iron'), 0);
  assert.ok(stranded(game, US));
  assert.equal(sealed(game, US), WAYOUT);
  assert.deepEqual(lifeline(game, US), { iron: 4, castIron: 2 });
  const { bids } = economy(game, US, 0, {}).find((o) => o.order === 'trade') as unknown as { bids: Record<string, number> };
  assert.equal(Object.keys(bids)[0], 'iron');
  // Чугуна как раз на выход: поле и каракка его не берут, дорога к железу — берёт.
  const saved = withStock(game, US, { castIron: WAYOUT });
  assert.ok(works(saved, US, true).filter((o) => o.order === 'improve').every((o) => goodAt(saved, US, at(saved, o)) === 'iron' || saved.board.cells[at(saved, o)]!.terrain!.resource === null));
  const spends = (o: Order): boolean => o.order === 'build' || (o.order === 'enlist' && !!(REGIMENTS[o.kind as RegimentKind].cost as Bundle).castIron);
  assert.ok(!bot(saved, US).some(spends));
  assert.equal(sealed(mined(null, {}), US), 1, 'вести дорогу не к чему — один, про запас');
  assert.equal(supplier(game, US)?.id, shipsOf(game, US).find((s) => s.at === undefined)?.id);
  assert.equal(supplier(withStock(game, US, { castIron: 9 }), US), undefined);
});

test('Ъ182: погиб первый инженер — дома работает следующий, не осталось никого — нанимают нового', () => {
  const rich = mined('iron', { lumber: 10, castIron: 10, paper: 10, money: 2000 });
  const home = foreman(rich, US, 'engineer')!.cell;
  const second = withUnits(rich, [crew('builder', 1, home), crew('engineer', 2, home)]);
  assert.equal(foreman(second, US, 'engineer')!.id, `${US}-engineer-2`);
  assert.deepEqual(abroad(second, US, 'engineer'), []);
  assert.ok(works(second, US, true).some((o) => o.unit === `${US}-engineer-2`));
  assert.deepEqual(hands(withUnits(rich, [crew('builder', 1, home)]), US).orders, [{ power: US, order: 'hire', kind: 'engineer' }]);
  assert.deepEqual(hands(withUnits(withStock(rich, US, { paper: 0 }), [crew('builder', 1, home)]), US).goal, { paper: UNIT_COST.paper });
});

test('Ъ183: второй инженер ждёт чугуна на месте стройки, а не ходит к форту и обратно', () => {
  const start = newWorld(3);
  const ME = 'holland';
  // Захвачены все земли ацтеков; бронзы на форт вдоволь, чугуна на порт и дорогу нет.
  const owners = Object.fromEntries(Object.entries(pol(start).owners).map(([p, owner]) => [p, owner === 'aztec' ? ME : owner]));
  let game = withStock(patch(start, 'politics', { owners }), ME, { lumber: 20, castIron: 0, bronze: 20, money: 0 });
  const land = outlands(game, ME);
  assert.ok(land.length > 1);
  const forts = Object.fromEntries(land.map((p) => [game.board.provinces.get(p)!.town!, 1]));
  game = patch(game, 'civilians', { forts: { ...civ(game).forts, ...forts }, seen: Object.fromEntries(Object.keys(civ(game).seen ?? {}).map((p) => [p, game.board.cells.map((c) => c.id)])) });
  const spot = game.board.provinces.get(land[0]!)!.town!;
  let there = patch(game, 'civilians', { units: [...civ(game).units, crew('engineer', 2, spot, ME)] });
  const trail: number[] = [];
  for (let turn = 0; turn < 6; turn++) {
    const go = develop(there, ME).find((o) => o.unit === `${ME}-engineer-2` && o.order === 'move');
    const cell = go ? at(there, go) : civ(there).units.find((u) => u.id === `${ME}-engineer-2`)!.cell;
    trail.push(cell);
    there = patch(there, 'civilians', { units: civ(there).units.map((u) => (u.id === `${ME}-engineer-2` ? { ...u, cell } : u)) });
  }
  assert.equal(new Set(trail.slice(1)).size, 1, trail.join());
});
