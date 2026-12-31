// Гражданские: строитель поднимает клетки, инженер ведёт дороги.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, FORT_WORK, LEVEL_WORK, PORT_WORK, RAIL_WORK, SHIPS, UNIT_COST, roadWork, type Bundle, type Good, type ShipKind, type UnitKind } from '@imp/rules/content';
import { fortOf, levelOf, yieldOf, type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { levelCap, recipeOpen } from '@imp/rules/modules/technology';
import { homeGrain } from '@imp/rules/modules/transport';
import { fortify } from './forts.ts';
import { affords, civ, foreman, islander, linksOf, pol, shelf, spend, tec } from './parts.ts';
import { foodAfloat } from './haul.ts';
import { young } from './growth.ts';
import { income, sealed } from './iron.ts';
import { homePort } from './port.ts';
import { goodAt, prospect } from './prospect.ts';

const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);
const idle = (game: Game, id: string): Unit | undefined => (civ(game).works.some((w) => w.unit === id) ? undefined : civ(game).units.find((u) => u.id === id));
/** Домашний отряд (Ъ182), если он свободен. */
const atHome = (game: Game, power: PowerId, kind: UnitKind): Unit | undefined => idle(game, foreman(game, power, kind)?.id ?? '');
const spot = (game: Game, cell: number): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });

/** Приход еды за ход: поля с учётом перевозки, рыба (К7) и зерно (П13) столицы и то, что привезут трюмы. */
export function foodIncome(game: Game, power: PowerId): number {
  const { board } = game;
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const fish = [capital.id, ...capital.neighbors].filter((id) => board.cells[id]!.river || board.cells[id]!.terrain?.water).length;
  return foodAfloat(game, power) + [...linksOf(game, power)].reduce((sum, [cell, { land }]) => {
    const made = yieldOf(board, civ(game), cell);
    return made && isFood(made.good) ? sum + Math.min(made.amount, land) : sum;
  }, fish + homeGrain(game.state.settings));
}

/** Столько своего железа и леса за ход — раньше всего остального. */
const BASE = 2;
/** Ъ69: малой державе, пока еда впритык, — столько: остальное сырьё она купит, а еду нет. */
const FIRST = 1;
/** Ъ113: во столько раз больше нужно своего сырья под тот материал строек, которого меньше. */
const SCARCE = 2;
/** Ъ69: своей шерсти за ход — два рабочих за четыре хода; потом она наравне с прочим. */
const SHEEP = 4;
/** Сырья на складе столько, что больше пока не нужно. */
const PLENTY = 12;
const ROAD = roadWork('.', '.').cost;
/** Ъ111: подъём еды до второго уровня дёшев: ради него ждут дороги к прочему; третий и четвёртый копят долго, дороги их не ждут. */
const CHEAP = LEVEL_WORK[2]!.cost.castIron! + ROAD.castIron!;

/** Ъ56: такого сырья на складе уже много — чугун дороже. */
const plenty = (game: Game, power: PowerId, good: Good): boolean => !isFood(good) && shelf(game, power)[good] > PLENTY;

/**
 * Что нужнее, от первого к последнему. Еда впритык: железо и лес на чугун и доски, уголь, когда открыта плавка (Ъ16), еда, шерсть на рабочих (Ъ69), остальная руда.
 * Кормить есть чем (Ъ110): шерсть раньше всего — рабочих держит ткань, — потом железо и лес, руда, еда последней.
 */
function ranks(game: Game, power: PowerId, hungry: boolean): (good: Good) => number {
  const steel: readonly Good[] = recipeOpen(tec(game), power, 'steel') ? ['coal'] : [];
  const need = hungry && young(game, power) ? FIRST : BASE;
  // Ъ113: чего на складе меньше, чугуна или досок, того сырья своего нужно вдвое: на уровень клетки и участок дороги уходит поровну.
  const { castIron, lumber } = shelf(game, power);
  const twice = (good: Good): number => ((good === 'iron' ? castIron <= lumber : good === 'timber' && lumber < castIron) ? SCARCE : 1);
  const short = (['iron', 'timber', ...steel] as const).filter((good) => income(game, power, good) < twice(good) * need);
  const sheep: readonly Good[] = income(game, power, 'wool') < SHEEP ? ['wool'] : [];
  // Ъ181: своего железа нет — оно раньше всего.
  const first: readonly Good[] = income(game, power, 'iron') ? [] : ['iron'];
  const order: readonly Good[] = hungry ? [...short, ...FOODS, ...sheep, 'iron', 'timber', 'copper', 'tin', 'coal', 'wool'] : [...first, ...sheep, ...short, 'iron', 'timber', 'copper', 'tin', 'coal', 'wool'];
  return (good) => (plenty(game, power, good) ? order.length : 0) + (order.indexOf(good) < 0 ? order.length : isFood(good) && hungry ? short.length : order.indexOf(good));
}

/** Материалов хватает, и последний чугун не уходит мимо железа. */
export const spares = (game: Game, power: PowerId, good: Good | null, cost: Bundle): boolean =>
  affords(game, power, cost) && (good === 'iron' || !cost.castIron || shelf(game, power).castIron - cost.castIron >= sealed(game, power));

/** Что строитель поднял бы, от нужного к лишнему, из равного — самое низкое; только то, что перевозка вывезет. Материалы здесь не в счёт. */
function wishes(game: Game, power: PowerId, rank: (good: Good) => number, taken: ReadonlySet<number> = new Set()): { cell: number; level: number; good: Good }[] {
  return [...linksOf(game, power)]
    .flatMap(([cell, { land }]) => {
      const good = goodAt(game, power, cell);
      const level = levelOf(civ(game), cell);
      if (!good || taken.has(cell) || plenty(game, power, good) || level >= Math.min(land, game.board.cells[cell]!.terrain!.maxLevel, levelCap(tec(game), power, good))) return [];
      return civ(game).works.some((w) => w.cell === cell && w.kind === 'level') ? [] : [{ cell, level, good }];
    })
    .sort((a, b) => rank(a.good) - rank(b.good) || a.level - b.level);
}

/** Строитель поднимает самую нужную клетку, на которую есть материалы. Берётся сразу, где бы она ни была (Г15, Ъ56). */
function build(game: Game, power: PowerId, rank: (good: Good) => number, here: Unit, taken: ReadonlySet<number>): Order[] {
  const list = wishes(game, power, rank, taken);
  const fits = ({ good, level }: (typeof list)[number]): boolean => spares(game, power, good, LEVEL_WORK[level + 1]!.cost);
  const wish = list.find(fits);
  // Ъ111: чугун один на всё. Пока не хватает на дешёвый подъём еды, то, что нужно меньше еды, ждёт.
  const food = list.find(({ good }) => isFood(good));
  if (!wish || (food && !fits(food) && food.level < 2 && rank(wish.good) > rank(food.good))) return [];
  return [{ power, order: 'improve', unit: here.id, ...spot(game, wish.cell) }];
}

/** Ъ111: материалы на самый дешёвый подъём еды, который ждёт строителя, и на участок дороги: их бот делает и покупает раньше прочего. Пусто — еду поднимать негде. */
export function foodWorks(game: Game, power: PowerId): Bundle {
  const [next] = wishes(game, power, (good) => (isFood(good) ? 0 : 1)).filter(({ good }) => isFood(good));
  if (!next) return {};
  const { lumber = 0, castIron = 0 } = LEVEL_WORK[next.level + 1]!.cost;
  return { lumber: lumber + ROAD.lumber!, castIron: castIron + ROAD.castIron! };
}

/** Дороги состояния как множество: список один на состояние, поэтому множество строится один раз. */
const built = new WeakMap<object, Set<string>>();
const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const laid = (game: Game, a: number, b: number): boolean => {
  const { roads } = civ(game);
  if (!built.has(roads)) built.set(roads, new Set(roads.map(([u, v]) => key(u, v))));
  return built.get(roads)!.has(key(a, b));
};

/** Первый инженер сперва строит форты (Ъ14) — заморские, только пока второго нет, — потом ведёт дорогу к ближайшему по срокам месту, рядом с которым есть непривязанная клетка с самым нужным; шерсть и лошади — последними (Ъ121). */
function pave(game: Game, power: PowerId, rank: (good: Good) => number): Order[] {
  const { board } = game;
  const here = atHome(game, power, 'engineer');
  if (!here) return [];
  const { id } = here;
  const port = homePort(game, power, here);
  if (port.length) return port;
  // Ъ67: до столицы острова дотянется любой флот, поэтому её форт не ждёт роста.
  const wall = islander(game, power) && young(game, power) ? fortify(game, power, here, 'capital') : [];
  if (wall.length) return wall;
  const forts = young(game, power) ? [] : fortify(game, power, here, civ(game).units.some((u) => u.power === power && u.kind === 'engineer' && u.id !== id) ? 'home' : 'all');
  if (forts.length) return forts;
  const own = new Set(cellsOf(board, pol(game), power).filter((c) => !board.cells[c]!.terrain!.water));
  const link = linksOf(game, power);
  const wanted = (c: number): Good[] => (own.has(c) && link.get(c)!.land === 0 ? [goodAt(game, power, c)].filter((g): g is Good => g !== null) : []);
  // Кратчайший по срокам путь от столицы; по готовой дороге бесплатно.
  const capital = capitalOf(pol(game), power);
  const best = new Map<number, { cost: number; from: number | null }>([[capital, { cost: 0, from: null }]]);
  const queue = [capital];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    for (const n of board.cells[c]!.neighbors.filter((x) => own.has(x))) {
      const cost = best.get(c)!.cost + (laid(game, c, n) ? 0 : roadWork(board.cells[c]!.code, board.cells[n]!.code).turns);
      if (cost >= (best.get(n)?.cost ?? Infinity)) continue;
      best.set(n, { cost, from: c });
      queue.push(n);
    }
  }
  // Из нужного — ближайшее.
  const goal = [...best]
    .flatMap(([c, { cost }]) => (cost > 0 ? board.cells[c]!.neighbors.flatMap(wanted).map((good) => ({ c, cost, good })) : []))
    .sort((a, b) => rank(a.good) - rank(b.good) || a.cost - b.cost || a.c - b.c)[0];
  if (!goal) return [];
  const path = [goal.c];
  while (best.get(path[0]!)!.from !== null) path.unshift(best.get(path[0]!)!.from!);
  const step = path.findIndex((to, i) => i > 0 && !laid(game, path[i - 1]!, to));
  if (step < 0) return [];
  const [from, to] = [path[step - 1]!, path[step]!];
  // Ъ111: дорога к тому, что нужно меньше еды, ждёт, пока строителю не хватает на дешёвый подъём еды.
  const due = rank(goal.good) > rank('grain') ? (foodWorks(game, power).castIron ?? 0) : 0;
  if (due && due <= CHEAP && shelf(game, power).castIron < due) return [];
  if (here.cell === from) return spares(game, power, goal.good, ROAD) ? [{ power, order: 'road', unit: id, ...spot(game, to) }] : [];
  // Ъ180: на клетке стоят вместе (Г2) — занятой не ждут: иначе инженер ждёт строителя, а строитель — дорогу.
  return [{ power, order: 'move', unit: id, ...spot(game, from) }];
}

/** Сколько материалов уйдёт на стройки из `orders`. */
export function worksCost(game: Game, orders: readonly Order[]): Bundle {
  const total: Record<string, number> = {};
  const add = (cost: Bundle, times = 1): void => { for (const [good, n] of Object.entries(cost)) if (good !== 'money') total[good] = (total[good] ?? 0) + n! * times; };
  for (const { order, unit, x, y, kind, count } of orders) {
    // Ъ114, Ъ116: каракка и отряд, которых заказало хозяйство, тоже берут со склада: дела за морем считают остаток после них.
    if (order === 'build') add(SHIPS[kind as ShipKind].cost, (count as number) ?? 1);
    if (order === 'hire') add(UNIT_COST);
    const { cells } = game.board;
    const at = civ(game).units.find((u) => u.id === unit)?.cell;
    if (at === undefined) continue;
    const cell = order === 'improve' && x !== undefined ? cells.find((c) => c.x === x && c.y === y)!.id : at;
    const spec = order === 'improve' ? LEVEL_WORK[levelOf(civ(game), cell) + 1] : order === 'fort' ? FORT_WORK[fortOf(civ(game), cell) + 1] : order === 'port' ? PORT_WORK : order === 'rail' ? RAIL_WORK : order === 'road' ? roadWork(cells[cell]!.code, cells.find((c) => c.x === x && c.y === y)!.code) : undefined;
    for (const [good, n] of Object.entries(spec?.cost ?? {})) total[good] = (total[good] ?? 0) + n!;
  }
  return total;
}

/** Приказы обоим. Материалов на двоих может не хватить, а клетка нужна одному: инженер уступает строителю. */
export function works(game: Game, power: PowerId, hungry: boolean): Order[] {
  const rank = ranks(game, power, hungry);
  // Строителей может быть двое: второму — то, что осталось от первого.
  const builder: Order[] = [];
  const taken = new Set<number>();
  let left = game;
  for (const unit of civ(game).units.filter((u) => u.power === power && u.kind === 'builder' && idle(game, u.id))) {
    const orders = build(left, power, rank, unit, taken);
    builder.push(...orders);
    for (const o of orders) taken.add(game.board.cells.find((c) => c.x === o.x && c.y === o.y)!.id);
    left = spend(left, power, worksCost(game, orders));
  }
  // Г2: работа на клетке одна — где строитель, инженер в этот ход не строит.
  const clash = (o: Order): boolean => (o.order === 'port' || o.order === 'fort') && taken.has(civ(game).units.find((u) => u.id === o.unit)!.cell);
  const explorer = atHome(game, power, 'explorer');
  return [...builder, ...(explorer ? prospect(game, power, explorer) : []), ...pave(left, power, rank).filter((o) => !clash(o))];
}
