// Слой view: снимок board по контракту версии 6, changes как разница снимков, и приёмка этапа 2.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { START_STOCK } from '../src/content/index.ts';
import { applyChanges, boardChanges, loadGame, resolveTurn, saveGame, viewFor, type Change, type Game, type Order } from '../src/index.ts';
import { EMPTY_BOARD } from '../src/view/index.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { BUILDER, ENGINEER, EXPLORER, at, civ, cmd, duo, fleet, shelf, solo, staff } from './helpers.ts';
import { lands } from './lands.ts';
import { nav, patch } from './helpers.ts';
import { SKY, sea } from './sea.ts';

/** Приказы приёмочной партии по ходам: ферма (5,3), потом дорога к ней, потом порт на (1,4). */
const SCRIPT: Order[][] = [
  [cmd('move', BUILDER, 5, 3), cmd('move', EXPLORER, 2, 5)],
  [cmd('improve', BUILDER), cmd('prospect', EXPLORER)],
  [],
  [cmd('road', ENGINEER, 4, 3)],
  [cmd('move', ENGINEER, 1, 4), cmd('sleep', EXPLORER)],
  [cmd('port', ENGINEER), cmd('disband', EXPLORER)],
  [],
  [{ power: 'portugal', order: 'holds', split: { timber: 1 } }],
];

test('снимок на начало партии: поля контракта версии 6', () => {
  const board = viewFor(solo(), 'portugal');
  assert.deepEqual(Object.keys(board), ['hidden', 'levels', 'towns', 'roads', 'rails', 'ports', 'forts', 'armies', 'fleets', 'units', 'owners', 'colonies', 'lots', 'deposits', 'works']);
  assert.deepEqual(board.levels, { '4,3': 1, '3,4': 1, '5,4': 1, '3,5': 1, '4,5': 1 });
  assert.deepEqual(board.towns.map((t) => `${t.name}:${t.type}:${t.x},${t.y}:${t.province}`), ['Oporto:town:5,1:2', 'Lisbon:capital:4,4:1', 'Alex:town:9,4:3']);
  assert.deepEqual(board.units, [{ x: 3, y: 4, owner: 'portugal', kind: 'builder' }, { x: 4, y: 4, owner: 'portugal', kind: 'engineer' }, { x: 5, y: 4, owner: 'portugal', kind: 'explorer' }]);
  assert.deepEqual(board.owners, { 1: 'portugal', 2: 'portugal', 3: 'portugal', 4: 'portugal', 5: 'portugal' });
  assert.deepEqual([board.roads, board.rails, board.ports, board.armies, board.works, board.deposits], [[], [], [], [], [], {}]);
  assert.deepEqual(board.forts, [{ x: 5, y: 1, level: 1 }, { x: 4, y: 4, level: 1 }, { x: 9, y: 4, level: 1 }]);
  assert.deepEqual(board.fleets, [{ x: 4, y: 4, owner: 'portugal', size: 2 }]); // две каракки дома, в порту столицы
  assert.throws(() => viewFor(solo(), 'spain'), /Нет державы/);
});

test('стройка в процессе видна в works и пропадает, когда закончена', () => {
  let game = resolveTurn(solo(), [cmd('move', ENGINEER, 1, 4)]).game;
  game = resolveTurn(game, [cmd('port', ENGINEER)]).game;
  assert.deepEqual(viewFor(game, 'portugal').works, [{ x: 1, y: 4, kind: 'port', turnsLeft: 1 }]);
  const before = viewFor(game, 'portugal');
  game = resolveTurn(game, []).game;
  assert.deepEqual(viewFor(game, 'portugal').works, []);
  assert.deepEqual(boardChanges(before, viewFor(game, 'portugal')), [
    { op: 'port', x: 1, y: 4, on: true },
    { op: 'work', x: 1, y: 4, kind: 'port', turnsLeft: 0 },
  ]);
});

test('Г31 в снимке: разведанное месторождение видит только своя держава', () => {
  let seed = 1;
  while (!(at(duo(), 2, 5) in civ(duo({}, seed)).deposits)) seed++;
  let game = resolveTurn(duo({}, seed), [cmd('move', EXPLORER, 2, 5)]).game;
  const before = viewFor(game, 'portugal');
  game = resolveTurn(game, [cmd('prospect', EXPLORER)]).game;
  const ore = civ(game).deposits[at(game, 2, 5)];
  assert.deepEqual(viewFor(game, 'portugal').deposits, { '2,5': ore });
  assert.deepEqual(viewFor(game, 'spain').deposits, {});
  assert.deepEqual(boardChanges(before, viewFor(game, 'portugal')), [{ op: 'deposit', x: 2, y: 5, kind: ore }]);
});

test('перемещение отряда — пара операций unit, как в контракте', () => {
  const game = solo();
  const next = resolveTurn(game, [cmd('move', BUILDER, 5, 3)]).game;
  assert.deepEqual(boardChanges(viewFor(game, 'portugal'), viewFor(next, 'portugal')), [
    { op: 'unit', x: 3, y: 4, owner: 'portugal', kind: null },
    { op: 'unit', x: 5, y: 3, owner: 'portugal', kind: 'builder' },
  ]);
});

test('форты с уровнем и полки приходят в снимке и операциями fort и army', () => {
  const start = solo({ technology: { known: ['mineEngineering'] }, stock: { start: { cloth: 3, lumber: 4, bronze: 4, grain: 30 } } });
  const turns: Order[][] = [
    [cmd('fort', ENGINEER), { power: 'portugal', order: 'enlist', kind: 'levies', count: 3 }],
    // В области 4 города нет: полк виден на её первой клетке. Форт достроен в этот же ход.
    [{ power: 'portugal', order: 'march', regiments: ['portugal-levies-1'], to: 4 }],
    [{ power: 'portugal', order: 'march', regiments: ['portugal-levies-2', 'portugal-levies-3'], to: 2 }],
  ];
  const boards = [viewFor(start, 'portugal')];
  let game = start;
  for (const orders of turns) boards.push(viewFor((game = resolveTurn(game, orders).game), 'portugal'));
  const steps = boards.slice(1).map((board, i) => boardChanges(boards[i]!, board));
  const army = (x: number, y: number, size: number): Change => ({ op: 'army', x, y, owner: 'portugal', size });
  assert.deepEqual(steps, [
    [army(4, 4, 3), { op: 'work', x: 4, y: 4, kind: 'fort', turnsLeft: 1 }],
    [{ op: 'fort', x: 4, y: 4, on: true, level: 2 }, army(4, 4, 2), army(3, 7, 1), { op: 'work', x: 4, y: 4, kind: 'fort', turnsLeft: 0 }],
    [army(4, 4, 0), army(5, 1, 2)],
  ]);
  assert.deepEqual(boards[3]!.armies, [{ x: 5, y: 1, owner: 'portugal', size: 2 }, { x: 3, y: 7, owner: 'portugal', size: 1 }]);
  assert.deepEqual(applyChanges(null, [...boardChanges(null, boards[0]!), ...steps.flat()]), boards[3]);
  // Обратно: снесённый форт уходит операцией с on: false.
  assert.deepEqual(applyChanges(boards[3]!, boardChanges(boards[3]!, EMPTY_BOARD)), EMPTY_BOARD);
  // Чужие полки видны всем (вопрос 10): гарнизоны Альбы и Берна.
  assert.deepEqual(viewFor(lands(), 'spain').armies, [{ x: 5, y: 1, owner: 'alba', size: 4 }, { x: 3, y: 7, owner: 'bern', size: 4 }]);
});

test('приёмка этапа 2: дорога к ферме даёт зерно на следующий ход; снимок и накопленные changes совпадают', () => {
  // Без рабочих; один корабль съедает 1 зерно из большого запаса (Щ6), остальное на складе — привезённое.
  let game: Game = staff(solo({ ...fleet(3), stock: { start: { ...START_STOCK, grain: 999 } } }), {});
  let board = viewFor(game, 'portugal');
  const changes: Change[] = boardChanges(null, board);
  const grain: number[] = [];
  const lost: (number | undefined)[] = [];
  for (const orders of SCRIPT) {
    const before = shelf(game).grain;
    const result = resolveTurn(game, orders);
    assert.deepEqual(result.events.filter((e) => /Rejected|Dropped/.test(e.type)), []);
    game = result.game;
    grain.push(shelf(game).grain - before);
    lost.push((result.events.find((e) => e.type === 'transport/shipped')!.data as Shipment).lost.grain);
    const next = viewFor(game, 'portugal');
    changes.push(...boardChanges(board, next));
    assert.deepEqual(applyChanges(null, changes), next, `ход ${game.state.turn - 1}`);
    board = next;
  }
  // Ходы 2 и 3: ферма (5,3) строится. Ход 4: она уже даёт зерно, но дороги нет — оно пропадает;
  // в этот же ход инженер кладёт дорогу. Ход 5: зерно фермы на складе.
  assert.deepEqual(grain, [1, 1, 1, 1, 2, 2, 2, 2]);
  assert.deepEqual(lost, [undefined, undefined, undefined, 1, undefined, undefined, undefined, undefined]);
  assert.deepEqual([shelf(game).lumber, shelf(game).castIron], [3, 3]);

  assert.equal(JSON.stringify(applyChanges(null, changes)), JSON.stringify(board));
  assert.deepEqual(board.roads, [[4, 3, 4, 4]]);
  assert.deepEqual(board.ports, [{ x: 1, y: 4 }]);
  assert.equal(board.levels['5,3'], 1);
  assert.deepEqual(board.units, [{ x: 5, y: 3, owner: 'portugal', kind: 'builder' }, { x: 1, y: 4, owner: 'portugal', kind: 'engineer' }]);
  const ops = new Set(changes.map((c) => c.op));
  for (const op of ['owner', 'level', 'town', 'road', 'port', 'unit', 'work']) assert.ok(ops.has(op as Change['op']), op);
});

test('партия с модулями правил повторяется точь-в-точь, в том числе через сохранение', () => {
  const play = (game: Game, from: number, to: number): Game => {
    for (let i = from; i < to; i++) game = resolveTurn(game, SCRIPT[i] ?? []).game;
    return game;
  };
  const start = staff(solo(fleet(0), 9), {});
  const straight = play(start, 0, 40);
  assert.equal(saveGame(play(start, 0, 40)), saveGame(straight));
  assert.equal(saveGame(play(loadGame(saveGame(play(start, 0, 5))), 5, 40)), saveGame(straight));
  assert.deepEqual(viewFor(loadGame(saveGame(straight)), 'portugal'), viewFor(straight, 'portugal'));
  assert.equal(shelf(straight).grain, shelf(solo()).grain + 2 * 4 + 3 * 36);
});

test('Щ15: флоты в снимке — по державе и месту; операция fleet ведёт снимок и размер 0 убирает отряд', () => {
  const E1 = 'england-carrack-1';
  const home = sea();
  const out = patch(home, 'navy', { ships: nav(home).ships.map((s) => (s.id === E1 ? { ...s, at: 2, mission: { kind: 'anchor', courage: 'normal' } } : s)) });
  const before = viewFor(home, 'england').fleets;
  const after = viewFor(out, 'england').fleets;
  assert.equal(before.length, 6); // по отряду дома у каждой державы
  assert.equal(after.length, 7); // каракка вышла в зону 2, другая осталась в порту
  const sorted = [...after].sort((a, b) => a.y - b.y || a.x - b.x || (a.owner < b.owner ? -1 : 1));
  assert.deepEqual(after, sorted); // канонический порядок
  const zone = after.find((f) => f.owner === 'england' && f.size === 1)!;
  assert.ok(zone.y < SKY); // зона в море, выше суши
  const home1 = after.find((f) => f.owner === 'england' && f.y >= SKY)!;
  assert.equal(home1.size, 1);
  const changes = boardChanges(viewFor(home, 'england'), viewFor(out, 'england'));
  assert.deepEqual(changes.filter((c) => c.op === 'fleet'), [
    { op: 'fleet', x: zone.x, y: zone.y, owner: 'england', size: 1 }, // как в снимке: сверху вниз
    { op: 'fleet', x: home1.x, y: home1.y, owner: 'england', size: 1 },
  ]);
  assert.deepEqual(applyChanges(viewFor(home, 'england'), changes), viewFor(out, 'england'));
  const gone = [{ op: 'fleet', x: zone.x, y: zone.y, owner: 'england', size: 0 } as const];
  assert.equal(applyChanges(viewFor(out, 'england'), gone).fleets.length, 6);
  // Два флота разных держав в одной зоне — две записи в одной клетке.
  const both = patch(out, 'navy', { ships: nav(out).ships.map((s) => (s.id === 'france-carrack-1' ? { ...s, at: 2, mission: { kind: 'anchor', courage: 'normal' } } : s)) });
  const pair = viewFor(both, 'england').fleets.filter((f) => f.x === zone.x && f.y === zone.y);
  assert.deepEqual(pair.map((f) => f.owner), ['england', 'france']);
  const diff = boardChanges(viewFor(out, 'england'), viewFor(both, 'england')).filter((c) => c.op === 'fleet');
  assert.equal(diff.length, 2); // france вышла из дома и встала в зоне
});
