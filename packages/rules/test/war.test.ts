// Война и мир: правила Ю1–Ю4, Ю6 и Ю7 свода «Армия и бой», по одному тесту на правило. Ю5 — в attack.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, validate, type Game, type Order } from '../src/index.ts';
import { atWar } from '../src/modules/diplomacy/api.ts';
import { deal, stocked, trio } from './helpers.ts';
import { aid, dip, foe, lands, said, step, ties, to, warring } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });

test('Ю1: в начале все в мире; войну объявляет держава — державе или малой стране, согласия не нужно', () => {
  assert.deepEqual(dip(lands()).wars, []);
  for (const enemy of ['spain', 'alba']) {
    const { game, events } = step(lands(), [foe(enemy)]);
    assert.deepEqual(said(events, 'diplomacy/war'), [{ power: 'portugal', to: enemy, reason: 'own' }]);
    assert.ok(atWar(dip(game), 'portugal', enemy) && atWar(dip(game), enemy, 'portugal'));
    assert.deepEqual(validate(game, foe(enemy)), refuse('война уже идёт'));
    assert.equal(validate(game, foe('bern')).ok, true);
  }
  assert.deepEqual(validate(lands(), foe('portugal')), refuse('это ты сам'));
  for (const enemy of ['saxony', undefined]) assert.deepEqual(validate(lands(), foe(enemy as string)), refuse('нет такой страны'));
  // Объявили друг другу в один ход: война одна.
  const both = step(lands(), [foe('spain'), foe('portugal', 'war', 'spain')]);
  assert.deepEqual(dip(both.game).wars, [['portugal', 'spain']]);
  assert.deepEqual(said(both.events, 'diplomacy/orderDropped').map((d) => [d.order.power, d.reason]), [['spain', 'война уже объявлена']]);
  // Страна в этот же ход присоединилась: воевать не с кем, прежняя война с ней тоже кончилась.
  const friend = ties(lands(), { missions: { spain: { alba: 'embassy' } }, relations: { spain: { alba: 100, bern: 0 } } });
  const late = step(friend, [foe('alba'), to('alba', 'join', 'spain')]);
  assert.deepEqual(said(late.events, 'diplomacy/orderDropped').map((d) => d.reason), ['страна присоединилась в этот ход']);
  const old = step(warring(friend, ['portugal', 'alba']), [to('alba', 'join', 'spain')]);
  assert.deepEqual([dip(late.game).wars, dip(old.game).wars], [[], []]);
});

test('Ю2: война начинается в фазе дипломатии этого хода', () => {
  const order = step(lands(), [foe('spain')]).events.map((e) => e.type);
  assert.ok(order.indexOf('transport/booked') < order.indexOf('diplomacy/war') && order.indexOf('diplomacy/war') < order.indexOf('transport/shipped'));
});

test('Ю3: мир между державами — когда предложили обе; предложение действует в свой ход и в следующий', () => {
  const start = warring(lands(), ['portugal', 'spain']);
  const [ours, theirs] = [foe('spain', 'peace'), foe('portugal', 'peace', 'spain')];
  const over = (game: Game): boolean => !atWar(dip(game), 'portugal', 'spain');
  assert.deepEqual(validate(lands(), ours), refuse('войны нет'));

  const first = step(start, [ours]);
  assert.deepEqual(said(first.events, 'diplomacy/peaceOffered'), [{ power: 'portugal', to: 'spain' }]);
  assert.equal(over(first.game), false);
  // Пример свода: ответ на следующий ход — мир, ещё через ход предложение истекло.
  const answered = step(first.game, [theirs]);
  assert.equal(over(answered.game), true);
  assert.deepEqual(said(answered.events, 'diplomacy/peace'), [{ power: 'portugal', to: 'spain' }]);
  assert.equal(over(step(step(first.game).game, [theirs]).game), false);
  // Обе сразу.
  assert.equal(over(step(start, [ours, theirs]).game), true);
  // Предложение старой войны на новую не действует.
  const again = step(answered.game, [foe('portugal', 'war', 'spain')]);
  assert.deepEqual([dip(answered.game).offers, over(step(again.game, [ours]).game)], [[], false]);
});

test('Ю4: малая страна соглашается на мир в тот же ход; сама войны не объявляет', () => {
  const { game, events } = step(warring(lands(), ['portugal', 'alba'], ['spain', 'alba']), [foe('alba', 'peace')]);
  assert.deepEqual(dip(game).wars, [['spain', 'alba']]);
  assert.deepEqual(said(events, 'diplomacy/peace'), [{ power: 'portugal', to: 'alba' }]);
  assert.deepEqual(validate(lands(), foe('spain', 'war', 'alba')), refuse('нет державы alba'));
});

test('Ю6: воюющие не торгуют друг с другом, с хода объявления', () => {
  const sides = (game: Game, orders: Order[]): string[][] => said(step(game, orders).events, 'trade/deal').map((d) => [d.seller, d.buyer]);
  const rich = stocked(trio(), { portugal: { coal: 2 }, spain: { money: 1000 }, france: { money: 1000 } });
  const plans = [deal('portugal', {}, { coal: 2 }), deal('spain', { coal: 1 }), deal('france', { coal: 1 })];
  assert.deepEqual(sides(rich, plans), [['portugal', 'france'], ['portugal', 'spain']]);
  assert.deepEqual(sides(rich, [...plans, foe('portugal', 'war', 'spain')]), [['portugal', 'france']]);
  assert.deepEqual(sides(warring(rich, ['portugal', 'spain']), plans), [['portugal', 'france']]);
  // Малая страна покупает у того, с кем мир.
  const minors = { trade: { minors: [{ id: 'alba', buys: { cloth: 3 } }] } };
  const offers = [deal('portugal', {}, { cloth: 1 }), deal('spain', {}, { cloth: 1 })];
  assert.deepEqual(sides(lands(minors), offers).length, 2);
  assert.deepEqual(sides(lands(minors), [...offers, foe('alba')]), [['spain', 'alba']]);
});

test('Ю7: война с малой страной обнуляет отношения, закрывает представительство и снимает помощь; до мира их нет', () => {
  const start = ties(lands(), { missions: { portugal: { alba: 'embassy', bern: 'embassy' }, spain: { alba: 'embassy' } }, relations: { portugal: { alba: 120, bern: 7 }, spain: { alba: 50, bern: 0 } }, aid: { portugal: { alba: 300 } } });
  const { game, events } = step(start, [foe('alba')]);
  assert.deepEqual(dip(game).relations, { portugal: { alba: 0, bern: 7 }, spain: { alba: 50, bern: 0 } });
  assert.deepEqual(dip(game).missions, { portugal: { bern: 'embassy' }, spain: { alba: 'embassy' } });
  assert.deepEqual(dip(game).aid.portugal, {});
  assert.deepEqual(said(events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:')), []);
  assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 120, to: 0 }]);
  const talks = [to('alba', 'consulate'), to('alba', 'embassy'), to('alba', 'join'), aid({ alba: 100 })];
  for (const order of talks) assert.deepEqual(validate(game, order), refuse('идёт война'));
  assert.equal(validate(step(game, [foe('alba', 'peace')]).game, talks[0]!).ok, true);
  // Консульство, заказанное в ход объявления, не открывают и денег за него не берут.
  const hasty = step(lands(), [talks[0]!, foe('alba')]);
  assert.deepEqual(said(hasty.events, 'diplomacy/orderDropped'), [{ order: talks[0], reason: 'война объявлена в этот ход' }]);
  assert.deepEqual([dip(hasty.game).missions.portugal, said(hasty.events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:'))], [{}, []]);
});

test('война и мир: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const script = [[foe('spain'), foe('alba')], [foe('spain', 'peace')], [foe('portugal', 'peace', 'spain')], [foe('alba', 'peace')]];
  const play = (pass: (game: Game) => Game) => script.reduce((game, orders) => pass(resolveTurn(game, orders).game), lands());
  assert.equal(saveGame(play((g) => loadGame(saveGame(g)))), saveGame(play((g) => g)));
});
