// Казна по статьям: свод «Соперники», Ъ51 — запас на стройки, наём и войну; наука, подарки и выгода на рынке — долей сверх него.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '@imp/rules';
import { PLAIN, bot } from '../src/index.ts';
import { FLOOR, RESERVE, SCHOOLING, SHARES } from '../src/bot/purse.ts';
import { study } from '../src/bot/science.ts';
import { BROKE, BROKE_TURNS, activity, brokeRun } from '../tournament/activity.ts';
import { MAPS } from '../tournament/maps.ts';
import { withStock } from './state.ts';

const US = 'england';
const base = MAPS.islands(1);
const paid = (orders: readonly Order[]): number => Object.values((orders.find((o) => o.order === 'research')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);

test('Ъ51, Ъ118: наука за ход платит не больше своей доли денег сверх запаса и взноса из него', () => {
  for (const money of [800, 1500, 3000, 6000]) {
    const game = withStock(base, US, { money });
    const share = Math.floor(Math.max(0, money - RESERVE) * SHARES.science);
    // Ъ118: пока хозяйство ждёт наук, взнос идёт и из запаса.
    assert.ok(paid(bot(game, US)) <= Math.max(share, Math.min(SCHOOLING, money - FLOOR)), `${money}`);
  }
  // Экран («Авто») зовёт `study` без доли — там платит игрок, и запас его дело.
  assert.ok(study(withStock(base, US, { money: 800 }), US, PLAIN).cost > 0);
});

test('Ъ51, Ъ118: с казной в запасе бот платит науке только взнос и не открывает представительств у малых стран', () => {
  const orders = bot(withStock(base, US, { money: RESERVE }), US);
  assert.ok(paid(orders) <= SCHOOLING);
  assert.equal(orders.filter((o) => o.order === 'consulate' || o.order === 'embassy').length, 0);
});

test(`Ъ51: мир 1, игрок стоит, 30 ходов — ни один бот не сидит с казной ниже $${BROKE} дольше ${BROKE_TURNS} ходов подряд`, () => {
  const { powers } = activity(1, US, bot, 30);
  for (const { power, money } of powers) assert.ok(brokeRun(money) <= BROKE_TURNS, `${power}: ${money.join(' ')}`);
});

test('Ъ70: малая держава с пустой казной продаёт по одному из лишнего, но не то, что нужно стройкам, и покупает своё до конца', () => {
  const short = { lumber: 6, castIron: 0, cloth: 0, bronze: 0, paper: 0, wool: 0, timber: 0, iron: 0 };
  const trade = (goods: object): { bids: Record<string, number>; offers: Record<string, number> } => bot(withStock(base, US, { ...short, ...goods }), US).find((o) => o.order === 'trade') as never;
  assert.equal(trade({ money: 200 }).offers.lumber, 1);
  assert.equal(trade({ money: 200, lumber: 2 }).offers.lumber, undefined, 'две доски — себе');
  assert.equal(trade({ money: 100, lumber: 3 }).offers.lumber, 1, 'на мели себе не оставляет');
  assert.equal(trade({ money: 700 }).offers.lumber, undefined, 'деньги есть');
  assert.ok(Object.keys(trade({ money: 200 }).bids).length > 0);
});
