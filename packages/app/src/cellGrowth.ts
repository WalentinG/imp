// Карточка клетки отвечает «что делать»: что клетка даёт сейчас и на следующем уровне, кто и за сколько её поднимет, какая наука нужна; чем её товар едет на склад и кто это исправит. Числа — из движка (К2–К5, Г11, Г13, П5, П6, У15, У16, У19). DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { levelWork, type Bundle, type Good } from '@imp/rules/content';
import { POLITICS, newWorld, type PoliticsState } from '@imp/rules/modules/politics';
import { lotOf, yieldOf } from '@imp/rules/modules/civilians';
import { TECHNOLOGY, levelCap, type TechnologyState } from '@imp/rules/modules/technology';
import { ways } from '@imp/rules/modules/transport';
import { civilians } from './cellInfo.ts';
import { techThat } from './techText.ts';

export interface Growth {
  /** Товар клетки; руда не разведана — `null`. */
  readonly good: Good | null;
  readonly level: number;
  readonly max: number;
  /** Сколько клетка даёт за ход сейчас (`yieldOf`). */
  readonly now: number;
  /** Следующий уровень: сколько даст и чего стоит подъём (`levelWork`); клетка на пределе — `null`. */
  readonly next: { readonly level: number; readonly amount: number; readonly cost: Bundle; readonly turns: number } | null;
  /** Первый уровень, который закрыт наукой, и её имя; закрытого нет — `null`. */
  readonly lock: { readonly level: number; readonly tech: string | null } | null;
  /** Поднимать её может свой строитель: клетка своя или куплена (Й26). */
  readonly ours: boolean;
}

const science = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;

/** Рост клетки с товаром; у пустой (равнина, вода, пустое месторождение) — `null`. */
export function growthOf(seen: Game, me: PowerId, cell: Cell, owner: string | undefined): Growth | null {
  const { terrain } = cell;
  if (!terrain || terrain.water || !terrain.resource || !terrain.maxLevel) return null;
  const land = civilians(seen);
  const found = terrain.needsSurvey ? land.surveys[me]?.[cell.id] : (terrain.resource as Good);
  if (found === null) return null;
  const level = land.levels[cell.id] ?? 0;
  const max = terrain.maxLevel;
  const ours = owner === me || lotOf(land, cell.id) === me;
  const good = found ?? null;
  if (!good) return { good, level, max, now: 0, next: null, lock: null, ours };
  // Сколько даст уровень — спрашиваем движок на том же поле с другим уровнем; руда — найденная игроком.
  const at = (n: number): number =>
    yieldOf(seen.board, { ...land, levels: { ...land.levels, [cell.id]: n }, deposits: { ...land.deposits, [cell.id]: good as never } }, cell.id)?.amount ?? 0;
  const cap = levelCap(science(seen), me, good);
  const work = level < max ? levelWork(level + 1, newWorld(seen.state.settings).has(cell.province)) : undefined;
  const next = work ? { level: level + 1, amount: at(level + 1), cost: work.cost, turns: work.turns } : null;
  const shut = cap < max ? cap + 1 : null;
  const lock = shut ? { level: shut, tech: techThat((t) => ((t.levels as Bundle)[good] ?? 0) >= shut) } : null;
  return { good, level, max, now: at(level), next, lock, ours };
}

export interface Carry {
  /** Уровень перевозки по суше и по воде (П5): 0 — пути нет. */
  readonly land: number;
  readonly water: number;
  /** Что лежит на самой клетке. */
  readonly road: boolean;
  readonly rail: boolean;
  readonly port: boolean;
  /** Сколько товара доедет из выработанного; товара нет — `null`. */
  readonly reach: number | null;
  /** Кто исправит: нет пути — инженер; мал уровень дорог — наука (У19), её имя. */
  readonly fix: { readonly by: 'engineer' } | { readonly by: 'tech'; readonly tech: string } | null;
}

/** Чем товар своей клетки едет на склад. `made` — сколько она даёт за ход. */
export function carryOf(seen: Game, me: PowerId, cell: Cell, made: number | null): Carry {
  const m = seen.state.modules;
  const land = civilians(seen);
  const way = ways(seen.board, m[POLITICS] as PoliticsState, land, science(seen), me).get(cell.id);
  const [byLand, byWater] = [way?.land ?? 0, way?.water ?? 0];
  const best = Math.max(byLand, byWater);
  const touches = (pairs: readonly (readonly number[])[]): boolean => pairs.some((p) => p.includes(cell.id));
  const reach = made === null ? null : Math.min(made, best);
  const roads = techThat((t) => (t.roads ?? 0) > best);
  const fix = !best ? { by: 'engineer' as const } : made !== null && made > best && roads ? { by: 'tech' as const, tech: roads } : null;
  return { land: byLand, water: byWater, road: touches(land.roads), rail: touches(land.rails), port: land.ports.includes(cell.id), reach, fix };
}
