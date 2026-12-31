// Рост хозяйства: свод «Соперники», Ъ110–Ъ122 — еда вперёд, труд без простоя, казна в деле, дороги и рельсы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate, type Game, type Order } from '@imp/rules';
import { LEVEL_WORK, SHIPS, UNIT_COST } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { capitalOf } from '@imp/rules/modules/politics';
import { economy } from '../src/bot/economy.ts';
import { fedBy, foodRoom } from '../src/bot/growth.ts';
import { hands } from '../src/bot/hands.ts';
import { foodAfloat, trader } from '../src/bot/haul.ts';
import { deals } from '../src/bot/market.ts';
import { regiment } from '../src/bot/muster.ts';
import { homeOf, pol } from '../src/bot/parts.ts';
import { goodAt } from '../src/bot/prospect.ts';
import { FLOOR, RESERVE, SCHOOLING, budget } from '../src/bot/purse.ts';
import { rails } from '../src/bot/rails.ts';
import { wantedTechs } from '../src/bot/request.ts';
import { foodIncome, foodWorks, works } from '../src/bot/works.ts';
import { MAPS } from '../tournament/maps.ts';
import { patch, troops, withArmy, withScience, withStock } from './state.ts';

const US = 'france';
const base = MAPS.neighbours(1);
const NONE = { lumber: 0, castIron: 0, cloth: 0, bronze: 0, paper: 0, steel: 0, timber: 0, iron: 0, wool: 0, copper: 0, tin: 0, coal: 0, horses: 0 };
const PLENTY = { lumber: 20, castIron: 20, cloth: 20, bronze: 20 };
const civ = (game: Game) => game.state.modules.civilians as { units: Unit[]; roads: [number, number][]; levels: Record<number, number>; deposits: Record<number, string> };

function peopled(peasants: number, goods: object, game = base): Game {
  const { workers } = game.state.modules.industry as { workers: Record<string, { peasant: object }> };
  return withStock(patch(game, 'industry', { workers: { ...workers, [US]: { ...workers[US], peasant: { total: peasants, sick: 0 } } } }), US, goods);
}
/** Приход и запас кормят ровно на `spare` едоков больше, чем их есть (Ъ55): недостающее прихода покрывает зерно на складе. */
function fed(game: Game, spare: number): Game {
  const gap = fedBy(withStock(game, US, { grain: 0, meat: 0, fish: 0 }), US);
  assert.ok(gap <= spare);
  return withStock(game, US, { grain: 20 * (spare - gap), meat: 0, fish: 0 });
}
/** Дороги по всей своей земле, вся руда разведана. */
function paved(game: Game): Game {
  const own = game.board.cells.filter((c) => pol(game).owners[c.province] === US && !c.terrain!.water);
  const roads = own.flatMap((c) => c.neighbors.filter((n) => n > c.id && own.some((o) => o.id === n)).map((n) => [c.id, n]));
  return patch(game, 'civilians', { roads, surveys: { [US]: Object.fromEntries(own.map((c) => [c.id, civ(game).deposits[c.id] ?? null])) } });
}
const produced = (orders: readonly Order[]): Record<string, number> => (orders.find((o) => o.order === 'produce')?.plan ?? {}) as Record<string, number>;
const traded = (orders: readonly Order[]): { bids: Record<string, number>; offers: Record<string, number> } => orders.find((o) => o.order === 'trade') as never;

test('Ъ110: полк и рабочего бот нанимает, только если после найма еды хватает всем: впритык не берёт', () => {
  const crowd = peopled(9, { ...PLENTY, iron: 20, money: 500 });
  assert.equal(foodRoom(fed(crowd, 1), US), fedBy(fed(crowd, 1), US) - 1);
  assert.ok(regiment(fed(crowd, 1), US), 'один лишний приход — один полк');
  assert.equal(regiment(fed(crowd, 0), US), null, 'приход равен едокам');
  const hire = (spare: number): number => (economy(fed(crowd, spare), US, 0, {}).find((o) => o.order === 'recruit')?.count as number) ?? 0;
  assert.deepEqual([hire(0), hire(1), hire(2)], [0, 1, 2]);
});

test('Ъ111: материалы на ближайший подъём еды — заявка строителя: пока кормить новых нечем, чугун на неё делают раньше ткани', () => {
  const game = paved(peopled(6, { ...NONE, iron: 2, wool: 12, money: 100 }));
  const { lumber, castIron } = LEVEL_WORK[1]!.cost;
  assert.deepEqual(foodWorks(game, US), { lumber: lumber! + 1, castIron: castIron! + 1 });
  assert.equal(produced(economy(fed(game, 0), US, 0, {})).castIron, 1);
  // Строителю не хватает на поле — шерсть и прочая руда ждут: чугун один на всё, из него берут только железо и лес.
  const raised = (castIron: number): string | null => {
    const poor = paved(peopled(6, { ...NONE, lumber: 9, castIron }));
    const [order] = works(poor, US, true).filter((o) => o.order === 'improve');
    return order ? goodAt(poor, US, poor.board.cells.find((c) => c.x === order.x && c.y === order.y)!.id) : null;
  };
  assert.ok([null, 'iron', 'timber'].includes(raised(1)), `${raised(1)}`);
});

test('Ъ112: труд не простаивает: чугун и доски поровну до запаса раньше выгоды, а того, что не берут, ради выгоды не делают', () => {
  const game = peopled(8, { ...NONE, iron: 40, timber: 40, lumber: 15 });
  const { plan } = deals(game, US, {}, true, 6);
  assert.deepEqual(plan, { castIron: 3, lumber: 1 }, 'труда восемь: доски до шестнадцати — потом только чугун');
  assert.equal(deals(peopled(8, { ...NONE, timber: 40, lumber: 16, paper: 13 }), US, {}, true, 6).plan.paper, undefined);
});

test('Ъ113: своего сырья нужно вдвое под тот материал строек, которого меньше; есть чем кормить — шерсть первой', () => {
  const raised = (goods: object, hungry: boolean, levels: Record<string, number>): string | null => {
    const game = paved(peopled(9, { ...PLENTY, ...goods }));
    const own = game.board.cells.filter((c) => pol(game).owners[c.province] === US);
    const set = Object.entries(levels).flatMap(([good, n]) => own.filter((c) => goodAt(game, US, c.id) === good).slice(0, n).map((c) => [c.id, 1]));
    const order = works(patch(game, 'civilians', { levels: Object.fromEntries(set) }), US, hungry).find((o) => o.order === 'improve')!;
    return goodAt(game, US, game.board.cells.find((c) => c.x === order.x && c.y === order.y)!.id);
  };
  assert.equal(raised({ castIron: 10, lumber: 20 }, true, { iron: 2, timber: 2 }), 'iron', 'чугуна меньше — третье железо');
  assert.equal(raised({ castIron: 20, lumber: 10 }, true, { iron: 2, timber: 2 }), 'timber', 'досок меньше — третий лес');
  assert.equal(raised({}, false, { iron: 4, timber: 4 }), 'wool');
});

test('Ъ114: без трюмов дома бот строит каракку под торговлю раньше, чем нанимает рабочего, и копит на неё материалы', () => {
  const docked = fed(peopled(9, { ...PLENTY, iron: 20 }), 2);
  assert.deepEqual(trader(docked, US, 2), { build: false, goal: {} }, 'трюмы дома есть');
  const away = patch(docked, 'navy', { ships: (docked.state.modules.navy as { ships: object[] }).ships.map((s) => ({ ...s, at: 1 })) });
  assert.deepEqual(trader(away, US, 2), { build: true, goal: {} });
  assert.deepEqual(trader(away, US, 0), { build: false, goal: {} }, 'кормить некем');
  assert.deepEqual(trader(withStock(away, US, { lumber: 2 }), US, 2), { build: false, goal: SHIPS.carrack.cost });
  const orders = economy(away, US, 0, {});
  assert.ok(orders.some((o) => o.order === 'build' && o.kind === 'carrack'));
  assert.equal(orders.find((o) => o.order === 'recruit')?.count, 1, 'второе место — рабочему');
});

test('Ъ115: сырьё сверх запаса бот продаёт, сколько увезут трюмы', () => {
  const { offers } = traded(economy(peopled(6, { ...NONE, iron: 90, wool: 24, timber: 26, money: 5000 }), US, 0, {}));
  assert.deepEqual({ iron: offers.iron, wool: offers.wool, timber: offers.timber }, { iron: 6, wool: undefined, timber: 2 });
});

test('Ъ116: второго строителя нанимает выросшая держава, когда первый занят, а материалы на подъём еды лежат', () => {
  const game = paved(peopled(9, { ...PLENTY, paper: 3, money: 2000 }));
  const builder = civ(game).units.find((u) => u.id === `${US}-builder-1`)!;
  const busy = patch(game, 'civilians', { works: [{ unit: builder.id, power: US, kind: 'level', cell: builder.cell, to: null, turnsLeft: 2 }] });
  assert.deepEqual(hands(game, US).orders, [], 'первый свободен');
  const { orders, cost } = hands(busy, US);
  assert.deepEqual([orders.map((o) => o.kind), cost], [['builder'], UNIT_COST]);
  assert.ok(validate(busy, orders[0]!).ok);
  assert.deepEqual(hands(withStock(busy, US, { paper: 0 }), US).goal, { paper: UNIT_COST.paper });
  assert.deepEqual(hands(withStock(busy, US, { money: FLOOR + 100 }), US).orders, []);
  assert.deepEqual(hands(paved(peopled(7, { ...PLENTY, paper: 3, money: 2000 })), US).orders, [], 'малой рано');
});

test('Ъ117: хозяйство заявляет науке уровень клеток, упёршихся в предел, потом дороги, рельсы и сталь', () => {
  const game = paved(base);
  const first = wantedTechs(game, US);
  assert.ok(first.includes('landEnclosure') || first.includes('cropRotation'), first.join(' '));
  assert.ok(first.includes('roadConstruction') && !first.includes('earlySteamEngine'));
  const roads = withScience(game, US, 'sawMill', 'landEnclosure', 'mineEngineering', 'ironMining', 'roadConstruction');
  assert.ok(wantedTechs(roads, US).includes('earlySteamEngine'));
  assert.ok(!wantedTechs(roads, US).includes('roadConstruction'));
});

test('Ъ118: пока хозяйство ждёт наук, наука получает взнос и из запаса, но не глубже пола казны', () => {
  assert.ok(wantedTechs(base, US).length > 0);
  const share = (money: number): number => budget(withStock(base, US, { money }), US, 'science');
  assert.deepEqual([share(RESERVE), share(FLOOR + 50), share(FLOOR)], [SCHOOLING, 50, 0]);
  assert.equal(budget(withStock(base, US, { money: RESERVE }), US, 'market'), 0);
});

test('Ъ119: с запасом еды бот считает всю еду, которую трюмы дома везут, без него — половину трюмов', () => {
  const isle = MAPS.islands(1);
  const capital = capitalOf(pol(isle), US);
  const { cells } = isle.board;
  const shore = cells.filter((c) => pol(isle).owners[c.province] === US && c.id !== capital && !c.terrain!.water && !cells[capital]!.neighbors.includes(c.id))
    .sort((a, b) => b.neighbors.filter((n) => cells[n]!.terrain!.water).length - a.neighbors.filter((n) => cells[n]!.terrain!.water).length)[0]!;
  const port = patch(isle, 'civilians', { ports: [shore.id] });
  const lean = foodAfloat(withStock(port, US, { grain: 0, meat: 0, fish: 0 }), US);
  const full = foodAfloat(withStock(port, US, { grain: 40, meat: 0, fish: 0 }), US);
  assert.ok(lean > 0 && lean <= 3 && full > lean, `${lean} ${full}`);
  assert.equal(foodIncome(withStock(port, US, { grain: 40 }), US) - foodIncome(withStock(port, US, { grain: 0 }), US), full - lean);
});

test('Ъ120: с открытым путейцем бот держит сталь, нанимает путейца и кладёт рельсы по дороге, где они прибавят перевозки', () => {
  const KNOWN = ['sawMill', 'landEnclosure', 'seedDrill', 'cropRotation', 'animalHusbandry', 'mineEngineering', 'ironMining', 'steamInMining', 'coalMining', 'squareSetTimbering', 'roadConstruction', 'earlySteamEngine'];
  const game = withScience(paved(peopled(9, { ...PLENTY, paper: 3, steel: 2, money: 3000 })), US, ...KNOWN);
  assert.deepEqual(rails(withScience(game, US, 'roadConstruction'), US), { orders: [], cost: {}, goal: {} }, 'без науки');
  assert.deepEqual(rails(withStock(game, US, { steel: 0 }), US), { orders: [], cost: {}, goal: { steel: 2, lumber: 2 } }, 'сперва сталь');
  const hire = rails(game, US);
  assert.deepEqual([hire.orders.map((o) => `${o.order} ${o.kind}`), hire.cost], [['hire railBuilder'], UNIT_COST]);
  assert.ok(validate(game, hire.orders[0]!).ok);
  // Путеец на месте: идёт к участку и кладёт его.
  let now = patch(game, 'civilians', { units: [...civ(game).units, { id: `${US}-railBuilder-1`, power: US, kind: 'railBuilder', cell: capitalOf(pol(game), US), asleep: false }] });
  let [order] = rails(now, US).orders;
  if (order!.order === 'move') {
    const to = now.board.cells.find((c) => c.x === order!.x && c.y === order!.y)!.id;
    now = patch(now, 'civilians', { units: civ(now).units.map((u) => (u.kind === 'railBuilder' ? { ...u, cell: to } : u)) });
    [order] = rails(now, US).orders;
  }
  assert.equal(order!.order, 'rail');
  assert.ok(validate(now, order!).ok);
});

test('Ъ121: инженер ведёт дорогу и к шерсти с лошадьми — последними: каждая клетка с ресурсом связана со столицей', () => {
  const game = peopled(9, PLENTY);
  const own = game.board.cells.filter((c) => pol(game).owners[c.province] === US && !c.terrain!.water);
  const pasture = new Set(own.filter((c) => ['wool', 'horses'].includes(goodAt(game, US, c.id) ?? '')).map((c) => c.id));
  assert.ok(pasture.size > 0);
  // Дороги всюду, кроме клеток с шерстью и лошадьми и их соседей: вести осталось только к ним.
  const far = (id: number): boolean => !pasture.has(id) && !game.board.cells[id]!.neighbors.some((n) => pasture.has(n));
  const roads = own.filter((c) => far(c.id)).flatMap((c) => c.neighbors.filter((n) => n > c.id && far(n) && own.some((o) => o.id === n)).map((n) => [c.id, n]));
  const done = patch(game, 'civilians', { roads, surveys: { [US]: Object.fromEntries(own.map((c) => [c.id, null])) } });
  const order = works(done, US, false).find((o) => o.unit === `${US}-engineer-1`);
  assert.ok(order && ['road', 'move'].includes(order.order), JSON.stringify(order));
});

test('Ъ122: полков больше трёх четвертей рабочих — полк, пока есть ткань на рабочего, ждёт, чтобы еды хватило и ему', () => {
  const army = (regiments: number, spare: number, cloth: number): Game => {
    const bare = withStock(peopled(8, { ...PLENTY, cloth }), US, { grain: 0, meat: 0, fish: 0 });
    const hosts = troops(US, homeOf(bare, US), regiments, 'bowmen');
    return withStock(withArmy(bare, hosts), US, { grain: 20 * Math.max(0, spare - fedBy(withArmy(bare, hosts), US)) });
  };
  const room = (regiments: number, cloth: number): number => { const game = army(regiments, 1, cloth); return foodRoom(game, US) - fedBy(game, US); };
  assert.deepEqual([room(5, 20), room(6, 20), room(6, 1)], [-1, -2, -1]);
});
