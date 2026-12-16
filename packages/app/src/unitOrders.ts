// Приказы отряду с карточки клетки: что предложить, можно ли и почему нет. DOM здесь нет.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import type { Good } from '@imp/rules/content';
import { CIVILIANS, fortOf, levelOf, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { check, orderOf, type Draft } from './draft.ts';
import { offerAt } from './lots.ts';
import { withTech, type TechRow } from './techText.ts';
import { hiddenCells } from './unknown.ts';

/** Приказы на клетке отряда и приказы, которым нужна вторая клетка. */
const HERE: Readonly<Record<string, readonly (readonly [order: string, label: string])[]>> = {
  builder: [['improve', 'Улучшить']],
  engineer: [['port', 'Порт'], ['fort', 'Форт']],
  explorer: [['prospect', 'Разведать']],
  merchant: [['buy', 'Купить землю']],
};
const AIMED: Readonly<Record<string, readonly (readonly [order: string, label: string])[]>> = { engineer: [['road', 'Дорога']] };
const TEXT: Readonly<Record<string, string>> = { move: 'идти', road: 'дорога', improve: 'улучшить', port: 'порт', fort: 'форт', prospect: 'разведать', buy: 'купить землю' };

export interface Choice {
  readonly label: string;
  /** Готовый приказ или, если нужна вторая клетка, его имя: клетку добавит `aimed`. */
  readonly order: Order | string;
  readonly verdict: Verdict;
}

const orderFor = (unit: Unit, order: string): Order => ({ power: unit.power, order, unit: unit.id });

/** Приказ со второй клеткой: `move` и `road`. */
export const aimed = (unit: Unit, order: string, x: number, y: number): Order => ({ ...orderFor(unit, order), x, y });

/** Отказ «нужна наука» — с её именем: какая поднимет здесь уровень клетки или форта. */
function named(seen: Game, unit: Unit, order: string, verdict: Verdict): Verdict {
  if (verdict.ok) return verdict;
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const terrain = seen.board.cells[unit.cell]?.terrain;
  const good = (terrain?.needsSurvey ? land.surveys[unit.power]?.[unit.cell] : terrain?.resource) as Good | undefined;
  const opens = (t: TechRow): boolean =>
    order === 'fort' ? t.fort === fortOf(land, unit.cell) + 1 : order === 'improve' && !!good && (t.levels as Partial<Record<Good, number>>)[good] === levelOf(land, unit.cell) + 1;
  return { ok: false, reason: withTech(verdict.reason, opens) };
}

/** Кнопки отряда. У приказа со второй клеткой отказ один — отряд занят: его называет проверка `sleep`. */
export function choices(seen: Game, unit: Unit): Choice[] {
  const free = check(seen, orderFor(unit, 'sleep'));
  const price = offerAt(seen, unit.power, seen.board.cells[unit.cell]!)?.price;
  const here = (HERE[unit.kind] ?? []).map(([order, label]) => ({ label: order === 'buy' && price ? `${label} за ${price}` : label, order: orderFor(unit, order), verdict: named(seen, unit, order, check(seen, orderFor(unit, order))) }));
  const far = [...(AIMED[unit.kind] ?? []), ['move', 'Идти'] as const].map(([order, label]) => ({ label: `${label}…`, order, verdict: free }));
  return [...here, ...far];
}

/** Клетки, которые карта подсвечивает под приказ: для дороги — соседние, купцу — где продаётся земля, старателю — у края неоткрытого (Й8). */
export function targets(seen: Game, unit: Unit, order: string): { x: number; y: number }[] {
  return worth(seen, unit, order).filter((c) => check(seen, aimed(unit, order, c.x, c.y)).ok).map(({ x, y }) => ({ x, y }));
}

function worth(seen: Game, unit: Unit, order: string): readonly Cell[] {
  const { cells } = seen.board;
  if (order === 'road') return (cells[unit.cell]?.neighbors ?? []).map((id) => cells[id]!);
  if (unit.kind === 'merchant') return cells.filter((c) => offerAt(seen, unit.power, c));
  if (unit.kind !== 'explorer') return [];
  const hidden = hiddenCells(seen, unit.power);
  return cells.filter((c) => !hidden.has(c.id) && c.terrain && !c.terrain.water && c.neighbors.some((n) => hidden.has(n)));
}

/** Клетки своих отрядов, которые не заняты работой и ещё без приказа. */
export function idleCells(seen: Game, me: PowerId, draft: Draft): { x: number; y: number }[] {
  const { units } = seen.state.modules[CIVILIANS] as CiviliansState;
  const idle = units.filter((u) => u.power === me && !orderOf(draft, u.id) && check(seen, orderFor(u, 'sleep')).ok);
  return [...new Set(idle.map((u) => u.cell))].map((id) => seen.board.cells[id]!).map(({ x, y }) => ({ x, y }));
}

export const describe = (order: Order): string => (TEXT[order.order] ?? order.order) + (typeof order.x === 'number' ? ` в (${order.x}, ${order.y})` : '');
