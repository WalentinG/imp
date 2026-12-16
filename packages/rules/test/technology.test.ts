// Наука: правила У1–У14 свода «Наука».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, isNewWorldTech, type TechId } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type TurnResult } from '../src/index.ts';
import { duo, research, sci, shelf, solo, stocked, studying, trio, turn, unlucky } from './helpers.ts';

const P = 'portugal';
/** Науки без двадцати новых: те — в technologyNewWorld.test.ts. */
const OLD = TECH_IDS.filter((id) => !isNewWorldTech(id));
const ok = (game: Game, plan: object): boolean => validate(game, research(plan)).ok;
const why = (game: Game, plan: unknown): string => {
  const verdict = validate(game, research(plan as object));
  return verdict.ok ? 'принят' : verdict.reason;
};
const data = (result: TurnResult, type: string): any[] => result.events.filter((e) => e.type === type).map((e) => e.data);

test('таблица наук без Нового Света: 87 штук, сумма ярусов 317, предшественники существуют, кругов нет, ярусы как в своде', () => {
  assert.equal(OLD.length, 87);
  assert.equal(OLD.reduce((sum, id) => sum + TECHS[id].tier, 0), 317);
  // Предшественник всегда ярусом ниже: значит, кругов нет.
  for (const id of TECH_IDS) for (const need of TECHS[id].needs) assert.ok(TECHS[need].tier < TECHS[id].tier, `${need} → ${id}`);
  const tiers: Record<number, TechId[]> = {
    1: ['landEnclosure', 'cropRotation', 'sawMill', 'mineEngineering', 'cottonWeaving', 'sugarRefining', 'cigarProduction', 'hatProduction', 'merchantCompanies', 'diplomaticExpertise', 'superiorHullDesign'],
    2: ['seedDrill', 'animalHusbandry', 'sheepRanching', 'windSawMill', 'ironMining', 'copperTinMining', 'coalMining', 'apprenticeWorkers', 'tradeFairs', 'moneyLending', 'printingPress', 'organisedRegiments', 'recruitSteppeHorsemen', 'navigation', 'convoying'],
    3: ['moldboardPlow', 'steamInMining', 'largeCopperTinMines', 'squareSetTimbering', 'trainedJourneymen', 'roadConstruction', 'university', 'nationalBureaucracy', 'improvedInfantryTactics', 'improvedIronWeapons', 'weaponCraftsmanship', 'improvedCavalryTactics', 'horseArtillery', 'siegeEngineering', 'improvedSailDesign', 'largeHulls', 'privateeringCompanies'],
    4: ['cattleBreeding', 'sheepBreeding', 'circularSaw', 'largeCoalMines', 'crucibleProcess', 'masterArtisans', 'industrialMachinery', 'earlySteamEngine', 'hussars', 'modernForts', 'heavyEmplacedArtillery', 'propaganda', 'advancedHullDesign', 'shipOfTheLine'],
    5: ['spinningJenny', 'efficientExtraction', 'banking', 'industrialFunding', 'laterSteamEngine', 'earlyRifles', 'bayonet', 'explosives', 'improvedCavalryWeapons', 'artilleryTactics', 'heavyArtillery', 'nationalism', 'clipperShips', 'paddlewheels', 'riverboats'],
    6: ['industrialIronMining', 'emplacedSiegeGuns', 'modernMilitaryFunding', 'longRangeRifles', 'needleGun', 'scouting', 'repeatingCarbines', 'dynamite', 'empireBuilding', 'merchantSteamships', 'advancedIronWorking'],
    7: ['eliteTraining', 'fieldArtillery', 'highGradeSteel', 'safetyLamp'],
  };
  for (const [tier, ids] of Object.entries(tiers)) assert.deepEqual(OLD.filter((id) => TECHS[id].tier === Number(tier)), ids, `ярус ${tier}`);
});

test('У4: цена — $200 за ярус; ярус на 1 больше самого высокого из предшественников', () => {
  assert.deepEqual([TECHS.sawMill.tier, TECHS.sawMill.price], [1, 200]);
  assert.deepEqual([TECHS.cattleBreeding.tier, TECHS.cattleBreeding.price], [4, 800]); // животноводство — 2, университет — 3
  assert.deepEqual([TECHS.industrialIronMining.tier, TECHS.industrialIronMining.price], [6, 1200]);
  assert.equal(OLD.reduce((sum, id) => sum + TECHS[id].price, 0), 63_400);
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

test('У8: один бросок на проект; шанс — вклад к двум ценам без накопленного, у последнего взноса — наверняка', () => {
  /** Доля открытий на 2000 разных потоках случайности. */
  const share = (saved: number): number => {
    const game = studying(solo(), { plan: { sawMill: 40 }, saved: { sawMill: saved } });
    let hits = 0;
    for (let n = 0; n < 2000; n++)
      if (sci(turn({ ...game, state: { ...game.state, rng: { ...game.state.rng, technology: n * 7919 } } })).known.length) hits++;
    return hits / 2000;
  };
  for (const [saved, chance] of [[0, 0.1], [200, 0.2], [320, 0.5]] as const) assert.ok(Math.abs(share(saved) - chance) < 0.03, `накоплено ${saved}: ${share(saved)}`);
  assert.equal(share(360), 1);

  const missed = resolveTurn(unlucky(studying(solo(), { saved: { sawMill: 100 } })), [research({ sawMill: 40 })]);
  assert.deepEqual(data(missed, 'technology/advanced'), [{ power: P, tech: 'sawMill', paid: 40, gain: 40, saved: 140 }]);
  assert.equal(sci(missed.game).saved.sawMill, 140);

  // Вклада нет — нет и броска: поток случайности на месте.
  const idle = resolveTurn(solo(), [research({ sawMill: 0 })]);
  assert.equal(idle.game.state.rng.technology, solo().state.rng.technology);
  assert.deepEqual(data(idle, 'technology/advanced'), []);
});

test('У9: каждая другая держава, знающая науку, даёт проекту 1% цены за ход, и без денег; без проекта знания не приходят', () => {
  const gains = (plan: object, ...wise: string[]): number[] =>
    data(resolveTurn(wise.reduce((g, power) => studying(g, { known: ['sawMill', 'windSawMill'] }, power), unlucky(studying(trio(), { known: ['sawMill'] }))), [research(plan)]), 'technology/advanced').map((d) => d.gain);
  assert.deepEqual(gains({ windSawMill: 0 }), []);
  assert.deepEqual(gains({ windSawMill: 0 }, 'spain'), [4]);
  assert.deepEqual(gains({ windSawMill: 0 }, 'spain', 'france'), [8]);
  assert.deepEqual(gains({ windSawMill: 80 }, 'spain', 'france'), [88]);
  assert.deepEqual(gains({}, 'spain', 'france'), []);
});

test('У10: открытие этого хода помогает соседям только со следующего', () => {
  // Португалия считается раньше Испании и открывает наверняка.
  const game = studying(unlucky(duo()), { plan: { sawMill: 40 }, saved: { sawMill: 360 } });
  const first = resolveTurn(game, [research({ sawMill: 0 }, 'spain')]);
  assert.deepEqual(sci(first.game).known, ['sawMill']);
  assert.deepEqual(data(first, 'technology/advanced'), []);
  assert.deepEqual(data(resolveTurn(first.game, []), 'technology/advanced'), [{ power: 'spain', tech: 'sawMill', paid: 0, gain: 2, saved: 2 }]);
});

test('У11: открытая наука остаётся навсегда, проект уходит из плана и освобождает место', () => {
  const game = studying(solo(), { plan: { sawMill: 40, cropRotation: 0, landEnclosure: 0 }, saved: { sawMill: 360 } });
  const done = resolveTurn(game, []);
  assert.deepEqual(data(done, 'technology/learned'), [{ power: P, tech: 'sawMill' }]);
  assert.deepEqual(sci(done.game), { known: ['sawMill'], plan: { cropRotation: 0, landEnclosure: 0 }, saved: {} });
  const next = resolveTurn(done.game, [research({ cropRotation: 0, landEnclosure: 0, windSawMill: 0 })]);
  assert.deepEqual(data(next, 'engine/orderRejected'), []);
  assert.deepEqual(data(next, 'stock/spent').filter((c) => c.cost.money), []);
  assert.deepEqual(sci(turn(next.game, [research({})])).known, ['sawMill']);
});

test('У12: печатный станок и промышленное финансирование дают по +25% к вкладу деньгами, вниз; на чужие знания — нет', () => {
  const gain = (known: TechId[], paid: number, wise = false): number => {
    const game = studying(unlucky(duo()), { known });
    return data(resolveTurn(wise ? studying(game, { known: ['cropRotation'] }, 'spain') : game, [research({ cropRotation: paid })]), 'technology/advanced')[0].gain;
  };
  assert.deepEqual([gain([], 40), gain(['printingPress'], 40), gain(['industrialFunding'], 40), gain(['printingPress', 'industrialFunding'], 40)], [40, 50, 50, 60]);
  assert.equal(gain(['printingPress'], 39), 48); // 48,75
  assert.equal(gain(['printingPress'], 40, true), 52);
});

test('У13: университет даёт четвёртый проект', () => {
  const plan = { landEnclosure: 0, sawMill: 0, cropRotation: 0, mineEngineering: 0 };
  assert.deepEqual([ok(solo(), plan), ok(studying(solo(), { known: ['university'] }), plan)], [false, true]);
  assert.equal(why(studying(solo(), { known: ['university'] }), { ...plan, hatProduction: 0 }), 'проектов больше, чем мест');
});

test('У14: technology.known — науки, известные всем с начала; предшественники не проверяются, неизвестное имя — ошибка', () => {
  assert.deepEqual(sci(solo()).known, []);
  const game = duo({ technology: { known: ['steamInMining', 'sawMill'] } });
  for (const power of [P, 'spain']) assert.deepEqual(sci(game, power).known, ['steamInMining', 'sawMill']);
  assert.throws(() => solo({ technology: { known: ['alchemy'] } }), /нет науки alchemy/);
});
