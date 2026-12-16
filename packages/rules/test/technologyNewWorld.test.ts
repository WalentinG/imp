// Науки Нового Света: правила Й46–Й49 свода «Новый Свет», раздел 8. Карта — test/tribes.ts, без Нового Света — Португалия.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, isNewWorldTech, type Good, type TechId } from '../src/content/index.ts';
import { levelCap, merchantsOpen } from '../src/modules/technology/api.ts';
import { validate, type Game } from '../src/index.ts';
import { BUILDER, EXPLORER, at, built, civ, cmd, patch, pol, research, sci, solo, studying, tec, turn } from './helpers.ts';
import { tribes } from './tribes.ts';

const P = 'portugal';
const why = (game: Game, id: TechId, power = P): string | null => {
  const verdict = validate(game, research({ [id]: 0 }, power));
  return verdict.ok ? null : verdict.reason;
};
/** Португалия уже открыла эти клетки. */
const seeing = (game: Game, ...xy: [number, number][]): Game => patch(game, 'civilians', { ...civ(game), seen: { ...civ(game).seen, [P]: xy.map(([x, y]) => at(game, x, y)).sort((a, b) => a - b) } });

/** Товар → где он на карте и какая прежняя наука его ждёт. */
const WAITING = [
  ['cotton', [8, 2], 'cottonWeaving'],
  ['sugarCane', [1, 2], 'sugarRefining'],
  ['tobacco', [6, 4], 'cigarProduction'],
  ['furs', [1, 0], 'hatProduction'],
] as const;

test('Й46: науку «НС» изучают, когда держава сама открыла клетку с этим товаром', () => {
  for (const [good, [x, y], id] of WAITING) {
    assert.equal(why(tribes(), id), `для ${id} сначала нужно найти в Новом Свете: ${good}`);
    const game = seeing(tribes(), [x, y]);
    assert.equal(why(game, id), null, id);
    assert.notEqual(why(game, id, 'spain'), null, id); // чужое открытие не помогает
    for (const [, , other] of WAITING) if (other !== id) assert.notEqual(why(game, other), null, `${good} → ${other}`);
  }
  assert.equal(why(tribes(), 'sawMill'), null); // у остальных наук условия нет
  // У14: науку, известную с начала, искать не надо.
  assert.equal(why(tribes({ technology: { known: ['sugarRefining', 'landEnclosure'] } }), 'apprenticeWorkers'), null);
});

/** Под холмом (6,3) лежит это; старатель за ход туда дошёл и разведал клетку (Й9). */
function dug(ore: 'silver' | 'iron' | null): Game {
  const game = studying(seeing(tribes(), [6, 3]), { known: ['mineEngineering'] });
  const { [at(game, 6, 3)]: _, ...deposits } = civ(game).deposits;
  return turn(patch(game, 'civilians', { ...civ(game), deposits: ore ? { ...deposits, [at(game, 6, 3)]: ore } : deposits }), [cmd('move', EXPLORER, 6, 3)]);
}

test('Й46: руду надо разведать: старатель, нашедший серебро, открывает дорогу к «драгоценным металлам»', () => {
  const closed = 'для preciousMetals сначала нужно найти в Новом Свете: silver или gold';
  // Клетка открыта, серебро под ней есть, но старатель там ещё не был.
  const seen = seeing(studying(tribes(), { known: ['mineEngineering'] }), [6, 3]);
  assert.equal(why(patch(seen, 'civilians', { ...civ(seen), deposits: { [at(seen, 6, 3)]: 'silver' } }), 'preciousMetals'), closed);
  assert.deepEqual([why(dug('iron'), 'preciousMetals'), why(dug(null), 'preciousMetals')], [closed, closed]);
  const game = dug('silver');
  assert.equal(why(game, 'preciousMetals'), null);
  assert.notEqual(why(studying(game, { known: ['mineEngineering'] }, 'spain'), 'preciousMetals', 'spain'), null);
  assert.deepEqual(sci(turn(game, [research({ preciousMetals: 0 })])).plan, { preciousMetals: 0 });
});

const NEW = TECH_IDS.filter(isNewWorldTech);

test('Й47: на карте без Нового Света условия «НС» и предшественники Й49 не действуют, двадцати наук нет', () => {
  for (const [, , id] of WAITING) assert.equal(why(solo(), id), null, id);
  assert.equal(why(studying(solo(), { known: ['earlySteamEngine'] }), 'riverboats'), null);
  assert.equal(why(studying(solo(), { known: ['banking', 'modernForts'] }), 'modernMilitaryFunding'), null);
  for (const id of NEW) assert.equal(why(studying(solo(), { known: TECHS[id].needs as TechId[] }), id), `нет науки ${id}`);
  assert.throws(() => solo({ technology: { known: ['furTrapping'] } }), /нет науки furTrapping/);
  assert.deepEqual(sci(tribes({ technology: { known: ['furTrapping'] } })).known, ['furTrapping']);
});

test('раздел 8: 20 новых наук, сумма ярусов 62, $12 400; всё дерево — 107 наук и $75 800', () => {
  const sum = (ids: readonly TechId[], what: 'tier' | 'price'): number => ids.reduce((n, id) => n + TECHS[id][what], 0);
  assert.deepEqual([NEW.length, sum(NEW, 'tier'), sum(NEW, 'price')], [20, 62, 12_400]);
  assert.deepEqual([TECH_IDS.length, sum(TECH_IDS, 'tier'), sum(TECH_IDS, 'price')], [107, 379, 75_800]);
  assert.deepEqual(NEW.map((id) => TECHS[id].tier), [1, 2, 4, 1, 2, 3, 1, 3, 5, 1, 6, 1, 3, 4, 2, 4, 7, 1, 4, 7]);
});

test('Й48: двадцать наук поднимают уровни клеток Нового Света со второго до четвёртого', () => {
  const chains: Partial<Record<Good, TechId[]>> = {
    cotton: ['cottonPlanting', 'largeCotton', 'cottonGin'],
    sugarCane: ['sugarPlanting', 'largeSugar', 'sugarIndustry'],
    tobacco: ['tobaccoPlanting', 'largeTobacco', 'tobaccoIndustry'],
    furs: ['furTrapping', 'riverboats', 'excessiveTrapping'],
    spices: ['improvedSeaRoutes', 'largeSpices', 'foodPreservation'],
    silver: ['preciousMetals', 'metalsExtraction', 'amalgamation'],
    gold: ['preciousMetals', 'metalsExtraction', 'amalgamation'],
    gems: ['preciousStones', 'largeStones', 'geologicalProspecting'],
    diamonds: ['preciousStones', 'largeStones', 'geologicalProspecting'],
  };
  for (const [good, ids] of Object.entries(chains) as [Good, TechId[]][]) {
    const caps = [0, 1, 2, 3].map((n) => levelCap(tec(studying(tribes(), { known: ids.slice(0, n) })), P, good));
    assert.deepEqual(caps, [1, 2, 3, 4], good);
  }
  assert.deepEqual(new Set(Object.values(chains).flat()), new Set([...NEW, 'riverboats']));
  // Строитель на хлопке своей области: второй уровень — после «посадок хлопка».
  const game = built(seeing(tribes({ stock: { start: { lumber: 40, castIron: 40 } } }), [8, 2]), { levels: [[8, 2, 1]] });
  const units = civ(game).units.map((u) => (u.id === BUILDER ? { ...u, cell: at(game, 8, 2) } : u));
  const field = patch(patch(game, 'civilians', { ...civ(game), units }), 'politics', { ...pol(game), owners: { ...pol(game).owners, 7: P } });
  const improve = (known: TechId[]) => validate(studying(field, { known }), cmd('improve', BUILDER));
  assert.deepEqual([improve([]), improve(['cottonPlanting'])], [{ ok: false, reason: 'нужна наука' }, { ok: true }]);
});

test('Й49: «речные пароходы» и «военное финансирование» ждут науку Нового Света, ярусы прежние; «торговые компании» открывают купца', () => {
  for (const [id, needs, extra] of [['riverboats', ['earlySteamEngine'], 'furTrapping'], ['modernMilitaryFunding', ['banking', 'modernForts'], 'largeStones']] as const) {
    assert.equal(why(studying(tribes(), { known: [...needs] }), id), `для ${id} сначала нужна наука ${extra}`);
    assert.equal(why(studying(tribes(), { known: [...needs, extra] }), id), null);
    assert.ok(TECHS[extra].tier < TECHS[id].tier); // новый предшественник яруса не поднимает
  }
  assert.deepEqual([[], ['merchantCompanies']].map((known) => merchantsOpen(tec(studying(tribes(), { known: known as TechId[] })), P)), [false, true]);
});
