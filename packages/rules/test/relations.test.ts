// Отношения с малыми странами: правила А6, А7 и Б8 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/index.ts';
import { relationOf } from '../src/modules/diplomacy/api.ts';
import type { Deal, Lots } from '../src/modules/trade/api.ts';
import { deal, onTurn } from './helpers.ts';
import { dip, lands, said, step, ties } from './lands.ts';

/** Альба покупает ткань и доски, продаёт сырьё своей земли: 2 древесины. */
const market = (buys: Lots = { cloth: 3, lumber: 3 }): Game => lands({ trade: { minors: [{ id: 'alba', buys }] } });
const rel = (game: Game, power = 'portugal', minor = 'alba'): number => relationOf(dip(game), power, minor);

test('А6: у каждой державы с каждой страной на карте свои отношения, в начале 0; верхнего предела нет', () => {
  const game = lands({ trade: { minors: [{ id: 'saxony', buys: { cloth: 1 } }, { id: 'alba', buys: { cloth: 1 } }] } });
  assert.deepEqual(dip(game).relations, { portugal: { alba: 0, bern: 0 }, spain: { alba: 0, bern: 0 } });
  const old = ties(game, { relations: { portugal: { alba: 1_000_000, bern: 7 } }, missions: { portugal: { alba: 'consulate' } } });
  const next = step(old, [deal('portugal', {}, { cloth: 2 })]).game;
  assert.deepEqual(dip(next).relations, { portugal: { alba: 1_000_001, bern: 7 }, spain: { alba: 0, bern: 0 } });
});

test('А7: каждая сделка даёт +1, сколько бы единиц ни было, если на начало хода стоит представительство', () => {
  const orders = [deal('portugal', { timber: 2 }, { cloth: 2, lumber: 1 })];
  const none = step(market(), orders);
  assert.equal(said(none.events, 'trade/deal').length, 3);
  assert.equal(rel(none.game), 0);
  for (const mission of ['consulate', 'embassy'] as const) {
    const { game, events } = step(ties(market(), { missions: { portugal: { alba: mission } } }), orders);
    assert.equal(rel(game), 3);
    assert.equal(rel(game, 'spain'), 0);
    assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 0, to: 3 }]);
  }
  // Консульство куплено в этот же ход — сделки ещё не в счёт, со следующего хода в счёт.
  const opened = step(market(), [{ power: 'portugal', order: 'consulate', minor: 'alba' }, ...orders]).game;
  assert.equal(rel(opened), 0);
  assert.equal(rel(step(opened, [deal('portugal', { timber: 1 })]).game), 1);
});

test('Б8: страна торгует с державами по убыванию отношений, и продавая, и покупая; при равных — по Б3', () => {
  const sold = (game: Game): string[] =>
    (said(step(game, [deal('portugal', { timber: 2 }, { cloth: 2 }), deal('spain', { timber: 2 }, { cloth: 2 })]).events, 'trade/deal') as Deal[]).map((d) => `${d.seller}→${d.buyer} ${d.good} ${d.count}`);
  const first = (power: string) => [`${power}→alba cloth 2`, `alba→${power} timber 2`];
  const game = market({ cloth: 2 });
  const liked = (power: string) => ties(game, { relations: { [power]: { alba: 1, bern: 0 } } });
  // Равные отношения — ряд Б3, он меняется по ходам; лучшие отношения сильнее ряда.
  assert.deepEqual(sold(onTurn(game, 4)), first('portugal'));
  assert.deepEqual(sold(onTurn(game, 2)), first('spain'));
  for (const turn of [2, 4]) for (const power of ['portugal', 'spain']) assert.deepEqual(sold(onTurn(liked(power), turn)), first(power));
  // Между собой державы торгуют раньше, чем со странами, и отношения тут ни при чём.
  const among = step(liked('portugal'), [deal('portugal', {}, { cloth: 2 }), deal('spain', { cloth: 2 })]).events;
  assert.deepEqual((said(among, 'trade/deal') as Deal[]).map((d) => `${d.seller}→${d.buyer} ${d.count}`), ['portugal→spain 2']);
});
