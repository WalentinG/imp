// Наука: правила У1–У14 свода «Наука».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, type TechId } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type TurnResult } from '../src/index.ts';
import { duo, research, sci, shelf, solo, stocked, studying, turn } from './helpers.ts';

const P = 'portugal';
const ok = (game: Game, plan: object): boolean => validate(game, research(plan)).ok;
const why = (game: Game, plan: unknown): string => {
  const verdict = validate(game, research(plan as object));
  return verdict.ok ? 'принят' : verdict.reason;
};
const data = (result: TurnResult, type: string): any[] => result.events.filter((e) => e.type === type).map((e) => e.data);

test('таблица наук: 39 штук, предшественники существуют, кругов нет, ярусы как в разделе 4 свода', () => {
  assert.equal(TECH_IDS.length, 39);
  // Предшественник всегда ярусом ниже: значит, кругов нет.
  for (const id of TECH_IDS) for (const need of TECHS[id].needs) assert.ok(TECHS[need].tier < TECHS[id].tier, `${need} → ${id}`);
  const tiers: Record<number, TechId[]> = {
    1: ['landEnclosure', 'cropRotation', 'sawMill', 'mineEngineering', 'cottonWeaving', 'sugarRefining', 'cigarProduction', 'hatProduction', 'merchantCompanies'],
    2: ['seedDrill', 'animalHusbandry', 'sheepRanching', 'windSawMill', 'ironMining', 'copperTinMining', 'coalMining', 'apprenticeWorkers', 'tradeFairs', 'moneyLending', 'printingPress'],
    3: ['moldboardPlow', 'steamInMining', 'largeCopperTinMines', 'squareSetTimbering', 'trainedJourneymen', 'roadConstruction', 'university'],
    4: ['cattleBreeding', 'sheepBreeding', 'circularSaw', 'largeCoalMines', 'crucibleProcess', 'masterArtisans', 'industrialMachinery'],
    5: ['spinningJenny', 'efficientExtraction', 'banking', 'industrialFunding'],
    6: ['industrialIronMining'],
  };
  for (const [tier, ids] of Object.entries(tiers)) assert.deepEqual(TECH_IDS.filter((id) => TECHS[id].tier === Number(tier)), ids, `ярус ${tier}`);
});

test('У4: цена — $200 за ярус; ярус на 1 больше самого высокого из предшественников', () => {
  assert.deepEqual([TECHS.sawMill.tier, TECHS.sawMill.price], [1, 200]);
  assert.deepEqual([TECHS.cattleBreeding.tier, TECHS.cattleBreeding.price], [4, 800]); // животноводство — 2, университет — 3
  assert.deepEqual([TECHS.industrialIronMining.tier, TECHS.industrialIronMining.price], [6, 1200]);
  assert.equal(TECH_IDS.reduce((sum, id) => sum + TECHS[id].price, 0), 21_200);
});

test('У1: изучать можно науку из таблицы, которую держава не знает и все предшественники которой знает', () => {
  assert.equal(ok(solo(), { landEnclosure: 40 }), true);
  assert.equal(why(solo(), { alchemy: 1 }), 'нет науки alchemy');
  assert.equal(why(solo(), { toString: 1 }), 'нет науки toString');
  assert.equal(why(studying(solo(), { known: ['landEnclosure'] }), { landEnclosure: 1 }), 'наука landEnclosure уже известна');
  assert.equal(ok(studying(solo(), { known: ['landEnclosure'] }), { apprenticeWorkers: 1 }), false); // нужна и очистка сахара
  assert.equal(ok(studying(solo(), { known: ['landEnclosure', 'sugarRefining'] }), { apprenticeWorkers: 1 }), true);
});

test('У2: одновременно не больше трёх проектов, проект с нулём тоже занимает место', () => {
  assert.equal(ok(solo(), { landEnclosure: 1, sawMill: 1, cropRotation: 0 }), true);
  assert.equal(why(solo(), { landEnclosure: 1, sawMill: 1, cropRotation: 1, mineEngineering: 0 }), 'проектов больше, чем мест');
});

test('У3: приказ задаёт план целиком, план держится до нового; из двух приказов действует первый', () => {
  for (const plan of [undefined, null, 5, ['sawMill'], { sawMill: -1 }, { sawMill: 1.5 }, { sawMill: '5' }]) assert.equal(ok(solo(), plan as object), false);
  const started = resolveTurn(solo(), [research({ sawMill: 2, cropRotation: 0 }), research({ landEnclosure: 1 })]);
  assert.deepEqual(sci(started.game).plan, { sawMill: 2, cropRotation: 0 });
  assert.deepEqual(data(started, 'technology/orderDropped').map((d) => d.order.plan), [{ landEnclosure: 1 }]);
  const next = resolveTurn(started.game, []);
  assert.deepEqual(data(next, 'stock/spent').filter((c) => c.cost.money).map((c) => c.cost), [{ money: 2 }]);
  assert.deepEqual(sci(turn(next.game, [research({ landEnclosure: 1 })])).plan, { landEnclosure: 1 });
  assert.deepEqual(sci(turn(next.game, [research({})])).plan, {});
});

test('У5: за ход в проект — не больше пятой части его цены', () => {
  assert.deepEqual([ok(solo(), { sawMill: 40 }), ok(solo(), { sawMill: 41 })], [true, false]);
  const game = studying(solo(), { known: ['sawMill'] });
  assert.deepEqual([ok(game, { windSawMill: 80 }), ok(game, { windSawMill: 81 })], [true, false]);
});

test('У6: деньги списываются в фазе 0 по проекту, в порядке плана, после отрядов; на что не хватило, остаётся в плане с накопленным', () => {
  const rich = (money: number, limit = 0): Game => stocked(solo(), { [P]: { money, limit } });
  assert.deepEqual([ok(rich(79), { sawMill: 40, cropRotation: 40 }), ok(rich(80), { sawMill: 40, cropRotation: 40 })], [false, true]);
  assert.equal(ok(rich(-20, 100), { sawMill: 40, cropRotation: 40 }), true); // Д8: вместе с пределом долга
  const plan = { sawMill: 40, landEnclosure: 30, cropRotation: 10 };
  const game = studying(rich(550), { saved: { landEnclosure: 7 } });
  const result = resolveTurn(game, [research(plan), { power: P, order: 'hire', kind: 'builder' }]);
  // $500 ушло на отряд, $40 — на лесопилку, огораживанию $30 не хватило, севообороту $10 хватило.
  assert.deepEqual(data(result, 'stock/spent').map((c) => c.cost.money).filter(Boolean), [500, 40, 10]);
  assert.deepEqual(data(result, 'stock/refused').map((c) => c.cost), [{ money: 30 }]);
  assert.equal(shelf(result.game).money, 0);
  assert.equal(sci(result.game).plan.landEnclosure, 30);
  assert.equal(sci(result.game).saved.landEnclosure, 7);
});

test('У7: проект, которого нет в новом плане, отменён: накопленное пропадает, деньги не возвращаются', () => {
  const game = studying(solo(), { plan: { sawMill: 0, cropRotation: 0 }, saved: { sawMill: 100, cropRotation: 50 } });
  const after = turn(game, [research({ cropRotation: 0 })]);
  assert.deepEqual(sci(after).saved, { cropRotation: 50 });
  assert.equal(shelf(after).money, shelf(game).money);
  assert.deepEqual(sci(turn(after, [research({ sawMill: 0, cropRotation: 0 })])).saved, { cropRotation: 50 });
  assert.deepEqual(sci(turn(game)).saved, { sawMill: 100, cropRotation: 50 }); // без приказа ничего не теряется
});

test('У14: technology.known — науки, известные всем с начала; предшественники не проверяются, неизвестное имя — ошибка', () => {
  assert.deepEqual(sci(solo()).known, []);
  const game = duo({ technology: { known: ['steamInMining', 'sawMill'] } });
  for (const power of [P, 'spain']) assert.deepEqual(sci(game, power).known, ['steamInMining', 'sawMill']);
  assert.throws(() => solo({ technology: { known: ['alchemy'] } }), /нет науки alchemy/);
});
