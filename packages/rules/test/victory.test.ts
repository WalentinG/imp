// Победа по областям: правила Я1–Я4 свода «Дипломатия», по одному тесту на правило.
// Присоединений ещё нет, поэтому владельцы областей подменяются.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, resolveTurn, validate, type Game } from '../src/index.ts';
import { provincesToWin, type Won } from '../src/modules/politics/api.ts';
import { PORTUGAL, deal, patch, pol, solo, trd } from './helpers.ts';

/** Пять областей: у Португалии 1, у Испании 3, у малой страны Альбы 2, области 4 и 5 ничьи. */
const start = (): Game =>
  createGame(PORTUGAL, { powers: ['portugal', 'spain'], modules: { politics: { powers: { portugal: { provinces: [1] }, spain: { provinces: [3], capital: [9, 4] } }, minors: { alba: { provinces: [2], capital: [5, 1] } } } } }, 1);
const given = (game: Game, owners: Record<number, string>): Game => patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, ...owners } });
const won = (events: readonly { type: string; data?: unknown }[]): Won[] => events.filter((e) => e.type === 'politics/won').map((e) => e.data as Won);

test('Я1: для победы нужна половина всех областей с округлением вниз плюс одна; ничьи тоже в счёт', () => {
  assert.equal(provincesToWin(start().board, start().state.settings), 3); // 5 областей
  const even = createGame({ ...PORTUGAL, provinces: PORTUGAL.provinces!.map((row) => row.replaceAll('5', '4')) }, { powers: ['portugal'] }, 1);
  assert.equal(provincesToWin(even.board, even.state.settings), 3); // 4 области: ровно половины мало
  // Занято четыре области из пяти, у Португалии две — больше всех, но не половина карты.
  assert.deepEqual(won(resolveTurn(given(start(), { 4: 'portugal' }), []).events), []);
  assert.deepEqual(won(resolveTurn(given(start(), { 4: 'portugal', 5: 'portugal' }), []).events), [{ power: 'portugal', provinces: 3, needed: 3 }]);
  // Побеждают державы: малой стране большинство ничего не даёт.
  assert.deepEqual(won(resolveTurn(given(start(), { 4: 'alba', 5: 'alba' }), []).events), []);
});

test('Я2: проверка раз в ход, в фазе победы — до торговли', () => {
  const ready = given(start(), { 2: 'spain', 4: 'spain' });
  assert.equal(pol(ready).winner, null);
  const { game, events } = resolveTurn(ready, [deal('portugal', {}, { cloth: 1 })]);
  assert.equal(pol(game).winner, 'spain');
  const types = events.map((e) => e.type);
  const place = types.indexOf('politics/won');
  assert.equal(types.lastIndexOf('politics/won'), place);
  assert.ok(place >= 0 && place < types.indexOf('trade/priced'));
});

test('Я3: победитель объявлен один раз и не меняется; ход досчитан, приказы принимаются и дальше', () => {
  const first = resolveTurn(given(start(), { 4: 'portugal', 5: 'portugal' }), []);
  assert.equal(first.status, 'done');
  assert.equal(first.game.state.turn, start().state.turn + 1);
  // Большинство ушло к Испании — победитель прежний, нового события нет.
  const turned = given(first.game, { 2: 'spain', 4: 'spain', 5: 'spain' });
  const order = deal('portugal', { coal: 1 });
  assert.deepEqual(validate(turned, order), { ok: true });
  const next = resolveTurn(turned, [order]);
  assert.deepEqual(won(next.events), []);
  assert.equal(pol(next.game).winner, 'portugal');
  assert.deepEqual(trd(next.game).plans.portugal!.bids, { coal: 1 });
});

test('Я4: в партии с одной державой победы нет', () => {
  const { game, events } = resolveTurn(solo(), []);
  assert.deepEqual(won(events), []);
  assert.equal(pol(game).winner, null);
});
