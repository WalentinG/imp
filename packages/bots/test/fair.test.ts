// Турнир «Честной карты»: свод «Честная карта», Ь27–Ь32. Сам турнир — npm run tournament:fair, здесь — его правила.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, PowerId } from '@imp/rules';
import { START_STOCK } from '@imp/rules/content';
import type { ArmyState } from '@imp/rules/modules/army';
import type { Bot } from '../src/index.ts';
import { ROUND } from '../tournament/deal.ts';
import { fair, seatedAt, worldOf, type FairWorld } from '../tournament/fair/game.ts';
import { areKitsEven, byPrice, gap, isEven, predicts, ranks, winsBy, winsOf } from '../tournament/fair/score.ts';
import { SIX } from '../tournament/maps.ts';

const even = worldOf('even', 1)!;
const skewed = worldOf('skewed', 1)!;
const modules = (game: Game) => game.state.modules as unknown as { politics: { owners: Record<string, string> }; stock: Record<PowerId, object>; civilians: { deposits: object } };

const regiments = (game: Game, power: PowerId): string[] => (game.state.modules as unknown as { army: ArmyState }).army.regiments.filter((r) => r.owner === power).map((r) => r.kind);

/** Мир, где победили эти места; null — партия без победы. */
const won = (prices: readonly number[], ...places: (number | null)[]): FairWorld =>
  ({ sample: 'even', world: 1, spread: 0.1, prices, games: places.map((place) => ({ place, turns: 100, held: [0, 0, 0, 0, 0, 0], characters: null })) });
const FALLING = [6, 5, 4, 3, 2, 1];
const RISING = [1, 2, 3, 4, 5, 6];

test('Ь27: две выборки — ровные миры до 10% и перекошенные 20–40%; склад и полки у всех равные; мир дважды не берётся', () => {
  assert.ok(even.report.spread <= 0.1);
  assert.ok(skewed.report.spread >= 0.2 && skewed.report.spread <= 0.4);
  // Доплата Ь26 в ровном мире есть, а в турнир не идёт.
  assert.ok(Object.keys((even.options.modules!.stock as { extra: object }).extra).length > 0);
  // Наборы Ь38 тоже: они едут за именем, а турнир проверяет карту.
  for (const world of [even, skewed]) {
    const game = seatedAt(world, SIX);
    const { stock } = modules(game);
    assert.deepEqual(Object.keys(game.state.settings.modules).sort(), ['army', 'politics', 'stock', 'trade', 'transport']);
    for (const power of SIX) assert.deepEqual([stock[power], regiments(game, power)], [stock.england, ['pikemen', 'bowmen']]);
    assert.equal((stock.england as { money: number }).money, START_STOCK.money);
  }
  // Мир 232 не выходит, и вместо него 233 не играется: у того свой номер.
  assert.equal(worldOf('even', 232), null);
});

test('Ь28: шесть партий на мир — каждая держава по разу на каждом месте, местность и руда остаются за местом', () => {
  const usual = modules(seatedAt(even, SIX));
  for (const seats of ROUND) {
    const game = seatedAt(even, seats);
    assert.deepEqual(game.grid, even.grid);
    assert.deepEqual(game.state.settings.powers, SIX);
    assert.deepEqual(modules(game).civilians.deposits, usual.civilians.deposits);
    for (const [province, owner] of Object.entries(usual.politics.owners)) {
      const place = SIX.findIndex((p) => p === owner);
      assert.equal(modules(game).politics.owners[province], place < 0 ? owner : seats[place]);
    }
  }
  // Играют одинаковые боты без характеров; итог — по местам, а не по именам: за ход у каждого места прежние области.
  const asked: [PowerId, unknown][] = [];
  const spy: Bot = (_, power, character) => (asked.push([power, character]), []);
  const { games, prices, world } = fair('even', even, spy, 1);
  assert.equal(world, 1);
  assert.deepEqual(prices, SIX.map((p) => even.report.powers[p]!.total));
  assert.equal(games.length, 6);
  for (const power of SIX) assert.equal(asked.filter(([p]) => p === power).length, 6);
  assert.ok(asked.every(([, character]) => character === undefined));
  for (const { held, place, characters } of games) assert.deepEqual([held, place, characters], [games[0]!.held, null, null]);
});

test('Ь29: места сравниваются по цене, от самого дорогого, а не по карте', () => {
  assert.deepEqual(byPrice(won([3, 9, 1, 7, 5, 2])), [1, 3, 4, 0, 5, 2]);
  // В одном мире дороже всех первое место, в другом — последнее: обе победы достались самому дорогому.
  assert.deepEqual(ranks([won(FALLING, 0), won(RISING, 5)]).map(({ share }) => share), [1, 0, 0, 0, 0, 0]);
});

test('Ь30: ровно, когда у каждого места по цене 16,7% побед ± 3 пункта', () => {
  const wins = (...counts: number[]): FairWorld[] => [won(FALLING, ...counts.flatMap((n, place) => Array<number>(n).fill(place)))];
  assert.ok(isEven(wins(100, 100, 100, 100, 100, 100)));
  assert.ok(isEven(wins(19, 17, 17, 17, 16, 14)));
  assert.ok(!isEven(wins(20, 16, 16, 16, 16, 16)));
  assert.ok(!isEven(wins(18, 18, 17, 17, 17, 13)));
});

test('Ь31: цена предсказывает победы, когда разница двух дорогих и двух дешёвых мест выше нуля вместе с интервалом', () => {
  const good = Array.from({ length: 10 }, () => won(FALLING, 0, 1, 0, 4, null, 2));
  assert.equal(gap(good).share, (3 - 1) / 5);
  assert.ok(predicts(good));
  assert.ok(!predicts(good.map(({ games }) => ({ ...won(RISING), games }))));
  // Разница есть, но миры спорят между собой — интервал захватывает ноль.
  const torn = [won(FALLING, 0, 0, 0), won(FALLING, 5, 5), won(FALLING, 0, 0, 0), won(FALLING, 5, 5)];
  assert.ok(gap(torn).share > 0 && !predicts(torn));
});

test('Ь41: набор едет за именем, доли побед считаются по имени, а не по земле', () => {
  for (const seats of ROUND) {
    const game = seatedAt(even, seats, true);
    assert.deepEqual([regiments(game, 'spain').length, regiments(game, 'france').length], [3, 2]);
  }
  const { games } = fair('kits', even, () => [], 1);
  assert.deepEqual(games.map((g) => g.seats), ROUND);
  // Все шесть побед на первом месте — у каждого имени по одной.
  const first = [{ ...even, ...won(FALLING), games: games.map((g) => ({ ...g, place: 0 })) }];
  assert.deepEqual([winsBy(first, 'spain').share, areKitsEven(first), isEven(first)], [1 / 6, true, false]);
  assert.ok(!areKitsEven([{ ...first[0]!, games: games.map((g) => ({ ...g, place: g.seats!.indexOf('spain') })) }]));
});

test('Ь32: разброс считается по мирам — шесть одинаковых партий одного мира не сужают интервал', () => {
  const places = [0, 1, 2, 0, 3, 0, 4, 5];
  const first = (list: FairWorld[]) => winsOf(list, () => [0]);
  const [one, six] = [places.map((p) => won(FALLING, p)), places.map((p) => won(FALLING, p, p, p, p, p, p))].map(first);
  assert.equal(one!.share, six!.share);
  assert.ok(Math.abs(one!.low - six!.low) < 1e-12 && Math.abs(one!.high - six!.high) < 1e-12);
});
