// Бот-хозяин играет по советам из «Стратегии для ботов»: растёт, никого не морит голодом и не получает отказов.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '../src/index.ts';
import { WOOL_SELLER } from './bot.ts';
import { botGame } from './journal4.ts';
import { SIX } from './six.ts';
import { foodIncome, labor, steward, workersOf } from './steward.ts';

test('бот-хозяин: 100 ходов без голода и отказов; к 1600 году труда больше чем вдвое против старта, у продавца шерсти — вдвое', () => {
  let game = botGame();
  for (let n = 1; n <= 100; n++) {
    const { events, game: next } = resolveTurn(game, SIX.flatMap((power) => steward(game, power)));
    assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused|bankrupt/.test(e.type)), [], `ход ${n}`);
    assert.ok(events.filter((e) => e.type === 'industry/fed').every((e) => (e.data as { died: number }).died === 0), `ход ${n}`);
    game = next;
    if (game.state.year === 1600) for (const power of SIX) assert.ok(labor(game, power) >= (power === WOOL_SELLER ? 8 : 10), `${power}: труд ${labor(game, power)}`);
  }
  for (const power of SIX) assert.ok(workersOf(game, power) <= foodIncome(game, power), power);
});
