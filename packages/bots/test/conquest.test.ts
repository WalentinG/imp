// Захваченное за морем: свод «Соперники», Ъ12, Ъ14, Ъ43, Ъ46, Ъ50 и П9 — «Кортес», который взял земли племени.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game, type Order } from '@imp/rules';
import { FOODS, SHIPS, type Good } from '@imp/rules/content';
import type { CiviliansState, Unit } from '@imp/rules/modules/civilians';
import type { DiplomacyState } from '@imp/rules/modules/diplomacy';
import type { NavyState } from '@imp/rules/modules/navy';
import { cellsOf, newWorld as newLands, tribesOnMap, type PoliticsState } from '@imp/rules/modules/politics';
import { newWorld } from '../../rules/test/newWorld.ts';
import { CHARACTERS, bot } from '../src/index.ts';
import { missing } from '../src/bot/estates.ts';
import { splitOf, tradeRoom } from '../src/bot/haul.ts';
import { preyOf } from '../src/bot/overseas.ts';
import { homeOf, provincesOf } from '../src/bot/parts.ts';
import { shoreOf } from '../src/bot/threat.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const ME = 'spain';
const TRIBE = 'aztec';
const base = newWorld(3);
const { board } = base;
const civ = (game: Game): CiviliansState => game.state.modules.civilians as CiviliansState;
const politics = base.state.modules.politics as PoliticsState;
const taken = provincesOf(base, TRIBE);
const ground = cellsOf(board, politics, TRIBE);
const spices = ground.filter((c) => board.cells[c]!.terrain!.resource === 'spices');
const unit = (kind: Unit['kind'], n: number, cell: number): Unit => ({ id: `${ME}-${kind}-${n}`, power: ME, kind, cell, asleep: false });
const crew = [unit('builder', 2, ground[0]!), unit('engineer', 2, ground[1]!)];

/** Испания взяла всё племя и открыла весь Новый Свет и море у него. */
function conquered(goods: object, units: readonly Unit[] = [], land: Partial<CiviliansState> = {}): Game {
  const all = civ(base);
  const { [TRIBE]: _, ...capitals } = politics.capitals;
  let game = patch(base, 'politics', { owners: { ...politics.owners, ...Object.fromEntries(taken.map((p) => [p, ME])) }, capitals });
  game = patch(game, 'civilians', { seen: { ...all.seen, [ME]: board.cells.map((c) => c.id) }, units: [...all.units, ...units], ...land });
  return withStock(game, ME, { money: 5000, paper: 6, lumber: 30, castIron: 30, bronze: 0, ...goods });
}
const decide = (game: Game): Order[] => {
  const orders = bot(game, ME, CHARACTERS[ME]);
  for (const o of orders) assert.ok(validate(game, o).ok, JSON.stringify(o));
  return orders;
};
/** Клетки с пряностями, ещё не поднятые. */
const wild = { levels: Object.fromEntries(Object.entries(civ(base).levels).filter(([c]) => !spices.includes(Number(c)))) };
const of = (orders: readonly Order[], id: string): Order | undefined => orders.find((o) => o.unit === `${ME}-${id}`);
const cellOf = (o: Order | undefined): number | undefined => board.cells.find((c) => c.x === o?.x && c.y === o?.y)?.id;

test('П9: богатства из своих портов за морем едут раньше сырья, а еда занимает раньше них не больше половины трюмов', () => {
  const levels = { ...civ(base).levels, ...Object.fromEntries(spices.map((c) => [c, 4])) };
  const { split } = decide(conquered({ money: 2000 }, [], { levels })).find((o) => o.order === 'holds') as unknown as { split: Partial<Record<Good, number>> };
  const holds = (base.state.modules.navy as NavyState).ships.filter((s) => s.owner === ME).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  const food = FOODS.reduce((sum, good) => sum + (split[good] ?? 0), 0);
  assert.ok(split.spices! > 0 && split.spices! >= Math.min(spices.length, holds - food), JSON.stringify(split));
  assert.ok(food <= holds / 2);
});

test('Ъ50: у кого есть обученные, груз по воде оставляет торгам по два трюма на каждого — под сырьё роскоши', () => {
  const levels = { ...civ(base).levels, ...Object.fromEntries(spices.map((c) => [c, 4])) };
  const school = (masters: number): Game => {
    const game = conquered({ money: 2000 }, [], { levels });
    const workers = (game.state.modules.industry as { workers: Record<string, Record<string, object>> }).workers;
    return patch(game, 'industry', { workers: { ...workers, [ME]: { ...workers[ME], master: { total: masters, sick: 0 } } } });
  };
  const [none, three] = [tradeRoom(school(0), ME), tradeRoom(school(3), ME)];
  // Еда до половины трюмов едет раньше; из остального торгам — шесть или всё, что осталось.
  const split = splitOf(school(3), ME);
  const holds = (base.state.modules.navy as NavyState).ships.filter((s) => s.owner === ME).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  const food = FOODS.reduce((sum, good) => sum + (split[good] ?? 0), 0);
  assert.ok(three > none && three >= Math.min(6, holds - food), `${none} → ${three} из ${holds}, еды ${food}`);
});

test('Ъ46: с первой захваченной областью нанимают второго строителя, потом второго инженера', () => {
  const hired = (units: readonly Unit[]): unknown[] => decide(conquered({}, units)).filter((o) => o.order === 'hire').map((o) => o.kind);
  assert.deepEqual([hired([]), hired(crew.slice(0, 1)), hired(crew)], [['builder'], ['engineer'], []]);
});

test('Ъ46: с четвёртой областью за морем — вторая пара строителя и инженера, с восьмой — третья', () => {
  const wide = (n: number): unknown => {
    const game = conquered({}, crew);
    const lands = [...newLands(base.state.settings)].slice(0, n);
    return missing(patch(game, 'politics', { owners: { ...politics.owners, ...Object.fromEntries(taken.map((p) => [p, 'neutral'])), ...Object.fromEntries(lands.map((p) => [p, ME])) } }), ME);
  };
  assert.deepEqual([wide(3), wide(4)], [null, 'builder']);
});

test('Ъ46: на захваченном строитель поднимает сперва богатства, инженер ведёт к ним дорогу от порта', () => {
  const orders = decide(conquered({}, crew, wild));
  const goal = cellOf(of(orders, 'builder-2'))!;
  assert.ok(spices.includes(goal), `клетка ${goal}`);
  assert.ok(ground.includes(cellOf(of(orders, 'engineer-2'))!));
});

test('Ъ46: пока на второй отряд нет денег, за море едут первые — но только ради богатств', () => {
  const poor = decide(conquered({ money: 4 }, [], wild));
  assert.ok(spices.includes(cellOf(of(poor, 'builder-1'))!));
  assert.ok(!ground.includes(cellOf(of(decide(conquered({}, [], wild)), 'builder-1')) ?? -1), 'с деньгами первый остаётся дома');
  const bare = { levels: Object.fromEntries(Object.entries(civ(base).levels).map(([c, n]) => [c, spices.includes(Number(c)) ? 4 : n])) };
  const rest = of(decide(conquered({ money: 4 }, [], bare)), 'builder-1');
  assert.ok(!ground.includes(cellOf(rest) ?? -1), 'поднимать из богатств нечего');
});

test('Г21: где порта нет, инженер ставит его сам: дорогу вести неоткуда', () => {
  let game = conquered({}, crew, { ports: civ(base).ports.filter((c) => !ground.includes(c)) });
  const site = cellOf(of(decide(game), 'engineer-2'))!;
  assert.ok(ground.includes(site));
  game = patch(game, 'civilians', { units: civ(game).units.map((u) => (u.id === crew[1]!.id ? { ...u, cell: site } : u)) });
  assert.equal(of(decide(game), 'engineer-2')!.order, 'port');
});

test('Ъ14: форт, которого за морем нет, ставит второй инженер, а первый остаётся дома', () => {
  const towns = taken.map((p) => board.provinces.get(p)!.town!);
  const forts = { ...civ(base).forts, ...Object.fromEntries(towns.map((c) => [c, 0])) };
  const orders = decide(conquered({ bronze: 30 }, crew, { forts }));
  assert.ok(towns.includes(cellOf(of(orders, 'engineer-2'))!));
  assert.ok(!towns.includes(cellOf(of(orders, 'engineer-1')) ?? -1));
});

test('Ъ12: к захваченной области подошёл вражеский флот — гарнизон туда идёт раньше, чем армия в новый десант', () => {
  const foe = 'portugal';
  const shore = taken.find((p) => shoreOf(base, p) !== null)!;
  const prey = homeOf(base, tribesOnMap(base.state.settings).slice(0, CHARACTERS[ME].cortes).find((t) => t !== TRIBE)!);
  const navy = base.state.modules.navy as NavyState;
  // Свой флот уже стоит у другого племени, и десанту хватает троих из пяти; врага у берега удержат тоже только трое. Враг — у захваченной области или дома.
  const orders = (near: boolean): Order[] => {
    const game = patch(conquered({}, crew), 'diplomacy', { wars: [[ME, foe]] });
    const armed = withArmy(game, troops(ME, homeOf(base, ME), 5, 'musketeers'), troops(foe, homeOf(base, foe), 3, 'musketeers'));
    const ships = navy.ships.map((s) => (s.owner === ME ? { ...s, at: shoreOf(base, prey)!, mission: { kind: 'landing', courage: 'normal', to: prey } } : s.owner === foe && near ? { ...s, at: shoreOf(base, shore)!, mission: { kind: 'landing', courage: 'normal', to: shore } } : s));
    return decide(patch(armed, 'navy', { ships }));
  };
  const going = (orders: readonly Order[], order: string, to: number): number => orders.filter((o) => o.order === order && o.to === to).flatMap((o) => o.regiments as string[]).length;
  assert.ok(going(orders(false), 'attack', prey) >= 3);
  assert.equal(going(orders(false), 'march', shore), 0);
  assert.ok(going(orders(true), 'march', shore) > 0);
});

test('Й17: область племени с закрытой клеткой не берут, пока там мог купить землю тот, с кем нет войны', () => {
  const closed = board.provinces.get(taken[0]!)!.cells[0]!;
  const { seen } = civ(base);
  const all = board.cells.map((c) => c.id);
  const { missions } = base.state.modules.diplomacy as DiplomacyState;
  const shut = (hide: boolean, mission: 'embassy' | 'consulate', wars: string[][] = []): boolean => {
    const game = patch(patch(base, 'civilians', { seen: { ...seen, [ME]: hide ? all.filter((c) => c !== closed) : all } }), 'diplomacy', { missions: { ...missions, holland: { [TRIBE]: mission } }, wars });
    return preyOf(withScience(game, 'holland', 'merchantCompanies'), ME, CHARACTERS[ME]).shut(taken[0]!);
  };
  assert.deepEqual([shut(true, 'embassy'), shut(false, 'embassy'), shut(true, 'consulate'), shut(true, 'embassy', [['holland', ME]])], [true, false, false, false]);
});
