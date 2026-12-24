// Ь37–Ь40: стартовые наборы стран. Замер Ь41 — турнир, не тест.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, resolveTurn, type Game } from '@imp/rules';
import { START_STOCK, TECHS, type Bundle } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { INDUSTRY, type IndustryState } from '@imp/rules/modules/industry';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { BASE, KITS, kitPrice } from '../src/kits.ts';
import { POWERS } from '../src/names.ts';
import { extraStock } from '../src/stock.ts';
import { worlds, type Made } from './maps.ts';

/** Что у державы в начале партии. */
function startOf({ grid, options, seed }: Made, power: string) {
  const { modules } = createGame(grid, options, seed).state;
  const own = <T extends { readonly owner: string; readonly kind: string }>(list: readonly T[]): string[] => list.filter((x) => x.owner === power).map((x) => x.kind);
  return {
    stock: (modules[STOCK] as StockState)[power]!,
    peasants: (modules[INDUSTRY] as IndustryState).workers[power]!.peasant.total,
    units: (modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === power).map((u) => u.kind),
    regiments: own((modules[ARMY] as ArmyState).regiments),
    ships: own((modules[NAVY] as NavyState).ships),
    techs: (modules[TECHNOLOGY] as TechnologyState)[power]!.known,
  };
}
const some = worlds.slice(0, 10);

/** Сколько товара в основе: С2 и прибавка Ь37. */
const common = (good: string): number => ((START_STOCK as Record<string, number>)[good] ?? 0) + ((BASE.goods as Record<string, number>)[good] ?? 0);

test('Ь37: основа у всех одна — 4 крестьянина, две каракки, пикинёры и лучники, склад с лесом и рудой, инженер, строитель и старатель; меньше нет ни у кого', () => {
  for (const world of some)
    for (const power of world.options.powers) {
      const { stock, peasants, units, ships, regiments } = startOf(world, power);
      assert.equal(peasants, 4);
      assert.deepEqual(units, ['engineer', 'builder', 'explorer']);
      assert.deepEqual(ships.slice(0, 2), ['carrack', 'carrack']);
      assert.deepEqual(regiments.slice(0, 2), BASE.regiments);
      assert.ok(stock.timber >= 4 && stock.iron >= 6, power);
      for (const good of Object.keys({ ...START_STOCK, ...BASE.goods })) assert.ok(stock[good as keyof Bundle] >= common(good), `${power}: ${good}`);
    }
});

test('Ь37: сырья основы хватает занять всех крестьян на два хода, но не больше чем на три', () => {
  const work = BASE.goods.timber + BASE.goods.iron;
  assert.ok(work >= 2 * 4 && work <= 3 * 4);
  // Доска, бумага и чугун берут по две единицы: нечётный остаток лежал бы зря.
  assert.deepEqual([BASE.goods.timber % 2, BASE.goods.iron % 2], [0, 0]);
});

test('Ь56: первые десять ходов стартовая армия сыта, даже если держава не отдаёт приказов', () => {
  for (const { grid, options, seed } of some) {
    let game: Game = createGame(grid, options, seed);
    for (let turn = 1; turn <= 10; turn++) {
      const done = resolveTurn(game, []);
      assert.equal(done.status, 'done');
      for (const { type, data } of done.events) if (type === 'army/fed') assert.equal((data as { hungry: number }).hungry, 0, `ход ${turn}, ${(data as { power: string }).power}`);
      game = done.game;
    }
  }
});

test('Ь38: у каждой державы свой набор, и на старте он у неё есть сверх основы и доплаты Ь26; все стоят $2400, Англии — $2800', () => {
  assert.deepEqual(Object.keys(KITS).sort(), Object.keys(POWERS).sort());
  assert.equal(new Set(Object.values(KITS).map((kit) => JSON.stringify(kit))).size, 6);
  for (const [power, kit] of Object.entries(KITS)) assert.equal(kitPrice(kit), power === 'england' ? 2400 + 8 * 50 : 2400, power);
  for (const world of some) {
    const paid = extraStock(world.report);
    for (const power of world.options.powers) {
      const { goods, regiments = [], ships = [], techs = [] } = KITS[power]!;
      const start = startOf(world, power);
      for (const [good, n] of Object.entries(start.stock)) {
        if (good === 'limit') continue;
        const of = (bundle: Bundle | undefined): number => bundle?.[good as keyof Bundle] ?? 0;
        assert.equal(n, common(good) + of(goods) + of(paid[power]), `${power}: ${good}`);
      }
      assert.deepEqual([start.regiments.slice(2), start.ships.slice(2), start.techs], [regiments, ships, techs], power);
    }
  }
});

test('Ь39: товар — по START_PRICE, еда — $50, полк и корабль — по материалам, наука — $200 за ярус', () => {
  const price = (goods: Bundle, more = {}): number => kitPrice({ goods, ...more });
  assert.deepEqual([price({ cloth: 1 }), price({ iron: 1 }), price({ money: 70 })], [250, 100, 70]);
  assert.deepEqual([price({ grain: 1 }), price({ meat: 1 }), price({ fish: 1 })], [50, 50, 50]);
  // Пикинёры — ткань и чугун, каракка — 5 досок, чугун и 2 ткани.
  assert.deepEqual([price({}, { regiments: ['pikemen'] }), price({}, { ships: ['carrack'] })], [500, 2000]);
  // Сеялка — ярус 2.
  assert.deepEqual([price({}, { techs: ['landEnclosure'] }), price({}, { techs: ['landEnclosure', 'seedDrill'] })], [200, 600]);
});

test('Ь40: не больше одного полка, одного корабля и двух наук яруса 1; на полк и на корабль — по 16 зерна', () => {
  for (const [power, { goods, regiments = [], ships = [], techs = [] }] of Object.entries(KITS)) {
    assert.ok(regiments.length <= 1 && ships.length <= 1 && techs.length <= 2, power);
    assert.ok(techs.every((id) => TECHS[id].tier === 1), power);
    assert.ok((goods.grain ?? 0) >= 16 * (regiments.length + ships.length), power);
  }
});
