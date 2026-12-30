// Проверка приказа отряду (раздел 6 свода «Земля и перевозки», раздел 4 свода «Железные дороги и города», раздел 8 свода «Армия и бой»).
// Приказы хода вместе — в plan.ts, покупка отрядов — в hire.ts.

import { no, OK, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { cellAt, type Board, type Cell, type CellId } from '../../board/index.ts';
import { FORT_WORK, NO_PORT_TERRAIN, RAIL_WORK, TOWN_WORK, levelWork, portWork, roadWorkIn, type Bundle, type Good, type UnitKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { DIPLOMACY, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, capitalCells, newWorld, ownerOf, tribesOnMap, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, fortCap, levelCap, railTerrain, townsOpen, type TechnologyState } from '../technology/api.ts';
import { links } from '../transport/api.ts';
import { barred, offLimits, type Land } from './access.ts';
import { offer } from './lots.ts';
import { CIVILIANS, fortOf, hasRail, hasRoad, levelOf, lotOf, type CiviliansState, type Unit, type WorkKind } from './api.ts';

type State = DeepReadonly<CiviliansState>;

export interface Env extends Land {
  readonly science: DeepReadonly<TechnologyState>;
  readonly turn: number;
  /** null — материалы не проверять (их уже списал или не списал склад). */
  readonly stock: DeepReadonly<StockState> | null;
}

/** Разобранный приказ: кто, куда, сколько стоит и какую работу начинает. */
export interface Task {
  readonly order: Order;
  readonly unit: DeepReadonly<Unit>;
  readonly target: CellId | null;
  /** Г15: клетка, где отряд окажется и возьмётся за работу. */
  readonly site: CellId;
  readonly cost: Bundle | null;
  readonly work: { readonly kind: WorkKind; readonly turns: number } | null;
}

const WHO: Readonly<Record<string, UnitKind | null>> = {
  move: null,
  sleep: null,
  wake: null,
  disband: null,
  improve: 'builder',
  town: 'builder',
  road: 'engineer',
  rail: 'railBuilder',
  port: 'engineer',
  fort: 'engineer',
  buy: 'merchant',
  prospect: 'explorer',
};
const TITLE: Readonly<Record<UnitKind, string>> = { builder: 'строитель', engineer: 'инженер', explorer: 'старатель', railBuilder: 'путеец', merchant: 'купец' };

/** Г15: эти работы можно начать сразу на другой клетке — приказ несёт x, y. */
const REMOTE: readonly string[] = ['improve', 'town', 'prospect', 'buy'];

const nearWater = (board: Board, cell: Cell): boolean => cell.river || cell.neighbors.some((n) => board.cells[n]!.terrain?.water);

/** Г2, Й27: идёт ли уже такая стройка: у дороги и рельсов — на том же участке, у прочих — на той же клетке. Дорога и стройка на клетке друг другу не мешают; разведка — никому. */
const underWay = (state: State, cell: CellId, target: CellId | null, section: boolean): boolean =>
  state.works.some((w) => w.kind !== 'survey' && (section ? w.to !== null && ((w.cell === cell && w.to === target) || (w.to === cell && w.cell === target)) : w.to === null && w.cell === cell));

/** Проверка одного приказа по правилам свода (раздел 6). Строка — причина отказа. */
export function inspect(order: Order, env: Env): Task | string {
  const { board, politics, state } = env;
  const unit = state.units.find((u) => u.id === order.unit);
  if (!unit || unit.power !== order.power) return 'нет такого отряда';
  const need = WHO[order.order];
  if (need && unit.kind !== need) return `это делает ${TITLE[need]}`;
  const there = (): Cell | string => {
    const cell = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(board, order.x, order.y) : undefined;
    if (!cell?.terrain) return 'нет такой клетки';
    return offLimits(env, unit.power, unit.kind, cell.id) ?? cell;
  };
  const called = REMOTE.includes(order.order) && (order.x !== undefined || order.y !== undefined) ? there() : board.cells[unit.cell]!;
  const task = (target: CellId | null = null, kind: WorkKind | null = null, spec: { cost: Bundle; turns: number } | null = null): Task | string => {
    if (kind && kind !== 'survey' && underWay(state, here.id, target, kind === 'road' || kind === 'rail')) return 'здесь уже строят';
    if (spec && env.stock && !has(env.stock, unit.power, spec.cost)) return 'не хватает материалов';
    return { order, unit, target, site: order.order === 'move' ? target! : here.id, cost: spec?.cost ?? null, work: kind ? { kind, turns: spec?.turns ?? 1 } : null };
  };
  // `task` зовут только ниже, когда клетка уже известна.
  const here = typeof called === 'string' ? board.cells[unit.cell]! : called;
  // Й57: за морем стройка дешевле.
  const overseas = (): boolean => newWorld(env.settings).has(here.province);
  if (order.order === 'disband') return task();
  if (state.works.some((w) => w.unit === unit.id)) return 'отряд занят работой';
  if (order.order === 'sleep') return task();
  if (order.order === 'wake') return unit.asleep ? task() : 'отряд не спит';

  if (typeof called === 'string') return called;
  const mine = (cell: Cell): boolean => ownerOf(board, politics, cell.id) === unit.power;
  /** Й26: дороги, рельсы, порты и форты строят и там, куда отряд пускает посольство. */
  const shut = barred(env, unit.power, unit.kind, here.id);
  /** Г23, Й29: участок не выходит за границу страны. */
  const abroad = (to: Cell): boolean => ownerOf(board, politics, to.id) !== ownerOf(board, politics, here.id);

  switch (order.order) {
    case 'move': {
      const to = there();
      if (typeof to === 'string') return to;
      if (to.id === here.id) return 'отряд уже здесь';
      return task(to.id);
    }
    case 'improve': {
      const terrain = here.terrain!;
      if (shut) return shut;
      if (!mine(here) && lotOf(state, here.id) !== unit.power) return 'земля не куплена'; // Й26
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
      return task(here.id, 'level', levelWork(level + 1, overseas())!);
    }
    case 'road': {
      const to = there();
      if (typeof to === 'string') return to;
      if (!here.neighbors.includes(to.id)) return 'не соседняя клетка';
      if (shut) return shut;
      if (abroad(to)) return 'чужая клетка';
      return hasRoad(state, here.id, to.id) ? 'дорога уже есть' : task(to.id, 'road', roadWorkIn(here.code, to.code, overseas()));
    }
    case 'rail': {
      const to = there();
      if (typeof to === 'string') return to;
      if (!here.neighbors.includes(to.id)) return 'не соседняя клетка';
      if (shut) return shut;
      if (abroad(to)) return 'чужая клетка';
      if (!hasRoad(state, here.id, to.id)) return 'нет дороги';
      if (hasRail(state, here.id, to.id)) return 'рельсы уже есть';
      const codes = [here.code, to.code];
      const open = railTerrain(env.science, unit.power);
      return codes.every((code) => open.includes(code)) ? task(to.id, 'rail', RAIL_WORK) : 'нужна наука';
    }
    case 'port': {
      if (shut) return shut;
      if (state.ports.includes(here.id) || capitalCells(board, politics).includes(here.id)) return 'порт уже есть';
      if (NO_PORT_TERRAIN.includes(here.code)) return 'холмы или горы';
      return nearWater(board, here) ? task(here.id, 'port', portWork(overseas())) : 'нет воды рядом';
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
      if (shut) return shut;
      if (!board.towns.some((t) => t.cell === here.id)) return 'не город';
      const owner = ownerOf(board, politics, here.id) ?? '';
      if (tribesOnMap(env.settings).includes(owner) && politics.colonies[owner] !== unit.power) return 'у племён фортов не строят'; // Й12: только хозяин в своей колонии
      const level = fortOf(state, here.id);
      if (!FORT_WORK[level + 1]) return 'предел уровня';
      return level >= fortCap(env.science, unit.power) ? 'нужна наука' : task(here.id, 'fort', FORT_WORK[level + 1]!);
    }
    case 'buy': {
      const price = shut ?? offer(env, unit.power, here);
      if (typeof price === 'string') return price;
      const cost = { money: price };
      return env.stock && !has(env.stock, unit.power, cost) ? 'не хватает денег' : { order, unit, target: here.id, site: here.id, cost, work: null };
    }
    case 'prospect': {
      if (!here.terrain!.needsSurvey) return 'не клетка руды';
      return state.surveys[unit.power]?.[here.id] !== undefined ? 'уже разведана' : task(here.id, 'survey');
    }
    default:
      return `неизвестный приказ ${order.order}`;
  }
}

export const envOf = (ctx: ReadCtx, state: State, withStock: boolean): Env => ({
  board: ctx.board,
  settings: ctx.settings,
  politics: ctx.read<PoliticsState>(POLITICS),
  diplomacy: ctx.read<DiplomacyState>(DIPLOMACY),
  turn: ctx.turn,
  state,
  science: ctx.read<TechnologyState>(TECHNOLOGY),
  stock: withStock ? ctx.read<StockState>(STOCK) : null,
});

export const check = (order: Order, ctx: ReadCtx): Verdict => {
  const result = inspect(order, envOf(ctx, ctx.read<CiviliansState>(CIVILIANS), true));
  return typeof result === 'string' ? no(result) : OK;
};
