// Замер баланса 10д: места, пути победы и пробные числа. Сам замер — npm run tournament -- --rival characters.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { HEAD_START, START_STOCK } from '@imp/rules/content';
import type { StockState } from '@imp/rules/modules/stock';
import { CHARACTERS, bot, type Bot } from '../src/index.ts';
import { cast, casts } from '../tournament/cast.ts';
import { ROUND } from '../tournament/deal.ts';
import { SIX, seated } from '../tournament/maps.ts';
import { castReport } from '../tournament/report.ts';
import { tryOut } from '../tournament/trial.ts';

const idle: Bot = () => [];
after(() => tryOut({}));

test('10д: у победителя есть место и путь, у партии без победы — нет', () => {
  const won = cast('border', 1, ROUND[0]!, (game, power, character) => (power === SIX[0] ? bot(game, power, { ...character!, since: 1, army: 3 }) : []), 150);
  assert.deepEqual([won.winner, won.place, won.path], [SIX[0], 0, 'war']);
  assert.ok(won.held[0]! > Math.max(...won.held.slice(1)));
  const none = cast('newWorld', 1, ROUND[1]!, idle, 1);
  assert.deepEqual([none.winner, none.place, none.path, none.held, none.colonies], [null, null, null, [1, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 0]]);
});

test('10д: области по месту считаются за тем, кто на нём сидел', () => {
  const one = casts('border', 1, idle, 1);
  const games = one.games.map((g, i) => ({ ...g, held: SIX.map((p) => ROUND[i]!.indexOf(p)) }));
  assert.ok(castReport([{ ...one, games }], ['border']).includes('| border | 0,00 | 1,00 | 2,00 | 3,00 | 4,00 | 5,00 |'));
});

test('10д: пробные числа действуют на партию и не трогают остальных', () => {
  const money = (power: string): number => (seated('neighbours', 1).state.modules as unknown as { stock: StockState }).stock[power]!.money;
  const { army } = CHARACTERS.holland;
  const { stock } = HEAD_START.small;
  tryOut({ stock: { money: 4000 }, characters: { holland: { army: 4 } }, headStart: { small: { stock: 80 } } });
  assert.deepEqual([money(SIX[0]), money(SIX[5]), CHARACTERS.holland.army, HEAD_START.small.stock, CHARACTERS.holland.since], [4000, 4000, 4, 80, 60]);
  assert.throws(() => tryOut({ characters: { poland: {} } }), /poland/);
  tryOut({ characters: { holland: { army } }, headStart: { small: { stock } } });
  assert.deepEqual([money(SIX[0]), START_STOCK.money], [START_STOCK.money, START_STOCK.money]);
});
