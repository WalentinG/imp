// Что наука открывает другим модулям: правила У15–У22 свода «Наука», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RECIPE_IDS, TECHS, TECH_IDS, type Good, type Ore, type TechId } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { yieldOf } from '../src/modules/civilians/api.ts';
import { levelCap } from '../src/modules/technology/api.ts';
import type { Interest } from '../src/modules/credit/api.ts';
import { links, type Shipment } from '../src/modules/transport/api.ts';
import { BUILDER, at, built, civ, cmd, cred, deal, duo, owing, patch, pol, shelf, solo, staff, stocked, studying, tec, turn } from './helpers.ts';

const P = 'portugal';
const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
/** Все науки, нужные для этой, и она сама. */
const upTo = (id: TechId): TechId[] => [...new Set([...TECHS[id].needs.flatMap(upTo), id])];

/** Строитель на разведанном холме (2,5), под которым эта руда, на клетке такого уровня; материалов вдоволь. */
function mine(ore: Ore, level: number, known: TechId[] = []): Game {
  const game = built(turn(solo({ stock: { start: { lumber: 40, castIron: 40 } } }), [cmd('move', BUILDER, 2, 5)]), { levels: [[2, 5, level]] });
  const hill = at(game, 2, 5);
  const state = civ(game);
  return studying(patch(game, 'civilians', { ...state, deposits: { ...state.deposits, [hill]: ore }, surveys: { [P]: { [hill]: ore } } }), { known });
}

test('У15: предел уровня — по науке о товаре клетки; без наук 1; готовый уровень работает и у незнающего владельца', () => {
  /** Предел товара после каждой науки, которая его двигает, в порядке таблицы. */
  const caps = (good: Good): number[] => TECH_IDS.filter((id) => good in TECHS[id].levels).map((id) => levelCap(tec(studying(solo(), { known: upTo(id) })), P, good));
  for (const good of ['grain', 'meat', 'wool', 'timber', 'iron', 'copper', 'tin'] as const) {
    assert.equal(levelCap(tec(solo()), P, good), 1, good);
    assert.deepEqual(caps(good), [2, 3, 4], good);
  }
  // Железо: уровень 1 без наук, второй — после своей науки, чужая наука не помогает.
  assert.equal(reason(mine('iron', 0), cmd('improve', BUILDER)), null);
  assert.equal(reason(mine('iron', 1, ['mineEngineering', 'copperTinMining']), cmd('improve', BUILDER)), 'нужна наука');
  assert.equal(reason(mine('iron', 1, upTo('ironMining')), cmd('improve', BUILDER)), null);
  // Предел местности наука не двигает: кустарник растёт только до 1 (К3).
  const scrub = turn(solo(), [cmd('move', BUILDER, 2, 4)]);
  assert.equal(reason(studying(built(scrub, { levels: [[2, 4, 1]] }), { known: upTo('circularSaw') }), cmd('improve', BUILDER)), 'предел уровня');
  // Испанская пашня уровня 3 перешла к Португалии, у которой наук нет: выработка прежняя, выше не поднять.
  const spain = built(duo(), { levels: [[5, 3, 3]] });
  const taken = turn(patch(spain, 'politics', { ...pol(spain), owners: { ...pol(spain).owners, 3: P } }), [cmd('move', BUILDER, 5, 3)]);
  assert.deepEqual(yieldOf(taken.board, civ(taken), at(taken, 5, 3)), { good: 'grain', amount: 3 });
  assert.equal(reason(taken, cmd('improve', BUILDER)), 'нужна наука');
});

test('У16: уголь без своей науки не строится вовсе, с ней — уровень 1', () => {
  assert.equal(reason(mine('coal', 0), cmd('improve', BUILDER)), 'нужна наука');
  assert.equal(reason(mine('coal', 0, upTo('coalMining')), cmd('improve', BUILDER)), null);
  assert.equal(reason(mine('coal', 1, upTo('coalMining')), cmd('improve', BUILDER)), 'нужна наука');
  const caps = (['coalMining', 'squareSetTimbering', 'largeCoalMines', 'safetyLamp'] as const).map((id) => levelCap(tec(studying(solo(), { known: upTo(id) })), P, 'coal'));
  assert.deepEqual(caps, [1, 2, 3, 4]); // У26: последний уровень — безопасная лампа
});

test('У17: пять рецептов открыты всегда, остальные пять — каждый своей наукой', () => {
  const produce = (recipe: string): Order => ({ power: P, order: 'produce', plan: { [recipe]: 0 } });
  const open = (...known: TechId[]): string[] => RECIPE_IDS.filter((id) => reason(studying(solo(), { known }), produce(id)) === null);
  const always = ['lumber', 'paper', 'castIron', 'clothWool', 'bronze'];
  assert.deepEqual(open(), always);
  const own = { cottonWeaving: 'clothCotton', crucibleProcess: 'steel', sugarRefining: 'sugar', cigarProduction: 'cigars', hatProduction: 'hats' };
  for (const [tech, recipe] of Object.entries(own)) assert.deepEqual(open(tech as TechId), [...always, recipe], tech);
  // Чужая наука рецепт не открывает.
  assert.equal(reason(studying(duo(), { known: ['crucibleProcess'] }, 'spain'), produce('steel')), 'рецепт steel закрыт, нужна наука');
});

test('У18: обучение на каждый уровень рабочих открывает своя наука', () => {
  const crew = staff(solo({ stock: { start: { paper: 10, money: 1000 } } }), { peasant: 1, apprentice: 1, journeyman: 1 });
  const open = (...known: TechId[]): string[] =>
    ['apprentice', 'journeyman', 'master'].filter((level) => reason(studying(crew, { known }), { power: P, order: 'train', plan: { [level]: 1 } }) === null);
  assert.deepEqual(open(), []);
  assert.deepEqual(open('apprenticeWorkers'), ['apprentice']);
  // Подмастерья учеников не требуют: у наук разные предшественники.
  assert.deepEqual(open(...upTo('trainedJourneymen')), ['journeyman']);
  assert.deepEqual(open(...upTo('masterArtisans')), ['apprentice', 'journeyman', 'master']);
});

test('У19: после своей науки все дороги державы, старые и новые, возят с уровнем 2, сразу и бесплатно', () => {
  const ROADS: TechId[] = ['roadConstruction'];
  /** Сколько зерна привезут по суше с пашен у столицы (1 + 1) и с пашни (5,3) уровня 3 у дороги. */
  const grain = (game: Game): number =>
    (resolveTurn(game, []).events.find((e) => e.type === 'transport/shipped' && (e.data as Shipment).power === P)!.data as Shipment).byLand.grain!;
  const levels: [number, number, number][] = [[5, 3, 3]];
  const old = built(solo(), { levels, roads: [[4, 4, 4, 3]] });
  assert.equal(grain(old), 2 + 1);
  const learned = studying(old, { known: ROADS });
  assert.equal(grain(learned), 2 + 2);
  assert.equal(resolveTurn(learned, []).events.some((e) => e.type === 'stock/spent' && 'lumber' in (e.data as { cost: object }).cost), false);
  // Дорога, построенная уже после открытия, стоит столько же и возит так же.
  const fresh = turn(studying(built(solo(), { levels }), { known: ROADS }), [cmd('road', 'portugal-engineer-1', 4, 3)]);
  assert.deepEqual([shelf(fresh).lumber, shelf(fresh).castIron, grain(fresh)], [9, 9, 2 + 2]);
  // К порту — тоже 2, по воде; чужая наука дорог не улучшает.
  const level = (game: Game, x: number, y: number) => links(game.board, pol(game), civ(game), tec(game), P).get(at(game, x, y))!;
  const port = built(solo(), { ports: [[1, 4]], roads: [[1, 4, 1, 5]] });
  assert.deepEqual([level(port, 2, 6).water, level(studying(port, { known: ROADS }), 2, 6).water], [1, 2]);
  const two = built(duo(), { roads: [[4, 4, 4, 3], [4, 3, 4, 2]] });
  assert.deepEqual([level(studying(two, { known: ROADS }, 'spain'), 4, 2).land, level(studying(two, { known: ROADS }), 4, 2).land], [1, 2]);
});

test('У20: после своей науки заявок на торгах — до 6 разных товаров вместо 3', () => {
  const bids = (n: number): Order => deal(P, Object.fromEntries(['coal', 'iron', 'tin', 'wool', 'copper', 'timber', 'cotton'].slice(0, n).map((good) => [good, 1])));
  const fairs = studying(solo(), { known: ['tradeFairs'] });
  assert.deepEqual([reason(solo(), bids(3)), reason(solo(), bids(4))], [null, 'заявок больше 3']);
  assert.deepEqual([reason(fairs, bids(6)), reason(fairs, bids(7))], [null, 'заявок больше 6']);
});

/** Португалия с таким долгом и доходом последних ходов; торговли нет, рабочих тоже. */
const debtor = (debt: number, incomes: number[], known: TechId[], rate = 10): Game =>
  studying(owing(stocked(staff(solo(), {}), { [P]: { money: -debt, limit: 9999 } }), { incomes, rate, inDebt: true }), { known });

test('У21: ссудное дело и банки поднимают предел долга, каждая на 25% среднего дохода, вниз один раз', () => {
  // За пять ходов с нынешним нулевым — 1004, в среднем 200,8: округли его до прибавки, вышло бы 250 и 300.
  const incomes = [77, 1000, 2, 1, 1];
  const limit = (...known: TechId[]): number => shelf(turn(debtor(0, incomes, known))).limit;
  assert.deepEqual([limit(), limit('moneyLending'), limit('banking'), limit('moneyLending', 'banking')], [200, 251, 251, 301]);
  // Наука, открытая в этом же ходу, действует сразу: research идёт раньше finance. До открытия остался $1.
  const result = resolveTurn(studying(debtor(0, incomes, ['landEnclosure']), { plan: { moneyLending: 80 }, saved: { moneyLending: 799 } }), []);
  assert.equal(result.events.some((e) => e.type === 'technology/learned'), true);
  assert.equal(shelf(result.game).limit, 251);
});

test('У22: они же снижают проценты, каждая на 2 пункта; сама ставка державы меняется как раньше', () => {
  const interest = (known: TechId[], rate = 10): Interest => resolveTurn(debtor(1000, [0, 0, 0, 0, 0], known, rate), []).events.find((e) => e.type === 'credit/interest')!.data as Interest;
  const both: TechId[] = ['moneyLending', 'banking'];
  assert.deepEqual([interest([]), interest(['moneyLending']), interest(['banking']), interest(both)].map(({ rate, sum }) => [rate, sum]), [[10, 100], [8, 80], [8, 80], [6, 60]]);
  assert.equal(interest(both, 5).sum, 10); // и при наименьшей ставке
  // Д12: долг больше половины предела — ставка выросла с 10 до 11, со скидкой и без неё.
  for (const known of [[], both]) assert.equal(cred(turn(debtor(1000, [0, 0, 0, 0, 0], known))).rate, 11);
});
