// Города: правила Ж8–Ж14 свода «Железные дороги и города», по одному тесту на правило.
// Карта Португалии: Порту (5,1) — город области 2, Алекс (9,4) — области 3, столица — Лиссабон (4,4).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, resolveTurn, validate, viewFor, type Game, type Order } from '../src/index.ts';
import { BUILDER, at, built, civ, cmd, duo, patch, pol, shelf, solo, studying, turn } from './helpers.ts';

const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
type Section = [number, number, number, number];
const ROAD: Section[] = [[4, 4, 4, 3], [4, 3, 5, 2], [5, 2, 5, 1]];
const UPGRADE = cmd('town', BUILDER);
const KNOWN = ['nationalBureaucracy'];

/** Строитель стоит на клетке (x,y); дорога до Порту готова, досок и чугуна по 20. */
function mason(x = 5, y = 1, { known = KNOWN, roads = ROAD, ports = [] as [number, number][], start = { lumber: 20, castIron: 20 } as object } = {}): Game {
  const game = built(solo({ technology: { known }, stock: { start } }), { roads, ports });
  const state = structuredClone(civ(game));
  const cell = at(game, x, y);
  state.units = state.units.filter((u) => u.cell !== cell || u.id === BUILDER);
  state.units.find((u) => u.id === BUILDER)!.cell = cell;
  return patch(game, 'civilians', state);
}

test('Ж8: после «национальной бюрократии» строитель улучшает город, на клетке которого стоит; один раз и не столицу', () => {
  assert.equal(reason(mason(5, 1, { known: ['printingPress', 'moneyLending'] }), UPGRADE), 'нужна наука');
  assert.equal(reason(mason(5, 2), UPGRADE), 'не город');
  assert.equal(reason(mason(4, 4), UPGRADE), 'столица');
  assert.equal(reason(mason(), cmd('town', 'portugal-explorer-1')), 'это делает строитель');
  const game = mason();
  const taken = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 2: 'spain' } });
  assert.equal(reason(taken, UPGRADE), 'чужая клетка');
  // Столица — по владельцам партии, а не по карте: Алекс у Испании — столица.
  const spain = studying(duo(), { known: ['nationalBureaucracy'] }, 'spain');
  const state = structuredClone(civ(spain));
  const alex = at(spain, 9, 4);
  state.units = state.units.filter((u) => u.cell !== alex || u.id === 'spain-builder-1');
  state.units.find((u) => u.id === 'spain-builder-1')!.cell = alex;
  assert.equal(reason(patch(spain, 'civilians', state), { power: 'spain', order: 'town', unit: 'spain-builder-1' }), 'столица');
  const done = turn(turn(turn(game, [UPGRADE])));
  assert.deepEqual(civ(done).towns, [at(game, 5, 1)]);
  assert.equal(reason(done, UPGRADE), 'город уже улучшен');
});

test('Ж9: город должен быть связан со столицей; годится и порт', () => {
  assert.equal(reason(mason(), UPGRADE), null);
  assert.equal(reason(mason(5, 1, { roads: ROAD.slice(1) }), UPGRADE), 'город не связан со столицей');
  assert.equal(reason(mason(5, 1, { roads: ROAD.slice(0, 2) }), UPGRADE), null); // дорога в соседней клетке (5,2)
  assert.equal(reason(mason(5, 1, { roads: [], ports: [[4, 1]] }), UPGRADE), null); // порт по соседству
});

test('Ж10: улучшение стоит 8 досок и 8 чугуна и идёт 3 хода', () => {
  for (const start of [{ lumber: 7, castIron: 8 }, { lumber: 8, castIron: 7 }]) assert.equal(reason(mason(5, 1, { start }), UPGRADE), 'не хватает материалов');
  let game = mason();
  const left: number[] = [];
  const upgraded: number[] = [];
  for (let n = 1; n <= 3; n++) {
    const result = resolveTurn(game, n === 1 ? [UPGRADE] : []);
    game = result.game;
    left.push(civ(game).works[0]?.turnsLeft ?? 0);
    for (const e of result.events) if (e.type === 'civilians/townUpgraded') upgraded.push(n);
    if (n === 1) assert.equal(reason(game, cmd('move', BUILDER, 5, 3)), 'отряд занят работой');
  }
  assert.deepEqual([left, upgraded], [[2, 1, 0], [3]]);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [12, 12]);
});

test('улучшенный город в снимке: upgraded у города, стройка town в works, операция town в changes', () => {
  const start = viewFor(mason(), 'portugal');
  const first = turn(mason(), [UPGRADE]);
  const during = viewFor(first, 'portugal');
  assert.deepEqual(during.works, [{ x: 5, y: 1, kind: 'town', turnsLeft: 2 }]);
  assert.ok(during.towns.every((t) => !('upgraded' in t)));
  const after = viewFor(turn(turn(first)), 'portugal');
  const oporto = { x: 5, y: 1, type: 'town', name: 'Oporto', province: 2, upgraded: true };
  assert.deepEqual(after.towns.find((t) => t.name === 'Oporto'), oporto);
  assert.deepEqual(boardChanges(during, after), [{ op: 'town', x: 5, y: 1, town: oporto }, { op: 'work', x: 5, y: 1, kind: 'town', turnsLeft: 0 }]);
  assert.deepEqual(applyChanges(start, [...boardChanges(start, during), ...boardChanges(during, after)]), after);
});
