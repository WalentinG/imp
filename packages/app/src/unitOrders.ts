// Что может свой отряд: где ему есть работа, что построить на месте, сколько это стоит, кто ждёт приказа. DOM здесь нет.
// Как в Imperialism II: выбран отряд — касание подходящей клетки сразу даёт работу (Г15), отдельного «идти» перед ней нет.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { cellAt, type Cell } from '@imp/rules/board';
import { FORT_WORK, RAIL_WORK, TOWN_WORK, levelWork, portWork, roadWorkIn, type Good } from '@imp/rules/content';
import { CIVILIANS, fortOf, levelOf, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { newWorld } from '@imp/rules/modules/politics';
import { check, orderOf, woken, type Draft } from './draft.ts';
import { offerAt } from './lots.ts';
import { withTech, type TechRow } from './techText.ts';
import { hiddenCells } from './unknown.ts';
import { provinceName } from './places.ts';
import { word } from './words.ts';

/** Работа касанием клетки: первая, которую движок разрешает. */
const TOUCH: Readonly<Record<string, readonly string[]>> = { builder: ['improve', 'town'], explorer: ['prospect'], engineer: ['road'], railBuilder: ['rail'], merchant: ['buy'] };
/** Работа там, где отряд стоит, — кнопкой (Г21, Г22). */
const HERE: Readonly<Record<string, readonly (readonly [order: string, label: string])[]>> = { engineer: [['port', 'Порт'], ['fort', 'Форт']] };
const TEXT: Readonly<Record<string, string>> = { move: 'идти', road: 'дорога', rail: 'рельсы', improve: 'улучшить', town: 'улучшить город', port: 'порт', fort: 'форт', prospect: 'разведать', buy: 'купить землю', sleep: 'спать', disband: 'распустить' };

export interface Choice {
  readonly label: string;
  readonly order: Order;
  readonly verdict: Verdict;
}
export interface Spec {
  readonly cost: Readonly<Partial<Record<string, number>>>;
  readonly turns: number;
}

const landOf = (seen: Game): CiviliansState => seen.state.modules[CIVILIANS] as CiviliansState;
const orderFor = (unit: Unit, order: string): Order => ({ power: unit.power, order, unit: unit.id });

/** Приказ с клеткой. */
export const aimed = (unit: Unit, order: string, x: number, y: number): Order => ({ ...orderFor(unit, order), x, y });

/** Отказ «нужна наука» — с её именем: какая поднимет уровень этой клетки или форта. */
function named(seen: Game, unit: Unit, order: string, cell: Cell, verdict: Verdict): Verdict {
  if (verdict.ok) return verdict;
  const land = landOf(seen);
  const good = (cell.terrain?.needsSurvey ? land.surveys[unit.power]?.[cell.id] : cell.terrain?.resource) as Good | undefined;
  const opens = (t: TechRow): boolean =>
    order === 'fort' ? t.fort === fortOf(land, cell.id) + 1 : order === 'improve' && !!good && (t.levels as Partial<Record<Good, number>>)[good] === levelOf(land, cell.id) + 1;
  return { ok: false, reason: withTech(verdict.reason, opens) };
}

/** Открытая клетка рядом с закрытой. */
function edge(seen: Game, me: PowerId, cell: Cell): boolean {
  const hidden = hiddenCells(seen, me);
  return hidden.size > 0 && !hidden.has(cell.id) && cell.neighbors.some((n) => hidden.has(n));
}

/** Касание клетки выбранным отрядом: приказ и можно ли. Отказ — по главной работе отряда. */
export function workAt(seen: Game, unit: Unit, x: number, y: number): Choice {
  const cell = cellAt(seen.board, x, y);
  const tries = (TOUCH[unit.kind] ?? ['move']).map((name) => {
    const order = aimed(unit, name, x, y);
    return { label: TEXT[name] ?? name, order, verdict: check(seen, order) };
  });
  // Й8: у края неоткрытого старателю есть дело и без руды — он откроет соседние клетки.
  if (unit.kind === 'explorer' && cell && edge(seen, unit.power, cell)) tries.push({ label: 'открыть земли', order: aimed(unit, 'move', x, y), verdict: check(seen, aimed(unit, 'move', x, y)) });
  const best = tries.find((t) => t.verdict.ok) ?? tries[0]!;
  return cell ? { ...best, verdict: named(seen, unit, best.order.order, cell, best.verdict) } : best;
}

/** Все клетки, где отряду есть работа касанием: их подсвечивает карта. */
export function targets(seen: Game, unit: Unit): Order[] {
  const { cells } = seen.board;
  const near = ['engineer', 'railBuilder'].includes(unit.kind) ? (cells[unit.cell]?.neighbors ?? []).map((id) => cells[id]!) : cells;
  return near.filter((c) => c.terrain && !c.terrain.water).map(({ x, y }) => workAt(seen, unit, x, y)).filter((c) => c.verdict.ok).map((c) => c.order);
}

/** Где исследователь своей державы уже искал и ничего не нашёл. Руда, если нашлась, и так видна на карте. */
export const barrenFor = (seen: Game, unit: Unit): Cell[] =>
  unit.kind !== 'explorer' ? [] : Object.entries(landOf(seen).surveys[unit.power] ?? {}).filter(([, ore]) => ore === null).map(([id]) => seen.board.cells[Number(id)]!);

/** Что отряд может построить на своей клетке. */
export function choices(seen: Game, unit: Unit): Choice[] {
  const cell = seen.board.cells[unit.cell]!;
  return (HERE[unit.kind] ?? []).map(([name, label]) => ({ label, order: orderFor(unit, name), verdict: named(seen, unit, name, cell, check(seen, orderFor(unit, name))) }));
}

/** Й57: в Новом Свете стройка дешевле. */
export const overseas = (seen: Game, cell: Cell): boolean => newWorld(seen.state.settings).has(cell.province);

/** Цена и срок работы по приказу; у перехода и разведки цены нет. */
export function specOf(seen: Game, order: Order): Spec | null {
  const land = landOf(seen);
  const unit = land.units.find((u) => u.id === order.unit);
  if (!unit) return null;
  const from = seen.board.cells[unit.cell]!;
  const at = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(seen.board, order.x, order.y) ?? from : from;
  switch (order.order) {
    case 'improve': return levelWork(levelOf(land, at.id) + 1, overseas(seen, at)) ?? null;
    case 'town': return TOWN_WORK;
    case 'road': return roadWorkIn(from.code, at.code, overseas(seen, from));
    case 'rail': return RAIL_WORK;
    case 'buy': return { cost: { money: offerAt(seen, unit.power, at)?.price ?? 0 }, turns: 1 };
    case 'port': return portWork(overseas(seen, from));
    case 'fort': return FORT_WORK[fortOf(land, from.id) + 1] ?? null;
    default: return null;
  }
}

/** Свои отряды, которым ещё можно дать приказ на этот ход: не заняты стройкой и без приказа в черновике. */
export function waiting(seen: Game, draft: Draft, me: PowerId): Unit[] {
  const { units, works } = landOf(seen);
  // Г6: спящий ждёт не приказа, а побудки — касания или любого приказа.
  return units.filter((u) => u.power === me && (!u.asleep || woken(draft, u.id)) && !orderOf(draft, u.id) && !works.some((w) => w.unit === u.id));
}

/** Свои спящие, кого ещё не разбудили и кому не дали приказ: у них на карте значок сна. */
export function sleeping(seen: Game, draft: Draft, me: PowerId): Unit[] {
  return landOf(seen).units.filter((u) => u.power === me && u.asleep && !draft.some((o) => o.unit === u.id));
}

/** Кто на карте спит: спящие и те, кому «спать» приказано в этот ход. */
export const dozers = (seen: Game, draft: Draft, me: PowerId): Unit[] =>
  [...sleeping(seen, draft, me), ...landOf(seen).units.filter((u) => u.power === me && orderOf(draft, u.id)?.order === 'sleep')];

/** Клетка приказа отряда: куда он идёт или где стоит. Строка листа и итога ведёт туда. */
export function orderCell(seen: Game, order: Order): { x: number; y: number } | undefined {
  if (typeof order.x === 'number' && typeof order.y === 'number') return { x: order.x, y: order.y };
  const unit = typeof order.unit === 'string' ? landOf(seen).units.find((u) => u.id === order.unit) : undefined;
  const cell = unit && seen.board.cells[unit.cell];
  return cell && { x: cell.x, y: cell.y };
}

/** Приказы, у которых место не говорят: отряд не работает. */
const NO_PLACE = new Set(['sleep', 'disband', 'wake']);

/** Приказ словами с местом: «идти, Кастилия», у улучшения — работа: «пшеница → ур. 2, Кастилия». Координат игрок не видит. */
export function describe(seen: Game, order: Order): string {
  const said = TEXT[order.order] ?? order.order;
  // Без клетки — работа там, где отряд стоит.
  const unit = typeof order.unit === 'string' ? landOf(seen).units.find((u) => u.id === order.unit) : undefined;
  const cell = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(seen.board, order.x, order.y) : unit && seen.board.cells[unit.cell];
  if (!cell || NO_PLACE.has(order.order)) return said;
  const place = cell.province ? `, ${provinceName(seen, order.power, cell.province)}` : '';
  if (order.order !== 'improve') return said + place;
  const land = landOf(seen);
  const good = cell.terrain?.needsSurvey ? land.surveys[order.power]?.[cell.id] : cell.terrain?.resource;
  return good ? `${word('good', good)} → ур. ${levelOf(land, cell.id) + 1}${place}` : said + place;
}
/** То же без клетки: на карте её видно. */
export const shortly = (order: Order): string => TEXT[order.order] ?? order.order;
