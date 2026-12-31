// Земля за морем: свод «Соперники», Ъ44–Ъ48, каждое решение по отдельности. Партия целиком — colonies.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, validate, type Game, type Order } from '@imp/rules';
import { MISSION_COST, TECHS, landPrice, type Good } from '@imp/rules/content';
import type { CiviliansState, Unit } from '@imp/rules/modules/civilians';
import { cellsOf, newWorld as lands, type PoliticsState } from '@imp/rules/modules/politics';
import { newWorld } from '../../rules/test/newWorld.ts';
import { CHARACTERS, PLAIN, bot, type Character } from '../src/index.ts';
import { patch, withScience, withStock } from './state.ts';

const ME = 'holland';
const TRIBE = 'aztec';
const base = newWorld(3);
const { board } = base;
const civ = (game: Game): CiviliansState => game.state.modules.civilians as CiviliansState;
const overseas = [...lands(base.state.settings)].flatMap((p) => [...board.provinces.get(p)!.cells]);
const tribal = cellsOf(board, base.state.modules.politics as PoliticsState, TRIBE);
/** Что на самом деле лежит в клетке. */
const goodOf = (cell: number): Good | null => {
  const { resource, needsSurvey } = board.cells[cell]!.terrain!;
  return needsSurvey ? (civ(base).deposits[cell] ?? null) : (resource as Good | null);
};
const spices = tribal.filter((c) => goodOf(c) === 'spices');

interface Scene {
  readonly money?: number;
  readonly mission?: 'consulate' | 'embassy';
  readonly known?: readonly string[];
  readonly units?: readonly Unit[];
  readonly lots?: readonly number[];
  readonly goods?: object;
  readonly surveys?: Readonly<Record<number, string | null>>;
}
const unit = (kind: Unit['kind'], n: number, cell: number): Unit => ({ id: `${ME}-${kind}-${n}`, power: ME, kind, cell, asleep: false });

/** Голландия открыла весь Новый Свет и дружит с одним племенем. */
function scene({ money = 5000, mission = 'embassy', known = ['merchantCompanies'], units = [], lots = [], goods = {}, surveys = {} }: Scene): Game {
  const all = civ(base);
  const missions = (base.state.modules.diplomacy as { missions: Record<string, object> }).missions;
  let game = patch(base, 'civilians', { seen: { ...all.seen, [ME]: overseas }, units: [...all.units, ...units], lots: Object.fromEntries(lots.map((c) => [c, ME])), surveys: { ...all.surveys, [ME]: surveys } });
  game = patch(game, 'diplomacy', { missions: { ...missions, [ME]: { [TRIBE]: mission } } });
  return withScience(withStock(game, ME, { money, paper: 3, ...goods }), ME, ...known);
}
const decide = (s: Scene, character: Character = CHARACTERS[ME]): Order[] => bot(scene(s), ME, character);
const hired = (orders: readonly Order[]): unknown[] => orders.filter((o) => o.order === 'hire').map((o) => o.kind);
const of = (orders: readonly Order[], id: string): Order | undefined => orders.find((o) => o.unit === id);
const cellOf = (o: Order | undefined): number | undefined => board.cells.find((c) => c.x === o?.x && c.y === o?.y)?.id;

const merchant = (cell: number): Unit => unit('merchant', 1, cell);
const free = cellsOf(board, base.state.modules.politics as PoliticsState, ME).find((c) => !board.cells[c]!.terrain!.water && !civ(base).units.some((u) => u.cell === c))!;
const crew = [unit('builder', 2, tribal[0]!), unit('engineer', 2, tribal[1]!)];

test('Ъ44: купца нанимают, когда он открыт и у племени есть посольство; кто с племенами не дружит — никогда', () => {
  assert.deepEqual(hired(decide({})), ['merchant']);
  assert.deepEqual(hired(decide({ mission: 'consulate' })), []);
  assert.deepEqual(hired(decide({ known: [] })), []);
  assert.deepEqual(hired(decide({ units: [merchant(free)] })), []);
  assert.deepEqual(hired(decide({}, PLAIN)), []);
  // Не хватает денег или бумаги — приказа нет.
  assert.deepEqual([...hired(decide({ money: 600 })), ...hired(decide({ goods: { paper: 2 } }))], []);
});

test('Ъ45: купец идёт к клетке с богатством, на которую хватает казны, и на следующий ход её покупает', () => {
  const game = scene({ units: [merchant(free)] });
  const orders = bot(game, ME, CHARACTERS[ME]);
  const goal = cellOf(of(orders, 'holland-merchant-1'))!;
  assert.ok(spices.includes(goal));
  const next = resolveTurn(game, orders).game;
  assert.equal(of(bot(next, ME, CHARACTERS[ME]), 'holland-merchant-1')?.order, 'buy');
  assert.equal(of(decide({ money: 400, units: [merchant(free)] }), 'holland-merchant-1'), undefined);
});

test('Ъ45, Ъ51: покупка раньше подарков: цена клетки отложена и пока купец идёт, и когда покупает', () => {
  const gifts = (orders: readonly Order[]): number => Object.values((orders.find((o) => o.order === 'aid')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
  const price = landPrice('spices')!;
  assert.ok(gifts(decide({ money: 800, known: [] })) > 0);
  for (const at of [free, spices[0]!]) assert.equal(gifts(decide({ money: 800, units: [merchant(at)] })), 0);
  // Всё, что обещано деньгами за ход, вместе с отложенным в казну помещается.
  for (const money of [500, 1000, 2000, 5000]) {
    const orders = decide({ money, units: [merchant(free)] });
    const { prices } = base.state.modules.trade as { prices: Record<string, number> };
    const bids = Object.entries((orders.find((o) => o.order === 'trade')!.bids ?? {}) as Record<string, number>).reduce((sum, [good, n]) => sum + n * prices[good]!, 0);
    const missions = orders.reduce((sum, { order }) => sum + (MISSION_COST[order as 'embassy']?.money ?? 0), 0);
    const science = Object.values((orders.find((o) => o.order === 'research')?.plan ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
    assert.ok(price + gifts(orders) + bids + missions + science <= money, `${money}`);
  }
});

test('Ъ46: с первой купленной клеткой нанимают второго строителя, потом второго инженера, и только потом покупают дальше', () => {
  const own = { lots: [spices[0]!], units: [merchant(spices[1] ?? tribal.find((c) => !spices.includes(c))!)] };
  assert.deepEqual(hired(decide(own)), ['builder']);
  assert.deepEqual(hired(decide({ ...own, units: [...own.units, crew[0]!] })), ['engineer']);
  const full = decide({ ...own, units: [...own.units, ...crew] });
  assert.deepEqual(hired(full), []);
  assert.ok(['buy', 'move'].includes(of(full, 'holland-merchant-1')!.order));
  assert.equal(of(decide(own), 'holland-merchant-1'), undefined);
});

test('Ъ46: за морем строитель поднимает купленную клетку, инженер ведёт к ней дорогу — из того, что осталось после стройки дома', () => {
  const ore = tribal.find((c) => board.cells[c]!.terrain!.needsSurvey && !board.cells[c]!.neighbors.some((n) => civ(base).ports.includes(n)) && !civ(base).ports.includes(c))!;
  const plenty = { lumber: 20, castIron: 20 };
  const far = { lots: [ore], surveys: { [ore]: 'silver' }, goods: plenty, units: crew };
  let game = scene(far);
  const seen = new Set<string>();
  for (let turn = 0; turn < 12; turn++) {
    const orders = bot(game, ME, CHARACTERS[ME]);
    for (const o of orders) {
      assert.ok(validate(game, o).ok, JSON.stringify(o));
      if (crew.some((u) => u.id === o.unit)) seen.add(`${o.unit}: ${o.order}`);
    }
    const { game: next, events } = resolveTurn(game, orders);
    assert.deepEqual(events.filter((e) => e.type === 'stock/refused'), []);
    game = withStock(next, ME, plenty);
  }
  assert.ok(seen.has('holland-engineer-2: road') && seen.has('holland-builder-2: improve'), [...seen].join());
  assert.ok((civ(game).levels[ore] ?? 0) > 0);
  // Материалов на одну стройку — она достаётся дому.
  const start = { known: ['merchantCompanies', 'landEnclosure', 'sawMill'], lots: [ore], surveys: { [ore]: 'silver' }, goods: plenty, units: [unit('engineer', 2, civ(base).ports.find((c) => tribal.includes(c))!), crew[0]!] };
  const there = scene(start);
  const site = cellOf(of(bot(there, ME, CHARACTERS[ME]), 'holland-builder-1'))!;
  const both = patch(there, 'civilians', { units: civ(there).units.map((u) => (u.id === 'holland-builder-1' ? { ...u, cell: site } : u)) });
  const busy = (lumber: number): string[] => {
    const game = withStock(both, ME, { lumber, castIron: 20 });
    const orders = bot(game, ME, CHARACTERS[ME]);
    assert.deepEqual(resolveTurn(game, orders).events.filter((e) => e.type === 'stock/refused'), []);
    return orders.filter((o) => ['improve', 'road'].includes(o.order)).map((o) => o.unit as string);
  };
  assert.ok(busy(20).includes('holland-builder-1') && busy(20).includes('holland-engineer-2'));
  assert.ok(busy(4).includes('holland-builder-1') && !busy(4).includes('holland-engineer-2'));
});

test('Ъ47: старатель сперва ищет железо дома, а когда нашёл или всё обошёл — разведывает землю племён', () => {
  const target = (s: Scene): number | undefined => cellOf(of(decide(s), 'holland-explorer-1'));
  const home = cellsOf(board, base.state.modules.politics as PoliticsState, ME).filter((c) => board.cells[c]!.terrain!.needsSurvey);
  assert.ok(!overseas.includes(target({}) ?? -1));
  const goal = target({ surveys: Object.fromEntries(home.map((c) => [c, null])) })!;
  // Сперва у племени с посольством.
  assert.ok(tribal.includes(goal) && board.cells[goal]!.terrain!.needsSurvey);
  assert.ok(overseas.includes(target({ surveys: Object.fromEntries(home.slice(0, 3).map((c) => [c, 'iron'])) })!));
});

test('Ъ48: кто дружит с племенами, учит «торговые компании», а с купленной клеткой золота и камней — драгоценные металлы и камни', () => {
  const plan = (s: Scene, character: Character): string[] => Object.keys((decide(s, character).find((o) => o.order === 'research')?.plan ?? {}) as object);
  const friend = { ...PLAIN, tribes: 2 };
  assert.deepEqual([friend, PLAIN].map((c) => plan({ known: [] }, c).includes('merchantCompanies')), [true, false]);
  const hills = tribal.filter((c) => board.cells[c]!.terrain!.needsSurvey).slice(0, 2);
  const precious = { known: ['landEnclosure', 'sawMill', 'cropRotation', 'mineEngineering', 'ironMining', 'roadConstruction', 'printingPress', 'copperTinMining', 'superiorHullDesign', 'navigation', 'convoying', 'merchantCompanies', 'sugarRefining', 'apprenticeWorkers', ...TECHS.preciousMetals.needs], surveys: Object.fromEntries(hills.map((c, i) => [c, ['gold', 'gems'][i]!])), units: crew };
  assert.deepEqual(['preciousMetals', 'preciousStones'].filter((id) => plan({ ...precious, lots: hills }, friend).includes(id)), ['preciousMetals', 'preciousStones']);
  assert.deepEqual(['preciousMetals', 'preciousStones'].filter((id) => plan(precious, friend).includes(id)), []);
});
