// Приёмка частей 3 и 6: боты доигрывают партию на мире генератора и находят Новый Свет.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { createGame, resolveTurn, seenBy, type GameEvent } from '@imp/rules';
import { CIVILIANS, hiddenFrom, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { worlds } from './maps.ts';

/** Партия идёт до победы или столько ходов, как в турнире ботов. */
const TURNS = 150;

interface Party {
  readonly world: number;
  readonly ended: boolean;
  readonly refused: readonly GameEvent[];
  /** Сколько столиц племён открыла каждая держава. */
  readonly found: Readonly<Record<string, number>>;
}

const parties = worlds.slice(0, 2).map(({ grid, options, seed, report, tribes }): Party => {
  let game = createGame(grid, options, seed);
  const politics = (): PoliticsState => game.state.modules[POLITICS] as PoliticsState;
  const cast = byCountry(options.powers);
  const refused: GameEvent[] = [];
  let turns = 0;
  for (; turns < TURNS && !politics().winner; turns++) {
    const orders = playing(game.board, game.state.settings, politics()).flatMap((power) => bot(seenBy(game, power), power, cast[power]));
    const result = resolveTurn(game, orders);
    if (result.status !== 'done') break;
    refused.push(...result.events.filter((e) => e.type === 'engine/orderRejected' || e.type === 'stock/refused'));
    game = result.game;
  }
  const land = game.state.modules[CIVILIANS] as CiviliansState;
  const found = Object.fromEntries(options.powers.map((power) => {
    const hidden = hiddenFrom(game.board, game.state.settings, land, power);
    return [power, tribes.filter(({ capital }) => !hidden.has(capital)).length];
  }));
  return { world: report.world, found, ended: turns === TURNS || politics().winner !== null, refused };
});

test('приёмка части 3: партии ботов на двух мирах доходят до конца без отказов приказам', () => {
  for (const { world, ended, refused } of parties) {
    assert.ok(ended, `мир ${world}`);
    assert.deepEqual(refused, [], `мир ${world}`);
  }
});

test('приёмка части 6: боты, чей характер велит плыть за океан, открывают все десять племён', () => {
  for (const { world, found } of parties) for (const power of ['spain', 'holland', 'portugal']) assert.equal(found[power], 10, `мир ${world}, ${power}`);
});
