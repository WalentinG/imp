// Кредит и проценты: правила Д5–Д18 свода «Кредит и проценты».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game, type Order, type TurnResult } from '../src/index.ts';
import type { Deal } from '../src/modules/trade/api.ts';
import { cred, deal, duo, owing, patch, shelf, stocked, trd, turn } from './helpers.ts';

const P = 'portugal';
const S = 'spain';
const hire: Order = { power: P, order: 'hire', kind: 'builder' };
const train: Order = { power: P, order: 'train', plan: { apprentice: 1 } };

/** Португалия с такой казной и пределом, у Испании 5 угля; учить подмастерьев можно. */
const game = (money: number, limit: number, goods: object = {}): Game =>
  stocked(duo({ industry: { maxWorkerLevel: 2 } }), { [P]: { money, limit, ...goods }, [S]: { coal: 5 } });
const ok = (g: Game, order: Order): boolean => validate(g, order).ok;
const data = (result: TurnResult, type: string): any[] => result.events.filter((e) => e.type === type).map((e) => e.data);
/** Сколько угля Португалия купила у Испании при заявке на 5. */
const coal = (g: Game): number => {
  const result = resolveTurn(g, [deal(P, { coal: 5 }), deal(S, {}, { coal: 5 })]);
  return (data(result, 'trade/deal') as Deal[]).reduce((sum, d) => sum + d.count, 0);
};

test('Д5: долг — казна ниже нуля: растёт от трат, гасится любым приходом; приказов «занять» и «вернуть» нет', () => {
  const borrowed = resolveTurn(game(50, 300), [train]);
  assert.deepEqual(data(borrowed, 'engine/orderRejected'), []);
  assert.ok(shelf(borrowed.game).money < 0);
  const repaid = turn(game(-300, 300), [deal(P, {}, { cloth: 2 }), deal(S, { cloth: 2 })]);
  assert.equal(shelf(repaid).money, 200);
  for (const order of ['borrow', 'repay']) assert.equal(ok(game(0, 300), { power: P, order }), false);
});

test('Д6: доход хода — вся выручка, траты из него не вычитаются', () => {
  const after = turn(game(2000, 0), [hire, deal(P, { coal: 3 }, { cloth: 2 }), deal(S, { cloth: 2 }, { coal: 3 })]);
  assert.equal(shelf(after).money, 2000 - 500 - 300 + 500);
  assert.equal(cred(after).incomes.at(-1), 500);
  assert.equal(cred(after, S).incomes.at(-1), 300);
});

test('Д7: предел — средний доход за 5 ходов, вниз; в первый ход 0, новый действует со следующего хода', () => {
  assert.equal(shelf(duo()).limit, 0);
  const start = owing(game(0, 70), { incomes: [900, 1, 2, 3, 4] });
  const sale = [deal(P, {}, { cloth: 2 }), deal(S, { cloth: 2 })];
  assert.equal(ok(start, train), false); // действует прежний предел, 70
  const after = turn(start, sale);
  assert.deepEqual(cred(after).incomes, [1, 2, 3, 4, 500]);
  assert.equal(shelf(after).limit, 102);
  assert.equal(shelf(turn(duo(), sale)).limit, 100); // ходы до начала партии — нули
});

test('Д8: потратить можно казну и предел вместе, до доллара: и по проверке приказа, и на складе, и на торгах', () => {
  assert.deepEqual([ok(game(200, 300), hire), ok(game(199, 300), hire)], [true, false]);
  assert.deepEqual([ok(game(-100, 200), train), ok(game(-101, 200), train)], [true, false]);
  assert.deepEqual([coal(game(-100, 400)), coal(game(-101, 400))], [3, 2]);
  // Оба приказа проходят проверку, но склад второй раз за предел не пускает.
  const spent = (limit: number): number => data(resolveTurn(game(500, limit), [hire, hire]), 'stock/spent').filter((c) => c.cost.money === 500).length;
  assert.deepEqual([spent(500), spent(499)], [2, 1]);
});

test('Д9: пока долг больше предела, за деньги ничего нельзя; продажа и приказы без денег работают', () => {
  const broke = game(-301, 300);
  assert.deepEqual(validate(broke, hire), { ok: false, reason: 'не хватает денег' });
  assert.deepEqual(validate(broke, train), { ok: false, reason: 'не хватает денег' });
  assert.equal(coal(broke), 0);
  const result = resolveTurn(broke, [deal(P, {}, { cloth: 2 }), deal(S, { cloth: 2 }), { power: P, order: 'recruit', count: 1 }]);
  assert.deepEqual(data(result, 'engine/orderRejected'), []);
  assert.deepEqual(data(result, 'trade/deal'), [{ seller: P, buyer: S, good: 'cloth', count: 2, price: 250 }]);
  assert.equal(shelf(result.game).cloth, 0);
});

/** Ставка после хода без дохода; предел останется таким, какой задан доходом прошлых ходов. */
const rateAfter = (money: number, limit: number, part: object = {}): number =>
  cred(turn(owing(game(money, limit), { incomes: [0, limit * 5, 0, 0, 0], ...part }))).rate;

test('Д10: проценты — долг после выручки на ставку, вверх до доллара; раз в ход, без долга их нет', () => {
  const idle = resolveTurn(game(-341, 400), []);
  assert.deepEqual(data(idle, 'credit/interest'), [{ power: P, debt: 341, rate: 10, sum: 35 }]);
  assert.equal(shelf(idle.game).money, -376);
  const sale = [deal(P, {}, { cloth: 1 }), deal(S, { cloth: 1 })];
  assert.deepEqual(data(resolveTurn(game(-350, 400), sale), 'credit/interest'), [{ power: P, debt: 100, rate: 10, sum: 10 }]);
  const paid = resolveTurn(game(-250, 400), sale);
  assert.deepEqual([data(paid, 'credit/interest'), shelf(paid.game).money], [[], 0]);
});

test('Д11: ставка у каждой державы своя, в начале 10%, всегда от 5% до 20%', () => {
  assert.deepEqual([cred(duo()).rate, cred(duo(), S).rate], [10, 10]);
  const after = turn(game(-500, 0));
  assert.deepEqual([cred(after).rate, cred(after, S).rate], [11, 10]);
  assert.equal(rateAfter(-500, 0, { rate: 20 }), 20);
  assert.equal(rateAfter(0, 0, { rate: 5, inDebt: true }), 5);
});

test('Д12: долг в конце хода больше половины предела — ставка на 1 пункт выше', () => {
  // Долг 200 с процентами — 220.
  assert.deepEqual([rateAfter(-200, 440), rateAfter(-200, 439)], [10, 11]);
});

test('Д13: прошлый ход кончился с долгом, этот без долга — ставка на 1 пункт ниже', () => {
  assert.equal(rateAfter(0, 400, { inDebt: true }), 9);
  assert.equal(rateAfter(0, 400, { inDebt: false }), 10);
  assert.equal(rateAfter(-10, 400, { inDebt: true }), 10);
  assert.equal(cred(turn(game(-10, 400))).inDebt, true);
});

test('Д10–Д13: пример раздела 2 — трата в долг, ход без выручки, возврат', () => {
  const idle = turn(owing(game(100 - 450, 400), { incomes: [400, 400, 400, 400, 400] }));
  assert.deepEqual([shelf(idle).money, shelf(idle).limit, cred(idle).rate, ok(idle, train)], [-385, 320, 11, false]);
  const { prices } = trd(idle);
  const back = turn(patch(idle, 'trade', { ...trd(idle), prices: { ...prices, cloth: 200 } }), [deal(P, {}, { cloth: 2 }), deal(S, { cloth: 2 })]);
  assert.deepEqual([shelf(back).money, cred(back).rate], [15, 10]);
});
