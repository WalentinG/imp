// Что наука открывает другим модулям: правила У15–У22 свода «Наука», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, type Good, type Ore, type TechId } from '../src/content/index.ts';
import { validate, type Game, type Order } from '../src/index.ts';
import { yieldOf } from '../src/modules/civilians/api.ts';
import { levelCap, type TechnologyState } from '../src/modules/technology/api.ts';
import { BUILDER, at, built, civ, cmd, duo, patch, pol, solo, studying, turn } from './helpers.ts';

const P = 'portugal';
const reason = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};
const science = (game: Game): TechnologyState => game.state.modules.technology as TechnologyState;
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
  const caps = (good: Good): number[] => TECH_IDS.filter((id) => good in TECHS[id].levels).map((id) => levelCap(science(studying(solo(), { known: upTo(id) })), P, good));
  for (const good of ['grain', 'meat', 'wool', 'timber', 'iron', 'copper', 'tin'] as const) {
    assert.equal(levelCap(science(solo()), P, good), 1, good);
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
  const caps = (['coalMining', 'squareSetTimbering', 'largeCoalMines'] as const).map((id) => levelCap(science(studying(solo(), { known: upTo(id) })), P, 'coal'));
  assert.deepEqual(caps, [1, 2, 3]);
});
