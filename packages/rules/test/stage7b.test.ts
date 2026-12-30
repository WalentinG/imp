// Приёмка части 7б: у Португалии области 1 и 2, у Испании 3, 4 и 5. Испания берёт Порту, Португалия отбивает («Свод правил — армия и бой», раздел 11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, createGame, loadGame, saveGame, viewFor, type Game, type GameEvent, type Order } from '../src/index.ts';
import { BUILDER, ENGINEER, PORTUGAL, arm, at, cmd, civ, pol } from './helpers.ts';
import { foe, said, step } from './lands.ts';
import { hit } from './front.ts';

const start = (): Game =>
  createGame(PORTUGAL, {
    powers: ['portugal', 'spain'],
    modules: {
      politics: { powers: { portugal: { provinces: [1, 2] }, spain: { provinces: [3, 4, 5], capital: [9, 4] } } },
      stock: { start: { cloth: 20, lumber: 20, castIron: 20, bronze: 4, horses: 10, grain: 80, money: 500 } },
    },
  }, 1);

const order = (power: string, name: string, fields: object): Order => ({ power, order: name, ...fields });
const names = (power: string, kind: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${power}-${kind}-${i + 1}`);
const ARCHERS = [...names('spain', 'bowmen', 4), ...names('spain', 'culverin', 2)]; // без пушек стену не взять (Ч9)
const KNIGHTS = names('portugal', 'knights', 4);

/** Португалия ведёт дорогу Лиссабон — (5,2) — Порту к лесу (4,1), Испания собирает лучников и две кулеврины. */
const SCRIPT: Readonly<Record<number, Order[]>> = {
  1: [cmd('road', ENGINEER, 4, 3), cmd('move', BUILDER, 4, 1), order('spain', 'recruit', { count: 3 }), order('spain', 'enlist', { kind: 'bowmen', count: 3 })],
  2: [cmd('improve', BUILDER), order('spain', 'enlist', { kind: 'bowmen', count: 1 }), order('spain', 'enlist', { kind: 'culverin', count: 2 })],
  3: [cmd('road', ENGINEER, 5, 2)],
  4: [cmd('move', BUILDER, 4, 4)], // инженер уже на (5,2): Г20а
  5: [cmd('road', ENGINEER, 5, 1), foe('portugal', 'war', 'spain')],
  6: [cmd('move', ENGINEER, 4, 3), order('portugal', 'enlist', { kind: 'knights', count: 4 })],
  7: [hit(2, ...ARCHERS)],
  9: [hit(2, ...KNIGHTS)],
};
const TURNS = 11;

/** Партия целиком; `pass` — что делать с партией после каждого хода. */
function play(pass: (game: Game) => Game = (game) => game): { games: Game[]; turns: (readonly GameEvent[])[] } {
  const [games, turns] = [[start()], [[]] as (readonly GameEvent[])[]];
  for (let n = 1; n <= TURNS; n++) {
    const result = step(games.at(-1)!, SCRIPT[n]);
    games.push(pass(result.game));
    turns.push(result.events);
  }
  return { games, turns };
}
const { games, turns } = play();

test('приёмка 7б: Испания берёт Порту — дорога перестаёт возить в Лиссабон; Португалия отбивает — снова возит', () => {
  assert.deepEqual(turns.flat().filter((e) => /Dropped|refused|civilians\/died/.test(e.type)), []);
  const timber = turns.slice(1).map((events) => said(events, 'transport/shipped').find((s) => s.power === 'portugal').byLand.timber ?? 0);
  const base = timber[0]!;
  // Лес (4,1) возит с четвёртого хода. Порту взяли на седьмом, груз этого хода ещё дошёл (Э3); отбили на девятом.
  assert.deepEqual(timber.map((n) => n - base), [0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1]);
  assert.deepEqual(turns.flat().filter((e) => e.type === 'politics/captured').map((e) => e.data), [
    { power: 'spain', from: 'portugal', province: 2 },
    { power: 'portugal', from: 'spain', province: 2 },
  ]);
  const end = games.at(-1)!;
  assert.equal(pol(end).owners[2], 'portugal');
  // Форт снесли кулеврины, полки испанцев бежали из области в свою область 3 (Ч19).
  assert.equal(civ(end).forts[at(end, 5, 1)], undefined);
  assert.deepEqual(arm(end).filter((r) => r.province === 2).map((r) => r.id), KNIGHTS);
  assert.deepEqual([...new Set(arm(end).filter((r) => r.owner === 'spain').map((r) => r.province))], [3]);
});

test('приёмка 7б: партия через сохранение после каждого хода совпадает точь-в-точь, разница снимков сходится', () => {
  const saved = play((game) => loadGame(saveGame(game)));
  assert.deepEqual(saved.turns, turns);
  assert.deepEqual(saved.games.map(saveGame), games.map(saveGame));
  games.slice(1).forEach((game, i) => {
    const [before, after] = [viewFor(games[i]!, 'portugal'), viewFor(game, 'portugal')];
    assert.deepEqual(applyChanges(before, boardChanges(before, after)), after);
  });
});
