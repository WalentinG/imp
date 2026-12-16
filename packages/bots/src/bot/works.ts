// Гражданские: строитель поднимает клетки, инженер ведёт дороги.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, LEVEL_WORK, roadWork, type Good } from '@imp/rules/content';
import { levelOf, unitAt, yieldOf, type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { levelCap } from '@imp/rules/modules/technology';
import { links } from '@imp/rules/modules/transport';
import { fortify } from './forts.ts';
import { affords, civ, pol, shelf, tec } from './parts.ts';

const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);
const linksOf = (game: Game, power: PowerId): ReturnType<typeof links> => links(game.board, pol(game), civ(game), tec(game), power);
const idle = (game: Game, id: string): Unit | undefined => (civ(game).works.some((w) => w.unit === id) ? undefined : civ(game).units.find((u) => u.id === id));
const spot = (game: Game, cell: number): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });

/** Приход еды за ход по суше: поля с учётом перевозки и рыба у столицы (К7). */
export function foodIncome(game: Game, power: PowerId): number {
  const { board } = game;
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const fish = [capital.id, ...capital.neighbors].filter((id) => board.cells[id]!.river || board.cells[id]!.terrain?.water).length;
  return [...linksOf(game, power)].reduce((sum, [cell, { land }]) => {
    const made = yieldOf(board, civ(game), cell);
    return made && isFood(made.good) ? sum + Math.min(made.amount, land) : sum;
  }, fish);
}

/** Строитель: еда, если её впритык, иначе самая низкая клетка; только то, что перевозка вывезет. */
function build(game: Game, power: PowerId, hungry: boolean): Order[] {
  const id = `${power}-builder-1`;
  const here = idle(game, id);
  if (!here) return [];
  const wish = [...linksOf(game, power)]
    .flatMap(([cell, { land }]) => {
      const terrain = game.board.cells[cell]!.terrain!;
      const level = levelOf(civ(game), cell);
      if (!terrain.resource || terrain.needsSurvey || terrain.water) return [];
      const good = terrain.resource as Good;
      if (level >= Math.min(land, terrain.maxLevel, levelCap(tec(game), power, good))) return [];
      const other = unitAt(civ(game), cell);
      return other && other.id !== id ? [] : [{ cell, level, food: isFood(good) }];
    })
    .sort((a, b) => Number(hungry && b.food) - Number(hungry && a.food) || a.level - b.level)[0];
  if (!wish) return [];
  if (wish.cell !== here.cell) return [{ power, order: 'move', unit: id, ...spot(game, wish.cell) }];
  return affords(game, power, LEVEL_WORK[wish.level + 1]!.cost) ? [{ power, order: 'improve', unit: id }] : [];
}

/** Дороги состояния как множество: список один на состояние, поэтому множество строится один раз. */
const built = new WeakMap<object, Set<string>>();
const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const laid = (game: Game, a: number, b: number): boolean => {
  const { roads } = civ(game);
  if (!built.has(roads)) built.set(roads, new Set(roads.map(([u, v]) => key(u, v))));
  return built.get(roads)!.has(key(a, b));
};

/** Инженер сперва строит форты (Ъ14), потом ведёт дорогу к ближайшему по срокам месту, рядом с которым есть непривязанная клетка с едой или лесом. */
function pave(game: Game, power: PowerId): Order[] {
  const { board } = game;
  const id = `${power}-engineer-1`;
  const here = idle(game, id);
  if (!here) return [];
  const forts = fortify(game, power, here);
  if (forts.length) return forts;
  const own = new Set(cellsOf(board, pol(game), power).filter((c) => !board.cells[c]!.terrain!.water));
  const link = linksOf(game, power);
  const wanted = (c: number): boolean => own.has(c) && link.get(c)!.land === 0 && ['grain', 'meat', 'timber'].includes(board.cells[c]!.terrain!.resource ?? '');
  // Кратчайший по срокам путь от столицы; по готовой дороге бесплатно.
  const capital = capitalOf(pol(game), power);
  const best = new Map<number, { cost: number; from: number | null }>([[capital, { cost: 0, from: null }]]);
  const queue = [capital];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    if (board.cells[c]!.neighbors.some(wanted) && best.get(c)!.cost > 0) {
      const path = [c];
      while (best.get(path[0]!)!.from !== null) path.unshift(best.get(path[0]!)!.from!);
      const step = path.findIndex((to, i) => i > 0 && !laid(game, path[i - 1]!, to));
      const [from, to] = [path[step - 1]!, path[step]!];
      if (here.cell === from) return shelf(game, power).lumber >= 1 && shelf(game, power).castIron >= 1 ? [{ power, order: 'road', unit: id, ...spot(game, to) }] : [];
      return unitAt(civ(game), from) ? [] : [{ power, order: 'move', unit: id, ...spot(game, from) }];
    }
    for (const n of board.cells[c]!.neighbors.filter((x) => own.has(x))) {
      const cost = best.get(c)!.cost + (laid(game, c, n) ? 0 : roadWork(board.cells[c]!.code, board.cells[n]!.code).turns);
      if (cost >= (best.get(n)?.cost ?? Infinity)) continue;
      best.set(n, { cost, from: c });
      queue.push(n);
    }
  }
  return [];
}

/** Приказы обоим. Материалов на двоих может не хватить, а клетка нужна одному: инженер уступает строителю. */
export function works(game: Game, power: PowerId, hungry: boolean): Order[] {
  const builder = build(game, power, hungry);
  return [...builder, ...pave(game, power).filter((o) => !builder.some((b) => (b.order === 'improve' && o.order !== 'move') || (b.order === 'move' && o.order === 'move' && b.x === o.x && b.y === o.y)))];
}
