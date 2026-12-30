// Медали: правила Ш13 и Ш14 свода «Армия и бой», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game } from '../src/index.ts';
import { breakingPoint, medalsOf, strengthOf } from '../src/modules/army/api.ts';
import { battle, type Fighter } from '../src/modules/army/battle.ts';
import { front, hit } from './front.ts';
import { arm, civ, patch, pol } from './helpers.ts';
import { said } from './lands.ts';

const [P, S] = ['portugal', 'spain'];
const points = (game: Game): Record<string, number> => Object.fromEntries(arm(game).map((r) => [r.id, r.points]));

test('Ш13: за победу 5 очков, за поражение 3, каждые 15 — медаль, до четырёх; бескровный бой не считается', () => {
  assert.deepEqual([0, 14, 15, 29, 30, 45, 60, 99].map(medalsOf), [0, 0, 1, 1, 2, 3, 4, 4]);
  // Победа атакующего: третья, и с ней медаль. Защитник бежал (Ч19) с очками за поражение.
  const won = resolveTurn(front([[P, 'knights', 2, 0, 10], [P, 'knights', 2], [S, 'arquebusiers', 3], [S, 'arquebusiers', 3]]), [hit(3, 'portugal-knights-1', 'portugal-knights-2')]);
  assert.deepEqual(points(won.game), { 'portugal-knights-1': 15, 'portugal-knights-2': 5, 'spain-arquebusiers-1': 3, 'spain-arquebusiers-2': 3 });
  assert.deepEqual(said(won.events, 'army/medal'), [{ power: P, regiment: 'portugal-knights-1', medals: 1 }]);
  // Атака отбита: атакующий разбит и вернулся домой (Ч20), защитник победил.
  const held = resolveTurn(front([[P, 'arquebusiers', 2, 0, 12], [S, 'pikemen', 3, 0, 56]]), [hit(3, 'portugal-arquebusiers-1')]);
  assert.equal(said(held.events, 'army/battle')[0].won, false);
  assert.deepEqual(points(held.game), { 'portugal-arquebusiers-1': 15, 'spain-pikemen-1': 61 });
  assert.deepEqual(said(held.events, 'army/medal').at(-1), { power: S, regiment: 'spain-pikemen-1', medals: 4 });
  // Никто не взял верх — это поражение атакующего; пятое по счёту даёт медаль.
  const equal = resolveTurn(front([[P, 'pikemen', 2, 0, 12], [S, 'pikemen', 3]]), [hit(3, 'portugal-pikemen-1')]);
  assert.deepEqual([points(equal.game), said(equal.events, 'army/medal')], [{ 'portugal-pikemen-1': 15, 'spain-pikemen-1': 5 }, [{ power: P, regiment: 'portugal-pikemen-1', medals: 1 }]]);
  // Пустое поле и ополчение под стеной, по которому не стреляют: потерь нет, очков тоже.
  for (const [game, to] of [[front([[P, 'levies', 2]]), 3], [front([[P, 'levies', 2]], { fort: 1 }), 3]] as const) {
    const { game: after, events } = resolveTurn(game, [hit(to, 'portugal-levies-1')]);
    assert.deepEqual([said(events, 'army/battle').length, points(after)], [1, { 'portugal-levies-1': 0 }]);
  }
});

test('Ш14: медаль даёт +10% к удару и замедляет потерю силы; с четырьмя полк держится, пока жив', () => {
  // Сила при потерях 40 и потери, с которых полк разбит.
  assert.deepEqual([0, 1, 2, 3, 4].map((m) => strengthOf(40, m)), [20, 30, 40, 50, 60]);
  assert.deepEqual([0, 1, 2, 3, 4].map(breakingPoint), [50, 57, 67, 80, 100]);
  for (const m of [0, 1, 2, 3, 4]) assert.ok(strengthOf(breakingPoint(m), m) === 0 && strengthOf(breakingPoint(m) - 1, m) > 0);
  // Удар пикинёра по пикинёру: 20, с медалями 22, 24, 26 и 28.
  const pike = (id: string, medals: number, losses = 0): Fighter => ({ id, kind: 'pikemen', losses, points: medals * 15 });
  const blow = (medals: number): number => 20 + 2 * medals;
  for (const m of [0, 1, 2, 3, 4]) {
    // Одного удара хватает ровно до этих потерь: при них бой кончается на первой рукопашной, в четвёртом раунде.
    assert.equal(battle([pike('a', m)], [pike('b', 0, 50 - blow(m))], 0).rounds, 4);
    if (m < 4) assert.ok(battle([pike('a', m)], [pike('b', 0, 50 - blow(m) - 1)], 0).rounds > 4);
  }
  // Разбитый с четырьмя медалями — 100 потерь: в области 8, одной среди чужих, бежать некуда, и он погиб.
  const post = front([[P, 'pikemen', 8, 99, 60], [S, 'knights', 3]]);
  const { events } = resolveTurn(patch(patch(post, 'civilians', { ...civ(post), forts: {} }), 'politics', { ...pol(post), owners: { ...pol(post).owners, 8: P } }), [hit(8, 'spain-knights-1')]);
  assert.deepEqual(said(events, 'army/battle')[0].losses.at(-1), { regiment: 'portugal-pikemen-1', from: 99, to: 100 });
  assert.deepEqual(said(events, 'army/died').map((d) => [d.regiment, d.reason]), [['portugal-pikemen-1', 'бой']]);
  // Потери 60 с тремя медалями — ещё не разбит и в атаку идёт, без медалей — нет.
  const order = hit(3, 'portugal-knights-1');
  assert.deepEqual([0, 45].map((n) => validate(front([[P, 'knights', 2, 60, n]]), order).ok), [false, true]);
});
