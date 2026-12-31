// Наука под стратегию: свод «Соперники», Ъ156–Ъ161. Замер — tournament/learning.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '@imp/rules';
import { TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { CHARACTERS, PLAIN, PLANS, bot, study, type Character } from '../src/index.ts';
import { DOCTRINES, goalsOf, type DoctrineName } from '../src/bot/doctrine.ts';
import { path } from '../src/bot/request.ts';
import { FLOOR, SCHOOLING } from '../src/bot/purse.ts';
import { usefulFor } from '../src/bot/useful.ts';
import { apart, wasted } from '../tournament/learning/count.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, withScience, withStock } from './state.ts';

const US = 'england';
const FOE = 'france';
const [border, islands] = [MAPS.border(1), MAPS.islands(1)];
const NAMES = Object.keys(DOCTRINES) as DoctrineName[];
/** Середина партии: хозяйство первых ходов уже открыто. */
const MIDDLE = ['landEnclosure', 'sawMill', 'mineEngineering', 'ironMining', 'roadConstruction', 'printingPress', 'cropRotation'];
const planOf = (game: Game, character: Partial<Character> = {}, goal?: TechId): Partial<Record<TechId, number>> =>
  (study(game, US, { ...PLAIN, ...character }, goal).orders[0] as { plan?: Partial<Record<TechId, number>> } | undefined)?.plan ?? {};
const learns = (game: Game, character: Partial<Character> = {}): TechId[] => Object.keys(planOf(game, character)) as TechId[];
const useful = (game: Game, id: TechId, character: Partial<Character> = {}): boolean => usefulFor(game, US, { ...PLAIN, ...character })(id);

test('Ъ156: у каждого плана своя цепочка из четырёх ступеней, и план кладёт её в характер', () => {
  for (const [plan, change] of Object.entries(PLANS)) assert.equal(change(CHARACTERS.england).doctrine, plan);
  for (const name of NAMES) {
    assert.equal(DOCTRINES[name].length, 4, name);
    const goals = goalsOf(name).map(([id]) => id);
    assert.equal(new Set(goals).size, goals.length, name);
    for (const other of NAMES) if (other !== name) assert.notDeepEqual(goals, goalsOf(other).map(([id]) => id));
  }
});

test('Ъ156: на одной и той же земле разные планы берутся за разные науки, каждый — за свою цепочку', () => {
  // Шлюп и галеон нужны острову при любом плане: у прочих они уже открыты.
  const first = (doctrine: DoctrineName): TechId[] => learns(withScience(islands, US, ...MIDDLE, ...(doctrine === 'choker' ? [] : ['superiorHullDesign', 'navigation', 'merchantCompanies', 'convoying'])), { doctrine, since: 60 });
  assert.ok(first('rush').includes('organisedRegiments'));
  assert.ok(first('hunter').includes('copperTinMining'));
  assert.ok(first('choker').includes('superiorHullDesign'));
  assert.ok(first('settler').includes('sugarRefining'));
  assert.ok(first('suitor').includes('diplomaticExpertise') && !first('rush').includes('diplomaticExpertise'));
  assert.ok(!first('sprint').includes('organisedRegiments'));
});

test('Ъ157: из равно нужных бот берёт ту науку, до которой дешевле дойти', () => {
  const ready = withScience(border, US, ...MIDDLE, 'copperTinMining', 'organisedRegiments');
  // Обе цели натиска второй ступени; одну из них уже знают все, и ей скидка (У30).
  const known = (id: TechId): Game => ['france', 'spain', 'holland', 'sweden', 'portugal'].reduce((g, p) => withScience(g, p, id), ready);
  for (const id of ['siegeEngineering', 'weaponCraftsmanship'] as const) assert.ok(learns(known(id), { doctrine: 'rush' }).includes(id), id);
  assert.equal(learns(withScience(ready, FOE, 'siegeEngineering'), { doctrine: 'rush' }).length, 3);
});

test('Ъ158: военные науки идут вперёд, когда война близко', () => {
  const game = withScience(border, US, ...MIDDLE);
  const at = (turn: number): Game => ({ ...game, state: { ...game.state, turn } });
  const arms = (list: readonly TechId[]): boolean => list.includes('organisedRegiments');
  assert.deepEqual([arms(learns(at(1), { doctrine: 'hunter', since: 60 })), arms(learns(at(40), { doctrine: 'hunter', since: 60 }))], [false, true]);
});

test('Ъ159: бот не учит того, чем не воспользуется', () => {
  const bare = withStock(border, US, { coal: 0, horses: 0, steel: 0, tobacco: 0 });
  assert.deepEqual([useful(bare, 'bayonet'), useful(withStock(bare, US, { coal: 2 }), 'bayonet')], [false, true], 'пехота со сталью — с углём');
  assert.deepEqual([useful(border, 'navigation'), useful(islands, 'navigation')], [false, true], 'боевой корабль — тому, кому плыть');
  assert.deepEqual([useful(bare, 'cigarProduction'), useful(withStock(bare, US, { tobacco: 1 }), 'cigarProduction')], [false, true], 'роскошь — с товаром');
  assert.ok(!useful(border, 'seedDrill') && !useful(border, 'preciousMetals'), 'уровень — когда прежний стоит и товар на земле есть');
  assert.ok(!useful(border, 'merchantCompanies') && !useful(border, 'modernForts'), 'купец без племён, форт выше второго');
  assert.ok(TECH_IDS.filter((id) => useful(border, id)).length > 5);
});

test('Ъ160: одно место всегда за стратегией, даже когда заявок хозяйства хватает на все', () => {
  const chain = new Set(goalsOf('choker').flatMap(([id]) => path(id)));
  assert.ok(learns(islands, { doctrine: 'choker' }).some((id) => chain.has(id) && path('convoying').concat(path('navigation')).includes(id)));
});

test('Ъ161: денег мало — главной науке плана идёт сколько есть, остальные ждут', () => {
  const plan = planOf(withStock(withScience(islands, US, ...MIDDLE), US, { money: 210 }), { doctrine: 'suitor' });
  const paid = Object.entries(plan).filter(([, money]) => money > 0);
  assert.deepEqual([paid.length, paid[0]![1]], [1, 10]);
  assert.ok(goalsOf('suitor').flatMap(([id]) => path(id)).includes(paid[0]![0] as TechId));
});

test('Ъ161: взнос из запаса наука получает и без заявки хозяйства, но не глубже пола казны', () => {
  const paid = (money: number): number => {
    const order = bot(withStock(border, US, { money }), US).find((o) => o.order === 'research') as { plan?: Record<string, number> } | undefined;
    return Object.values(order?.plan ?? {}).reduce((a, b) => a + b, 0);
  };
  assert.ok(paid(FLOOR + 400) > 0 && paid(FLOOR + 400) <= SCHOOLING);
  assert.equal(paid(FLOOR), 0);
});

test('«Авто»: цель игрока впереди цепочки плана, а свободные места не пустуют', () => {
  const all = TECH_IDS.filter((id) => !TECHS[id].needs.length);
  assert.ok(learns(border).length > 0);
  assert.ok(Object.keys(planOf(border, { doctrine: 'rush' }, 'superiorHullDesign')).includes('superiorHullDesign'));
  const late = withScience(border, US, ...TECH_IDS.filter((id) => id !== 'modernForts' && id !== 'nationalBureaucracy' && !all.includes(id)), ...all);
  assert.deepEqual(learns(late).sort(), ['modernForts', 'nationalBureaucracy']);
});

test('мерка «учёба»: впустую — наука, которая ни сама, ни через следующую в дело не пошла; разница наборов', () => {
  const since = { sawMill: 5, printingPress: 9, cropRotation: 7, animalHusbandry: 90 } as const;
  assert.deepEqual(wasted(since, ['printingPress'], 60), ['cropRotation']);
  assert.deepEqual([apart(['a', 'b'], ['b', 'c']), apart(['a'], ['a']), apart([], [])], [2 / 3, 0, 0]);
});
