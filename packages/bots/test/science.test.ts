// Науки, сталь, корабли и казна: свод «Соперники», Ъ15–Ъ17.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { PLAIN, bot, study } from '../src/index.ts';
import { regiment, regimentGoal, ship } from '../src/bot/muster.ts';
import { MAPS, MAP_NAMES, SIX } from '../tournament/maps.ts';
import { play } from '../tournament/play.ts';
import { patch, withArmy, withScience, withStock } from './state.ts';

const US = 'england';
const projects = (game: Game): string[] => {
  const order = bot(game, US).find((o) => o.order === 'research') as Order & { plan: object };
  return Object.keys(order.plan);
};

test('Ъ15, Ъ158: у врага новый вид полка — та же наука идёт следующей; мирный сосед и дальний враг — не указ', () => {
  const base = withScience(MAPS.border(1), US, 'landEnclosure', 'sawMill', 'cropRotation', 'mineEngineering', 'ironMining', 'copperTinMining', 'roadConstruction', 'printingPress', 'organisedRegiments');
  const learns = (foe: string, war: boolean): boolean => projects(patch(withScience(base, foe, 'improvedIronWeapons'), 'diplomacy', { wars: war ? [[foe, US]] : [] })).includes('improvedIronWeapons');
  assert.deepEqual([learns('france', true), learns('france', false), learns('sweden', true)], [true, false, false]);
});

test('Ъ16: открыт вид эпохи 3 — бот учит плавку и держит сталь на один полк', () => {
  const plan = (goods: object): string[] => projects(withStock(withScience(MAPS.border(1), US, 'landEnclosure', 'sawMill', 'cropRotation', 'printingPress', 'explosives', 'mineEngineering', 'ironMining', 'coalMining', 'steamInMining', 'squareSetTimbering'), US, goods));
  assert.deepEqual([{ coal: 4 }, {}].map((goods) => plan(goods).includes('crucibleProcess')), [true, false], 'без угля плавка ни к чему (Ъ159)');
  const coal = withStock(withScience(MAPS.border(1), US, 'explosives', 'crucibleProcess'), US, { coal: 4, iron: 4 });
  assert.equal(regimentGoal(coal, US).steel, 2);
  const made = bot(coal, US).find((o) => o.order === 'produce') as Order & { plan: Record<string, number> };
  assert.ok(made.plan.steel! > 0);
  const offers = (steel: number): object => (bot(withStock(coal, US, { steel, coal: 0 }), US).find((o) => o.order === 'trade') as Order & { offers: object }).offers;
  assert.ok(!('steel' in offers(2)));
});

test('Ъ63: осадную науку бот учит раньше конной; кого нанять, решает расчёт (Ъ81)', () => {
  const ready = withScience(MAPS.border(1), US, 'sawMill', 'landEnclosure', 'mineEngineering', 'ironMining', 'roadConstruction', 'copperTinMining', 'printingPress', 'cropRotation', 'animalHusbandry');
  const plan = projects(ready);
  // Ъ117: два места из трёх держит заявка хозяйства — конная пушка может ждать своего.
  assert.ok(plan.includes('siegeEngineering') && (!plan.includes('horseArtillery') || plan.indexOf('siegeEngineering') < plan.indexOf('horseArtillery')), plan.join(', '));
});

test('боевой корабль — лучший из открытых: фрегат, галеон, шлюп', () => {
  // Первые два — шлюпы (Ъ141): они уже есть, дальше строят лучший.
  const fleet = ['carrack', 'carrack', 'carrack', 'sloop', 'sloop'].map((kind, i) => ({ id: `${US}-${kind}-${i}`, owner: US, kind, damage: 0, points: 0 }));
  const built = (...known: string[]): string | null => {
    const game = withStock(withScience(MAPS.islands(1), US, ...known), US, { lumber: 20, bronze: 9, cloth: 9 });
    const { modules } = game.state;
    const workers = (modules.industry as { workers: Record<string, { peasant: object }> }).workers;
    const industry = { ...(modules.industry as object), workers: { ...workers, [US]: { ...workers[US], peasant: { ...workers[US]!.peasant, total: 16 } } } };
    return ship({ ...game, state: { ...game.state, modules: { ...modules, navy: { ships: fleet }, industry } } } as Game, US, -99, PLAIN).build;
  };
  assert.deepEqual([built(), built('navigation'), built('navigation', 'convoying'), built('convoying', 'advancedHullDesign')], [null, 'sloop', 'galleon', 'frigate']);
});

test('Ъ17: за сырьё и науку держава платит из казны: расходы хода не уводят её в долг', () => {
  for (const map of MAP_NAMES)
    play(MAPS[map](1), () => bot, 150, (events, before) => {
      const stock = before.state.modules.stock as Record<string, { money: number }>;
      for (const power of SIX) {
        const spent = events.filter((e) => e.type === 'stock/spent').map((e) => e.data as { power: string; cost: { money?: number } }).filter((d) => d.power === power).reduce((sum, d) => sum + (d.cost.money ?? 0), 0);
        assert.ok(spent <= Math.max(0, stock[power]!.money), `${map}, ход ${before.state.turn}, ${power}: $${spent} из $${stock[power]!.money}`);
      }
    });
});

test('цель игрока: путь к ней идёт впереди целей бота, без цели план прежний', () => {
  const game = MAPS.border(1);
  const plan = (goal?: TechId): string[] => Object.keys((study(game, US, PLAIN, goal).orders[0] as { plan?: object } | undefined)?.plan ?? {});
  assert.deepEqual(plan(), Object.keys((bot(game, US).find((o) => o.order === 'research') as Order & { plan: object }).plan));
  assert.ok(plan('superiorHullDesign').includes('superiorHullDesign'));
  assert.ok(!plan().includes('superiorHullDesign'));
});
