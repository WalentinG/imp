// Казна по статьям: свод «Соперники», Ъ51 — запас на стройки, наём и войну; наука, подарки и выгода на рынке — долей сверх него.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '@imp/rules';
import { PLAIN, bot } from '../src/index.ts';
import { RESERVE, SHARES } from '../src/bot/purse.ts';
import { study } from '../src/bot/science.ts';
import { BROKE, BROKE_TURNS, activity, brokeRun } from '../tournament/activity.ts';
import { MAPS } from '../tournament/maps.ts';
import { withStock } from './state.ts';

const US = 'england';
const base = MAPS.islands(1);
const paid = (orders: readonly Order[]): number => Object.values((orders.find((o) => o.order === 'research')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);

test('Ъ51: наука за ход платит не больше своей доли денег сверх запаса', () => {
  for (const money of [800, 1500, 3000, 6000]) {
    const game = withStock(base, US, { money });
    const share = Math.floor(Math.max(0, money - RESERVE) * SHARES.science);
    assert.ok(paid(bot(game, US)) <= share, `${money}`);
  }
  // Экран («Авто») зовёт `study` без доли — там платит игрок, и запас его дело.
  assert.ok(study(withStock(base, US, { money: 800 }), US, PLAIN).cost > 0);
});

test('Ъ51: с казной в запасе бот не платит за науку и не открывает представительств у малых стран', () => {
  const orders = bot(withStock(base, US, { money: RESERVE }), US);
  assert.equal(paid(orders), 0);
  assert.equal(orders.filter((o) => o.order === 'consulate' || o.order === 'embassy').length, 0);
});

test(`Ъ51: мир 1, игрок стоит, 30 ходов — ни один бот не сидит с казной ниже $${BROKE} дольше ${BROKE_TURNS} ходов подряд`, () => {
  const { powers } = activity(1, US, bot, 30);
  for (const { power, money } of powers) assert.ok(brokeRun(money) <= BROKE_TURNS, `${power}: ${money.join(' ')}`);
});
