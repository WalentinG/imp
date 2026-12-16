// Города Нового Света: правило Й36 свода «Новый Свет». Карта — test/tribes.ts: Теночтитлан (4,4) — город области 6, Тула (2,2) — области 7.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TechId } from '../src/content/index.ts';
import { resolveTurn, type Game } from '../src/index.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { at, built, civ, fleet, patch, pol } from './helpers.ts';
import { TRIBES, tribes } from './tribes.ts';

const P = 'portugal';
const ALL: TechId[] = ['cottonWeaving', 'sugarRefining', 'cigarProduction', 'hatProduction'];

/** Оба города улучшены; порты стоят у городов и у полей, поэтому всё едет морем. */
function towns({ known = ALL, owner = P, modules = {} as object } = {}): Game {
  const game = built(tribes({ technology: { known }, ...fleet(40), ...modules }), {
    levels: [[1, 3, 4], [1, 4, 4], [2, 3, 4], [7, 4, 4], [1, 0, 4], [2, 0, 4], [1, 2, 4], [8, 2, 4]],
    ports: [[4, 4], [1, 3], [1, 4], [2, 3], [7, 4], [2, 2], [1, 0], [2, 0], [1, 2], [8, 2]],
  });
  const taken = patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, 6: owner, 7: owner } });
  return patch(taken, 'civilians', { ...civ(taken), towns: [at(game, 4, 4), at(game, 2, 2)] });
}
function goods(game: Game): Record<string, number> {
  const { byWater, lost } = resolveTurn(game, []).events.find((e) => e.type === 'transport/shipped' && (e.data as Shipment).power === P)!.data as Shipment;
  return Object.fromEntries((['cotton', 'sugarCane', 'tobacco', 'furs', 'cloth', 'sugar', 'cigars', 'hats'] as const).map((good) => [good, (byWater[good] ?? 0) + (lost[good] ?? 0)]));
}

test('Й36: улучшенный город Нового Света на своей земле делает ещё ткань из хлопка, сахар, сигары и шляпы', () => {
  const raw = { cotton: 8, sugarCane: 12, tobacco: 5, furs: 9 };
  const none = { cloth: 0, sugar: 0, cigars: 0, hats: 0 };
  // Область 6: 8 тростника, 5 табака, 4 хлопка; область 7: 9 мехов, 4 тростника, 4 хлопка. Табак и мех у самих городов — уровня 1 с начала партии (З2).
  // Сырьё не тратится, остаток пропадает (Ж11).
  assert.deepEqual(goods(towns()), { ...raw, cloth: 2, sugar: 3, cigars: 1, hats: 2 });
  // Закрытый рецепт город не делает (Ж13).
  assert.deepEqual(goods(towns({ known: ['sugarRefining'] })), { ...raw, ...none, sugar: 3 });
  assert.deepEqual(goods(towns({ known: [] })), { ...raw, ...none });
  // Земля племени — не своя.
  assert.deepEqual(Object.values(goods(towns({ owner: 'aztec' }))).filter(Boolean), []);
  // Та же область 7, но в Старом Свете: её город этих рецептов не знает, у области 6 всё прежнее. Стартового меха у Тулы нет: она не город племени.
  const old = { ...TRIBES, powers: { ...TRIBES.powers, portugal: { provinces: [1, 2, 7], capital: [2, 9] } }, tribes: { aztec: { provinces: [6] }, tupi: { provinces: [8] } } };
  assert.deepEqual(goods(towns({ modules: { politics: old } })), { ...raw, furs: 8, cloth: 1, sugar: 2, cigars: 1, hats: 0 });
});
