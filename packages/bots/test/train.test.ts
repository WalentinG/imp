// Обучение рабочих: свод «Соперники», Ъ50 — богатый учит по одному на уровень, роскошь держит на всех обученных.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game, type Order } from '@imp/rules';
import { bot } from '../src/index.ts';
import { trainGoal } from '../src/bot/train.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, withScience, withStock } from './state.ts';

const US = 'england';
const ALL = ['landEnclosure', 'sugarRefining', 'apprenticeWorkers', 'sawMill', 'printingPress', 'cigarProduction', 'trainedJourneymen'];
const crew = (total: number) => ({ total, sick: 0 });

/** Англия с крестьянами, подмастерьями и ремесленниками, науками `known` и складом `goods`. */
function school(goods: object, [peasants, apprentices, journeymen]: number[], known = ALL): Game {
  const game = withScience(MAPS.islands(1), US, ...known);
  const workers = (game.state.modules.industry as { workers: Record<string, object> }).workers;
  const manned = patch(game, 'industry', { workers: { ...workers, [US]: { peasant: crew(peasants!), apprentice: crew(apprentices!), journeyman: crew(journeymen!), master: crew(0) } } });
  return withStock(manned, US, { paper: 20, sugar: 0, lumber: 30, castIron: 30, cloth: 30, bronze: 30, ...goods });
}
const lessons = (game: Game): Order | undefined => bot(game, US).find((o) => o.order === 'train');

test('Ъ50: богатый учит по одному на каждый открытый уровень, сперва выше; бедный не учит', () => {
  const game = school({ money: 9000, sugar: 3 }, [10, 1, 0]);
  const order = lessons(game)!;
  assert.deepEqual(order.plan, { journeyman: 1, apprentice: 1 });
  assert.ok(validate(game, order).ok);
  assert.equal(lessons(school({ money: 2999, sugar: 3 }, [10, 1, 0])), undefined);
  assert.equal(lessons(school({ money: 9000, sugar: 3 }, [10, 0, 0], ['landEnclosure'])), undefined);
});

test('Ъ50: нового подмастерья — только с роскошью на всех обученных и на него и если крестьян останется больше четырёх', () => {
  assert.deepEqual(lessons(school({ money: 9000, sugar: 1 }, [10, 1, 0]))!.plan, { journeyman: 1 });
  assert.deepEqual(lessons(school({ money: 9000, hats: 2 }, [10, 1, 0]))!.plan, { journeyman: 1, apprentice: 1 });
  assert.equal(lessons(school({ money: 9000, sugar: 9 }, [4, 0, 0])), undefined);
});

test('Ъ51: богатый с рабочими больше двенадцати крестьян не учит — их ждут полки; обученных поднимает', () => {
  const game = school({ money: 9000, sugar: 9 }, [13, 1, 0]);
  const order = lessons(game)!;
  assert.deepEqual(order.plan, { journeyman: 1 });
  assert.ok(validate(game, order).ok);
  assert.deepEqual(lessons(school({ money: 9000, sugar: 9 }, [10, 1, 0]))!.plan, { journeyman: 1, apprentice: 1 });
});

test('Ъ50: роскошь на два пайка всех обученных и на ученика держит и бедный, не продаёт её и делает раньше прочего', () => {
  const game = school({ money: 900, sugar: 2, sugarCane: 10 }, [13, 2, 1]);
  assert.deepEqual(trainGoal(game, US), { sugar: 7 });
  const orders = bot(game, US);
  const trade = orders.find((o) => o.order === 'trade') as Order & { offers: object };
  assert.ok(!('sugar' in trade.offers));
  const plan = (orders.find((o) => o.order === 'produce') as Order & { plan: object }).plan;
  assert.equal(Object.keys(plan)[0], 'sugar', JSON.stringify(plan));
  assert.deepEqual(trainGoal(school({ money: 900 }, [13, 0, 0], ['landEnclosure']), US), {});
});
