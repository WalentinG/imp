// Цена объявления войны: правила Ы6 и Ы7 свода «Договоры», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/index.ts';
import { pairKey, standingOf } from '../src/modules/diplomacy/api.ts';
import { patch, trio } from './helpers.ts';
import { dip, foe, lands, said, step, ties } from './lands.ts';

/** Отношения держав: standings(trio(), { 'spain|france': 60 }). */
const standings = (game: Game, part: Record<string, number>): Game => patch(game, 'diplomacy', { ...dip(game), standing: { ...dip(game).standing, ...part } });
const at = (game: Game, a: string, b: string): number => standingOf(dip(game), a, b);

test('Ы6: объявивший войну теряет 10 отношений с каждым другом жертвы — державой, малой страной, союзником', () => {
  // Державы: у Испании с Францией 60, с Португалией 0. Португалия бьёт Испанию: с Францией −10, с Испанией −20 (Ы5).
  const first = step(standings(trio(), { [pairKey('spain', 'france')]: 60 }), [foe('spain')]);
  assert.deepEqual([at(first.game, 'portugal', 'france'), at(first.game, 'portugal', 'spain')], [-10, -20]);
  assert.deepEqual(said(first.events, 'diplomacy/standing').map((d) => [d.a, d.b, d.to]), [['portugal', 'spain', -20], ['france', 'portugal', -10]]);
  // Друг от 50, не от 49.
  assert.equal(at(step(standings(trio(), { [pairKey('spain', 'france')]: 49 }), [foe('spain')]).game, 'portugal', 'france'), 0);
  // Жертва — малая страна: её друг — держава с отношениями от 50.
  const alba = step(ties(lands(), { relations: { spain: { alba: 55 } } }), [foe('alba')]);
  assert.equal(at(alba.game, 'portugal', 'spain'), -10);
  assert.equal(dip(step(ties(lands(), { relations: { spain: { alba: 49 } } }), [foe('alba')]).game).standing[pairKey('portugal', 'spain')], 0);
  // Друг державы — малая страна: с ней отношения падают на 10, но не ниже нуля (А6).
  const bern = (n: number) => dip(step(ties(lands(), { relations: { spain: { bern: 50 }, portugal: { bern: n } } }), [foe('spain')]).game).relations.portugal!.bern;
  assert.deepEqual([bern(30), bern(4)], [20, 0]);
});

test('Ы7: державы, у которых с жертвой отношения ниже нуля, относятся к объявившему на 5 лучше', () => {
  const game = standings(trio(), { [pairKey('spain', 'france')]: -10 });
  const { game: after } = step(game, [foe('spain')]);
  assert.equal(at(after, 'portugal', 'france'), 5);
  // Нуль не в счёт; малая страна об отношениях ниже нуля не знает.
  assert.equal(at(step(trio(), [foe('spain')]).game, 'portugal', 'france'), 0);
  assert.equal(at(step(standings(lands(), { [pairKey('portugal', 'spain')]: -10 }), [foe('alba')]).game, 'portugal', 'spain'), -9);
});
