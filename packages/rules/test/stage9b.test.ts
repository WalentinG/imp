// Приёмка части 9б свода «Новый Свет»: держава плывёт к ацтекам, покупает клетку пряностей, ведёт к ней дорогу и возит пряности; lots в контракте board.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, type Bundle, type Good } from '../src/content/index.ts';
import { applyChanges, boardChanges, loadGame, resolveTurn, saveGame, viewFor, type Change, type Game, type GameEvent, type Order } from '../src/index.ts';
import { RICHES } from '../src/content/index.ts';
import { sail } from './fleets.ts';
import { BUILDER, ENGINEER, at, civ, cmd, deal, shelf } from './helpers.ts';
import { said, to } from './lands.ts';
import { tribes } from './tribes.ts';

const P = 'portugal';
const [SHIP, MERCHANT] = ['portugal-carrack-1', 'portugal-merchant-1'];
const start = (): Game =>
  tribes({
    stock: { start: { lumber: 12, castIron: 12, paper: 6, grain: 120, money: 4000 } },
    technology: { known: ['diplomaticExpertise', 'merchantCompanies'] },
    trade: { minors: [{ id: 'aztec' }] },
  });
/** Берег открывает каракка, посольство пускает отряды; купец берёт пряности (8,4) и хлопок (7,4), инженер ведёт дорогу от порта. */
const SCRIPT: Readonly<Record<number, (game: Game) => Order[]>> = {
  1: (game) => [sail(game, [SHIP], 4, P)],
  2: (game) => [to('aztec', 'consulate'), sail(game, [SHIP], 'home', P), { power: P, order: 'hire', kind: 'merchant' }],
  3: () => [to('aztec', 'embassy')],
  4: () => [cmd('move', MERCHANT, 8, 4), cmd('move', ENGINEER, 4, 4)],
  5: () => [cmd('buy', MERCHANT), cmd('road', ENGINEER, 5, 4)],
  6: () => [cmd('move', MERCHANT, 7, 4)], // инженер уже на конце дороги: Г20а
  7: () => [cmd('buy', MERCHANT), cmd('road', ENGINEER, 6, 4), cmd('move', BUILDER, 8, 4)],
  8: () => [cmd('improve', BUILDER), cmd('move', MERCHANT, 3, 4)],
  9: () => [cmd('road', ENGINEER, 7, 4)],
  10: () => [cmd('move', ENGINEER, 6, 4), { power: P, order: 'holds', split: { spices: 1, fish: 2 } }], // освобождает хлопок: инженер встал на конец дороги (Г20а)
  11: () => [cmd('move', BUILDER, 7, 4)],
  12: () => [cmd('improve', BUILDER)],
  14: () => [deal('spain', { cotton: 1 })],
};
const TURNS = 15;

const games: Game[] = [start()];
const log: (readonly GameEvent[])[] = [[]];
for (let n = 1; n <= TURNS; n++) {
  const game = games.at(-1)!;
  const result = resolveTurn(game, SCRIPT[n]?.(game) ?? []);
  games.push(result.game);
  log.push(result.events);
}
const last = games.at(-1)!;

test('приёмка 9б: куплена клетка племени, построена дорога, деньги за пряности приходят каждый ход, прибыль — со сделок', () => {
  log.forEach((events, n) => assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused|died|returned/.test(e.type)), [], `ход ${n}`));
  assert.deepEqual(civ(last).lots, { [at(last, 8, 4)]: P, [at(last, 7, 4)]: P });
  assert.equal(civ(last).roads.length, 3);
  const turnsOf = (type: string): number[] => log.flatMap((events, n) => (events.some((e) => e.type === type) ? [n] : []));
  assert.deepEqual(turnsOf('transport/riches'), [10, 11, 12, 13, 14, 15]);
  assert.ok(log.slice(10).every((events) => said(events, 'transport/riches')[0].money === RICHES.spices));
  // Хлопок берёт Испания; отношения португальцев с ацтеками нулевые — половина выручки.
  const [sold] = said(log[14]!, 'trade/deal');
  assert.deepEqual(sold, { seller: 'aztec', buyer: 'spain', good: 'cotton', count: 1, price: sold.price });
  assert.deepEqual(said(log[14]!, 'trade/profit'), [{ power: P, country: 'aztec', money: Math.floor(sold.price / 2) }]);
});

test('приёмка 9б: склад обеих держав сходится каждый ход, богатств на нём нет', () => {
  const total = (bundles: Bundle[], good: Good): number => bundles.reduce((sum, b) => sum + (b[good] ?? 0), 0);
  for (const power of [P, 'spain'])
    for (let n = 1; n <= TURNS; n++) {
      const [was, now] = [shelf(games[n - 1]!, power), shelf(games[n]!, power)];
      const of = (type: string): any[] => said(log[n]!, type).filter((d) => d.power === power);
      const came = of('stock/received').map((d) => d.goods);
      const gone = of('stock/spent').map((d) => d.cost);
      const change = of('stock/account').reduce((sum, d) => sum + d.change, 0);
      for (const good of GOODS) {
        assert.equal(now[good], was[good] + total(came, good) - total(gone, good) + (good === 'money' ? change : 0), `${power}, ${good}, ход ${n}`);
        if (good in RICHES) assert.equal(now[good], 0);
      }
    }
});

test('приёмка 9б: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  let game = start();
  for (let n = 1; n <= TURNS; n++) {
    game = loadGame(saveGame(game));
    game = resolveTurn(game, SCRIPT[n]?.(game) ?? []).game;
    assert.equal(saveGame(game), saveGame(games[n]!));
  }
});

test('board 6: lots — купленные клетки с хозяином, видны всем, кто открыл землю; операция lot ставит и снимает', () => {
  assert.deepEqual(viewFor(last, P).lots, [{ x: 7, y: 4, owner: P }, { x: 8, y: 4, owner: P }]);
  assert.deepEqual(viewFor(last, 'spain').lots, []); // Испания этой земли не открыла
  assert.ok(viewFor(games[2]!, P).units.some((u) => u.kind === 'merchant'));
  let board = applyChanges(null, boardChanges(null, viewFor(games[0]!, P)));
  games.slice(1).forEach((game, i) => {
    const changes = boardChanges(viewFor(games[i]!, P), viewFor(game, P));
    board = applyChanges(board, JSON.parse(JSON.stringify(changes)) as Change[]);
    assert.deepEqual(board, viewFor(game, P));
  });
  assert.deepEqual(boardChanges(viewFor(games[4]!, P), viewFor(games[5]!, P)).filter((c) => c.op === 'lot'), [{ op: 'lot', x: 8, y: 4, owner: P }]);
  assert.deepEqual(boardChanges(viewFor(games[5]!, P), viewFor(games[4]!, P)).filter((c) => c.op === 'lot'), [{ op: 'lot', x: 8, y: 4, owner: null }]);
});
