// civilians — строитель, инженер, старатель и их работа на земле (К1–К8, Г1–Г32), покупка отрядов (О1–О5).
//
// Ход: в фазе 0 модуль объявляет складу расход по принятым приказам; в фазе гражданских
// отряды на потерянной земле гибнут, оплаченные приказы исполняются, стройки продвигаются
// на ход, законченные вступают в силу, последними появляются купленные отряды.
//
// Настройки: modules.civilians = { maxLevel: 1–4 } — предел уровня до этапа науки (Г12).

import type { DeepReadonly, GameEvent, Order } from '../../core/index.ts';
import { cellAt, type Board, type Cell, type CellId } from '../../board/index.ts';
import {
  CAPITAL_RING_LEVEL,
  DEFAULT_MAX_LEVEL,
  DEPOSITS,
  LEVEL_WORK,
  NO_PORT_TERRAIN,
  PORT_WORK,
  ROAD_WORK,
  START_UNITS,
  UNIT_COST,
  type Bundle,
  type Ore,
  type UnitKind,
} from '../../content/index.ts';
import { defineModule, type ReadCtx } from '../../engine/index.ts';
import { POLITICS, capitalOf, cellsOf, ownerOf, startingPolitics, type PoliticsState } from '../politics/api.ts';
import { STOCK, claim, granted, has, type StockState } from '../stock/api.ts';
import { CIVILIANS, hasRoad, levelOf, unitAt, type CiviliansState, type Unit, type Work, type WorkKind } from './api.ts';
import { checkHire, freePlaces, hires, newUnit } from './hire.ts';

export interface CiviliansSettings {
  readonly maxLevel?: number;
}

type State = DeepReadonly<CiviliansState>;

interface Env {
  readonly board: Board;
  readonly politics: DeepReadonly<PoliticsState>;
  readonly state: State;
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
  road: 'engineer',
  port: 'engineer',
  prospect: 'explorer',
};
const TITLE: Readonly<Record<UnitKind, string>> = { builder: 'строитель', engineer: 'инженер', explorer: 'старатель' };

const claimId = (unit: string): string => `${CIVILIANS}:${unit}`;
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
      if (terrain.needsSurvey) {
        const found = state.surveys[unit.power]?.[here.id];
        if (found === undefined) return 'руда не разведана';
        if (found === null) return 'месторождения нет';
      }
      const level = levelOf(state, here.id);
      if (level >= Math.min(terrain.maxLevel, state.maxLevel)) return 'предел уровня';
      return task(here.id, 'level', LEVEL_WORK[level + 1]!);
    }
    case 'road': {
      const to = there();
      if (typeof to === 'string') return to;
      if (!here.neighbors.includes(to.id)) return 'не соседняя клетка';
      if (!mine(here)) return 'чужая клетка';
      return hasRoad(state, here.id, to.id) ? 'дорога уже есть' : task(to.id, 'road', ROAD_WORK);
    }
    case 'port': {
      if (!mine(here)) return 'чужая клетка';
      if (state.ports.includes(here.id) || Object.values(politics.capitals).includes(here.id)) return 'порт уже есть';
      if (NO_PORT_TERRAIN.includes(here.code)) return 'холмы или горы';
      return nearWater(board, here) ? task(here.id, 'port', PORT_WORK) : 'нет воды рядом';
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
 * одна клетка — один отряд (Г2), одна дорога — одна стройка.
 */
function plan(orders: readonly Order[], env: Env): { tasks: Task[]; dropped: { order: Order; reason: string }[] } {
  const tasks: Task[] = [];
  const dropped: { order: Order; reason: string }[] = [];
  const busy = new Set<string>();
  const taken = new Set<CellId>();
  const edges = new Set<string>();
  for (const order of orders) {
    const task = inspect(order, env);
    let reason: string | null = typeof task === 'string' ? task : null;
    if (typeof task !== 'string') {
      const edge = task.work?.kind === 'road' ? [task.unit.cell, task.target].sort().join('-') : null;
      if (busy.has(task.unit.id)) reason = 'отряду уже отдан приказ';
      else if (order.order === 'move' && taken.has(task.target!)) reason = 'клетка занята';
      else if (edge && edges.has(edge)) reason = 'эту дорогу уже строят';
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

const envOf = (ctx: ReadCtx, state: State, withStock: boolean): Env => ({
  board: ctx.board,
  politics: ctx.read<PoliticsState>(POLITICS),
  state,
  stock: withStock ? ctx.read<StockState>(STOCK) : null,
});

const check = (order: Order, ctx: ReadCtx) => {
  const result = inspect(order, envOf(ctx, ctx.read<CiviliansState>(CIVILIANS), true));
  return typeof result === 'string' ? ({ ok: false, reason: result } as const) : ({ ok: true } as const);
};

const forUnits = (orders: readonly Order[]): Order[] => orders.filter((o) => o.order !== 'hire');

function pickOre(kinds: readonly (readonly [Ore, number])[], roll: number): Ore {
  let left = roll * kinds.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [ore, weight] of kinds) if ((left -= weight) < 0) return ore;
  return kinds[kinds.length - 1]![0];
}

export const civilians = defineModule<CiviliansState>({
  id: CIVILIANS,

  init: ({ board, settings, rng }) => {
    const maxLevel = (settings.modules[CIVILIANS] as CiviliansSettings | undefined)?.maxLevel ?? DEFAULT_MAX_LEVEL;
    if (!Number.isInteger(maxLevel) || maxLevel < 1 || maxLevel > 4) throw new Error(`civilians: maxLevel ${maxLevel}`);
    const state: CiviliansState = { units: [], works: [], levels: {}, roads: [], ports: [], deposits: {}, surveys: {}, maxLevel };

    // К6: месторождения по всей карте, от номера партии.
    for (const cell of board.cells) {
      const table = DEPOSITS[cell.code];
      if (!table) continue;
      const lies = rng.float() < table.chance;
      const roll = rng.float();
      if (lies) state.deposits[cell.id] = pickOre(table.kinds, roll);
    }

    // К8 и Г1: клетки вокруг столицы уже с постройкой; первый отряд в столице, остальные рядом.
    const politics = startingPolitics(board, settings);
    for (const power of settings.powers) {
      state.surveys[power] = {};
      const capital = board.cells[capitalOf(politics, power)]!;
      const ring = capital.neighbors.filter((n) => ownerOf(board, politics, n) === power);
      for (const id of ring) {
        const terrain = board.cells[id]!.terrain!;
        if (terrain.resource && !terrain.water && !terrain.needsSurvey && terrain.maxLevel > 0)
          state.levels[id] = Math.min(CAPITAL_RING_LEVEL, terrain.maxLevel);
      }
      const land = (id: CellId): boolean => !board.cells[id]!.terrain!.water && !unitAt(state, id);
      const places = [capital.id, ...ring, ...cellsOf(board, politics, power)];
      START_UNITS.forEach((kind) => {
        const cell = places.find(land);
        if (cell === undefined) throw new Error(`civilians: державе ${power} негде поставить отряд`);
        state.units.push(newUnit(state, power, kind, cell));
      });
    }
    return state;
  },

  orders: { move: check, improve: check, road: check, port: check, prospect: check, sleep: check, disband: check, hire: checkHire },

  phases: {
    orders: (ctx) => {
      const { tasks } = plan(forUnits(ctx.orders), envOf(ctx, ctx.self, false));
      const bought = hires(ctx.orders, ctx.board, ctx.read<PoliticsState>(POLITICS), ctx.self);
      return {
        events: [
          ...tasks.flatMap((t) => (t.cost ? [claim(claimId(t.unit.id), t.unit.power, t.cost)] : [])),
          ...bought.filter((h) => !h.crowded).map((h) => claim(h.claim, h.order.power, UNIT_COST)),
        ],
      };
    },

    civilians: (ctx) => {
      const politics = ctx.read<PoliticsState>(POLITICS);
      const state = structuredClone(ctx.self) as CiviliansState;
      const events: GameEvent[] = [];
      const remove = (unit: string): void => {
        state.units = state.units.filter((u) => u.id !== unit);
        state.works = state.works.filter((w) => w.unit !== unit);
      };

      // Г5: область захвачена — гражданские в ней погибают.
      for (const unit of [...state.units])
        if (ownerOf(ctx.board, politics, unit.cell) !== unit.power) {
          remove(unit.id);
          events.push({ type: 'civilians/died', data: { unit: unit.id, power: unit.power, cell: unit.cell } });
        }

      const { tasks, dropped } = plan(forUnits(ctx.orders), { board: ctx.board, politics, state, stock: null });
      for (const task of tasks) {
        const unit = state.units.find((u) => u.id === task.unit.id)!;
        if (task.cost && !granted(ctx.events, claimId(unit.id))) {
          dropped.push({ order: task.order, reason: 'не хватило материалов' });
          continue;
        }
        unit.asleep = task.order.order === 'sleep';
        if (task.order.order === 'disband') {
          remove(unit.id);
          events.push({ type: 'civilians/disbanded', data: { unit: unit.id, power: unit.power } });
        } else if (task.order.order === 'move') {
          events.push({ type: 'civilians/moved', data: { unit: unit.id, power: unit.power, from: unit.cell, to: task.target } });
          unit.cell = task.target!;
        } else if (task.work) {
          const road = task.work.kind === 'road';
          state.works.push({ unit: unit.id, power: unit.power, kind: task.work.kind, cell: unit.cell, to: road ? task.target : null, turnsLeft: task.work.turns });
        }
      }
      // Стройки продвигаются на ход; законченные вступают в силу.
      const going: Work[] = [];
      for (const work of state.works) {
        if (work.turnsLeft > 1) {
          going.push({ ...work, turnsLeft: work.turnsLeft - 1 });
          continue;
        }
        const { power, cell } = work;
        if (work.kind === 'level') {
          state.levels[cell] = levelOf(state, cell) + 1;
          events.push({ type: 'civilians/improved', data: { power, cell, level: state.levels[cell] } });
        } else if (work.kind === 'road') {
          state.roads.push(cell < work.to! ? [cell, work.to!] : [work.to!, cell]);
          state.roads.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
          events.push({ type: 'civilians/roadBuilt', data: { power, from: cell, to: work.to } });
        } else if (work.kind === 'port') {
          state.ports = [...state.ports, cell].sort((a, b) => a - b);
          events.push({ type: 'civilians/portBuilt', data: { power, cell } });
        } else {
          const found = state.deposits[cell] ?? null;
          (state.surveys[power] ??= {})[cell] = found;
          events.push({ type: 'civilians/surveyed', data: { power, cell, found } });
        }
      }
      state.works = going;

      // О3, О4: купленные отряды встают после всех переходов этого хода.
      for (const hire of hires(ctx.orders, ctx.board, politics, ctx.self)) {
        const { order, kind } = hire;
        const { power } = order;
        const cell = freePlaces(ctx.board, politics, state, power)[0];
        if (hire.crowded || cell === undefined) dropped.push({ order, reason: 'нет свободной своей клетки' });
        else if (!granted(ctx.events, hire.claim)) dropped.push({ order, reason: 'не хватило денег или бумаги' });
        else {
          const unit = newUnit(state, power, kind, cell);
          state.units.push(unit);
          events.push({ type: 'civilians/hired', data: { unit: unit.id, power, kind, cell } });
        }
      }
      for (const { order, reason } of dropped) events.push({ type: 'civilians/orderDropped', data: { order, reason } });
      return { state, events };
    },
  },
});
