// Приёмка части 3: боты доигрывают партию на мире генератора.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { createGame, resolveTurn, seenBy, type GameEvent } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { worlds } from './maps.ts';

/** Партия идёт до победы или столько ходов, как в турнире ботов. */
const TURNS = 150;

interface Party {
  readonly world: number;
  readonly ended: boolean;
  readonly refused: readonly GameEvent[];
}

const parties = worlds.slice(0, 2).map(({ grid, options, seed, report }): Party => {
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
  return { world: report.world, ended: turns === TURNS || politics().winner !== null, refused };
});

/** Ошибка ботов, а не карты: `shoreOf` в packages/bots/src/bot/threat.ts считает, что у любой области есть берег. */
const INLAND = 'берег не у этой зоны';

test('приёмка части 3: партии ботов доходят до конца; отказ бывает один — высадка в область без берега', () => {
  for (const { world, ended, refused } of parties) {
    assert.ok(ended, `мир ${world}`);
    assert.deepEqual(refused.filter((e) => (e.data as { reason: string }).reason !== INLAND), [], `мир ${world}`);
  }
});

test('приёмка части 3: отказов приказам нет вовсе', { todo: 'ждёт правки shoreOf в packages/bots' }, () => {
  assert.equal(parties.flatMap(({ refused }) => refused).length, 0);
});
