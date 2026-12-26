// Приёмка части 9а свода «Новый Свет»: контракт board версии 6, закрытая земля в seenBy, открытие всего племени за 10 ходов.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, loadGame, resolveTurn, saveGame, seenBy, validate, viewFor, type Change, type Game, type Order } from '../src/index.ts';
import { hiddenFrom } from '../src/modules/civilians/api.ts';
import { minorsLeft } from '../src/modules/politics/api.ts';
import { EXPLORER, arm, civ, cmd, nav, patch, pol } from './helpers.ts';
import { sail } from './fleets.ts';
import { tribes } from './tribes.ts';

const P = 'portugal';
/** Зерна хватает: без еды корабли за семь ходов гибнут. */
const start = (): Game => tribes({ stock: { start: { grain: 300 } } });
const P1 = 'portugal-carrack-1';
const key = (game: Game, id: number): string => `${game.board.cells[id]!.x},${game.board.cells[id]!.y}`;
const hidden = (game: Game, power = P): ReadonlySet<number> => hiddenFrom(game.board, game.state.settings, civ(game), power);

/** Куда каракка плывёт по ходам: южный берег ацтеков, западный, снова южный и восточный. */
const ROUTE = [4, 1, 4, 2];
/** Каракка обходит берег, старатель каждый ход идёт туда, где рядом больше всего закрытого. */
function scout(game: Game): Order[] {
  const zone = ROUTE[game.state.turn - 1];
  const orders = zone ? [sail(game, [P1], zone, P)] : [];
  const closed = hidden(game);
  const worth = (id: number): number => game.board.cells[id]!.neighbors.filter((n) => closed.has(n) && [6, 7].includes(game.board.cells[n]!.province)).length;
  const [best] = game.board.cells.map((c) => c.id).filter((id) => validate(game, cmd('move', EXPLORER, game.board.cells[id]!.x, game.board.cells[id]!.y)).ok).sort((a, b) => worth(b) - worth(a) || b - a);
  if (best !== undefined && worth(best) > 0) orders.push(cmd('move', EXPLORER, game.board.cells[best]!.x, game.board.cells[best]!.y));
  return orders;
}

const games: Game[] = [start()];
while (games.length <= 10) games.push(resolveTurn(games.at(-1)!, scout(games.at(-1)!)).game);
const last = games.at(-1)!;
const aztec = last.board.cells.filter((c) => [6, 7].includes(c.province));

test('9а: каракка и старатель за 10 ходов открывают всё племя; другая держава этих клеток не видит', () => {
  assert.ok(aztec.some((c) => hidden(games[1]!).has(c.id))); // с берега видно не всё
  assert.deepEqual(aztec.filter((c) => hidden(last).has(c.id)), []);
  const [mine, theirs] = [viewFor(last, P), viewFor(last, 'spain')];
  for (const { id } of aztec) {
    assert.ok(!mine.hidden.includes(key(last, id)));
    assert.ok(theirs.hidden.includes(key(last, id)));
  }
  assert.deepEqual([mine.owners[6], mine.owners[7], theirs.owners[6], theirs.owners[7]], ['aztec', 'aztec', undefined, undefined]);
  assert.ok(mine.towns.some((t) => t.name === 'Tenochtitlan' && t.type === 'capital') && !theirs.towns.some((t) => t.province >= 6));
  // Португальский старатель стоит у ацтеков, флот — у их берега: Испания не знает ни о том, ни о другом.
  const abroad = (view: typeof mine) => [view.units, view.fleets.filter((f) => f.y < 8)].map((list) => list.filter((i) => i.y < 8).length);
  assert.deepEqual([abroad(mine), abroad(theirs)], [[1, 1], [0, 0]]);
  assert.deepEqual([mine, theirs].map((v) => v.armies.filter((a) => a.owner === 'aztec').map((a) => a.size)), [[12, 16], []]);
  assert.ok(Object.keys(mine.levels).some((k) => k === '3,4') && !Object.keys(theirs.levels).some((k) => k === '3,4'));
});

test('board 6: hidden и reveal, у отряда хозяин; снимок и changes сходятся у обеих держав', () => {
  for (const power of [P, 'spain']) {
    let board = applyChanges(null, boardChanges(null, viewFor(games[0]!, power)));
    assert.deepEqual(board, viewFor(games[0]!, power));
    games.slice(1).forEach((game, i) => {
      const changes = boardChanges(viewFor(games[i]!, power), viewFor(game, power));
      const ops = changes.map((c) => c.op);
      assert.ok(!ops.includes('hide')); // открытое не закрывается
      assert.equal(ops.lastIndexOf('reveal') + 1, ops.filter((op) => op === 'reveal').length); // идут первыми
      board = applyChanges(board, JSON.parse(JSON.stringify(changes)) as Change[]);
      assert.deepEqual(board, viewFor(game, power));
    });
  }
  // Два старателя на одной клетке — две записи, уходит один.
  const open = patch(last, 'civilians', { ...civ(last), seen: { portugal: [...hidden(games[0]!)], spain: [...hidden(games[0]!)] } });
  const spanish = { ...cmd('move', 'spain-explorer-1', 4, 4), power: 'spain' };
  const both = resolveTurn(open, [cmd('move', EXPLORER, 4, 4), spanish]).game;
  const at44 = (game: Game) => viewFor(game, P).units.filter((u) => u.x === 4 && u.y === 4).map((u) => u.owner);
  assert.deepEqual(at44(both), ['portugal', 'spain']);
  const away = resolveTurn(both, [cmd('move', EXPLORER, 2, 2)]).game;
  assert.deepEqual(at44(away), ['spain']);
  const change = boardChanges(viewFor(both, P), viewFor(away, P)).filter((c) => c.op === 'unit');
  assert.deepEqual(change, [{ op: 'unit', x: 4, y: 4, owner: P, kind: null }, { op: 'unit', x: 2, y: 2, owner: P, kind: 'explorer' }]);
});

test('Й5, Ъ6: seenBy убирает закрытую землю со всем, что на ней, и чужое seen', () => {
  for (const game of [games[0]!, games[3]!, last])
    for (const power of [P, 'spain']) {
      const seen = seenBy(game, power);
      const closed = hidden(game, power);
      const land = civ(seen);
      for (const id of [...Object.keys(land.levels), ...Object.keys(land.forts), ...land.ports, ...land.towns, ...land.units.map((u) => u.cell), ...land.roads.flat()]) assert.ok(!closed.has(Number(id)));
      assert.deepEqual(land.seen, { portugal: [], spain: [], [power]: civ(game).seen[power] });
      assert.deepEqual(viewFor(seen, power), viewFor(game, power));
      assert.deepEqual(seenBy(seen, power), seen);
    }
  const spain = seenBy(last, 'spain');
  assert.deepEqual([arm(spain).some((r) => r.owner === 'aztec'), nav(spain).ships.some((s) => s.owner === P && s.at === 2), pol(spain).owners[6], pol(spain).capitals.aztec], [false, false, undefined, undefined]);
  assert.deepEqual(minorsLeft(spain.state.settings, pol(spain)), ['alba']);
  assert.deepEqual(minorsLeft(last.state.settings, pol(seenBy(last, P))), ['alba', 'aztec', 'tupi']); // берег тупи виден из соседней зоны (Й7)
});

test('9а: партия через сохранение совпадает точь-в-точь', () => {
  let game = start();
  for (const want of games.slice(1)) {
    game = resolveTurn(loadGame(saveGame(game)), scout(game)).game;
    assert.equal(saveGame(game), saveGame(want));
  }
});
