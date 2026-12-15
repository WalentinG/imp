// Проверка приказов отрядам: каждый отдельно и все приказы хода вместе (раздел 6 свода «Земля и перевозки», раздел 4 свода «Железные дороги и города», раздел 8 свода «Армия и бой»).
// Покупка отрядов — в hire.ts.

import { no, OK, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { cellAt, type Board, type Cell, type CellId } from '../../board/index.ts';
import { FORT_WORK, LEVEL_WORK, NO_PORT_TERRAIN, NO_RAIL_TERRAIN, PORT_WORK, RAIL_WORK, TOWN_WORK, roadWork, type Bundle, type Good, type UnitKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, capitalCells, ownerOf, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, fortCap, levelCap, railTerrain, townsOpen, type TechnologyState } from '../technology/api.ts';
import { links } from '../transport/api.ts';
import { CIVILIANS, fortOf, hasRail, hasRoad, levelOf, unitAt, type CiviliansState, type Unit, type WorkKind } from './api.ts';

type State = DeepReadonly<CiviliansState>;

interface Env {
  readonly board: Board;
  readonly politics: DeepReadonly<PoliticsState>;
  readonly state: State;
  readonly science: DeepReadonly<TechnologyState>;
  /** null — материалы не проверять (их уже списал или не списал склад). */
  readonly stock: DeepReadonly<StockState> | null;
}

/** Разобранный приказ: кто, куда, сколько стоит и какую работу начинает. */
interface Task {
  readonly order: Order;
  readonly unit: DeepReadonly<Unit>;
  readonly target: CellId | null;
  readonly cost: Bundle | null;
  readonly work: { readonly kind: WorkKind; readonly turns: number } | null;
}

const WHO: Readonly<Record<string, UnitKind | null>> = {
  move: null,
  sleep: null,
  disband: null,
  improve: 'builder',
  town: 'builder',
  road: 'engineer',
  rail: 'railBuilder',
  port: 'engineer',
  fort: 'engineer',
  prospect: 'explorer',
};
const TITLE: Readonly<Record<UnitKind, string>> = { builder: 'строитель', engineer: 'инженер', explorer: 'старатель', railBuilder: 'путеец' };

const nearWater = (board: Board, cell: Cell): boolean => cell.river || cell.neighbors.some((n) => board.cells[n]!.terrain?.water);

/** Проверка одного приказа по правилам свода (раздел 6). Строка — причина отказа. */
function inspect(order: Order, env: Env): Task | string {
  const { board, politics, state } = env;
  const unit = state.units.find((u) => u.id === order.unit);
  if (!unit || unit.power !== order.power) return 'нет такого отряда';
  const need = WHO[order.order];
  if (need && unit.kind !== need) return `это делает ${TITLE[need]}`;
  const task = (target: CellId | null = null, kind: WorkKind | null = null, spec: { cost: Bundle; turns: number } | null = null): Task | string => {
    if (spec && env.stock && !has(env.stock, unit.power, spec.cost)) return 'не хватает материалов';
    return { order, unit, target, cost: spec?.cost ?? null, work: kind ? { kind, turns: spec?.turns ?? 1 } : null };
  };
  if (order.order === 'disband') return task();
  if (state.works.some((w) => w.unit === unit.id)) return 'отряд занят работой';
  if (order.order === 'sleep') return task();

  const here = board.cells[unit.cell]!;
  const mine = (cell: Cell): boolean => ownerOf(board, politics, cell.id) === unit.power;
  const there = (): Cell | string => {
    const cell = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(board, order.x, order.y) : undefined;
    if (!cell?.terrain) return 'нет такой клетки';
    if (cell.terrain.water) return 'море';
    return mine(cell) ? cell : 'чужая клетка';
  };

  switch (order.order) {
    case 'move': {
      const to = there();
      if (typeof to === 'string') return to;
      if (to.id === here.id) return 'отряд уже здесь';
      return unitAt(state, to.id) ? 'клетка занята' : task(to.id);
    }
    case 'improve': {
      const terrain = here.terrain!;
      if (!mine(here)) return 'чужая клетка';
      if (!terrain.resource) return 'клетка без ресурса';
      let good = terrain.resource as Good;
      if (terrain.needsSurvey) {
        const found = state.surveys[unit.power]?.[here.id];
        if (found === undefined) return 'руда не разведана';
        if (found === null) return 'месторождения нет';
        good = found;
      }
      const level = levelOf(state, here.id);
      if (level >= terrain.maxLevel) return 'предел уровня';
      if (level >= levelCap(env.science, unit.power, good)) return 'нужна наука';
      return task(here.id, 'level', LEVEL_WORK[level + 1]!);
    }
    case 'road': {
      const to = there();
      if (typeof to === 'string') return to;
      if (!here.neighbors.includes(to.id)) return 'не соседняя клетка';
      if (!mine(here)) return 'чужая клетка';
      return hasRoad(state, here.id, to.id) ? 'дорога уже есть' : task(to.id, 'road', roadWork(here.code, to.code));
    }
    case 'rail': {
      const to = there();
      if (typeof to === 'string') return to;
      if (!here.neighbors.includes(to.id)) return 'не соседняя клетка';
      if (!mine(here)) return 'чужая клетка';
      if (!hasRoad(state, here.id, to.id)) return 'нет дороги';
      if (hasRail(state, here.id, to.id)) return 'рельсы уже есть';
      const codes = [here.code, to.code];
      if (codes.some((code) => NO_RAIL_TERRAIN.includes(code))) return 'горы';
      const open = railTerrain(env.science, unit.power);
      return codes.every((code) => open.includes(code)) ? task(to.id, 'rail', RAIL_WORK) : 'нужна наука';
    }
    case 'port': {
      if (!mine(here)) return 'чужая клетка';
      if (state.ports.includes(here.id) || capitalCells(board, politics).includes(here.id)) return 'порт уже есть';
      if (NO_PORT_TERRAIN.includes(here.code)) return 'холмы или горы';
      return nearWater(board, here) ? task(here.id, 'port', PORT_WORK) : 'нет воды рядом';
    }
    case 'town': {
      if (!mine(here)) return 'чужая клетка';
      if (!board.towns.some((t) => t.cell === here.id)) return 'не город';
      if (capitalCells(board, politics).includes(here.id)) return 'столица';
      if (state.towns.includes(here.id)) return 'город уже улучшен';
      if (!townsOpen(env.science, unit.power)) return 'нужна наука';
      const link = links(board, politics, state, env.science, unit.power).get(here.id)!;
      return link.land || link.water ? task(here.id, 'town', TOWN_WORK) : 'город не связан со столицей';
    }
    case 'fort': {
      if (!mine(here)) return 'чужая клетка';
      if (!board.towns.some((t) => t.cell === here.id)) return 'не город';
      const level = fortOf(state, here.id);
      return level >= fortCap(env.science, unit.power) ? 'нужна наука' : task(here.id, 'fort', FORT_WORK[level + 1]!);
    }
    case 'prospect': {
      if (!here.terrain!.needsSurvey) return 'не клетка руды';
      return state.surveys[unit.power]?.[here.id] !== undefined ? 'уже разведана' : task(here.id, 'survey');
    }
    default:
      return `неизвестный приказ ${order.order}`;
  }
}

/**
 * Приказы хода вместе: каждый проверен сам, но два могут мешать друг другу.
 * Первый по порядку остаётся, второй отпадает: один приказ на отряд (Г22),
 * одна клетка — один отряд (Г2), один участок дороги или рельсов — одна стройка.
 */
export function plan(orders: readonly Order[], env: Env): { tasks: Task[]; dropped: { order: Order; reason: string }[] } {
  const tasks: Task[] = [];
  const dropped: { order: Order; reason: string }[] = [];
  const busy = new Set<string>();
  const taken = new Set<CellId>();
  const edges = new Set<string>();
  for (const order of orders) {
    const task = inspect(order, env);
    let reason: string | null = typeof task === 'string' ? task : null;
    if (typeof task !== 'string') {
      const edge = task.work?.kind === 'road' || task.work?.kind === 'rail' ? [task.unit.cell, task.target].sort().join('-') : null;
      if (busy.has(task.unit.id)) reason = 'отряду уже отдан приказ';
      else if (order.order === 'move' && taken.has(task.target!)) reason = 'клетка занята';
      else if (edge && edges.has(edge)) reason = 'этот участок уже строят';
      else {
        busy.add(task.unit.id);
        if (order.order === 'move') taken.add(task.target!);
        if (edge) edges.add(edge);
        tasks.push(task);
      }
    }
    if (reason) dropped.push({ order, reason });
  }
  return { tasks, dropped };
}

export const envOf = (ctx: ReadCtx, state: State, withStock: boolean): Env => ({
  board: ctx.board,
  politics: ctx.read<PoliticsState>(POLITICS),
  state,
  science: ctx.read<TechnologyState>(TECHNOLOGY),
  stock: withStock ? ctx.read<StockState>(STOCK) : null,
});

export const check = (order: Order, ctx: ReadCtx): Verdict => {
  const result = inspect(order, envOf(ctx, ctx.read<CiviliansState>(CIVILIANS), true));
  return typeof result === 'string' ? no(result) : OK;
};

export const forUnits = (orders: readonly Order[]): Order[] => orders.filter((o) => o.order !== 'hire');
