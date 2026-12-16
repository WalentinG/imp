// Приказы отряду с карточки клетки: что предложить, можно ли и почему нет. DOM здесь нет.
import type { Game, Order, Verdict } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import { check } from './draft.ts';

/** Приказы на клетке отряда и приказы, которым нужна вторая клетка. */
const HERE: Readonly<Record<string, readonly (readonly [order: string, label: string])[]>> = {
  builder: [['improve', 'Улучшить']],
  engineer: [['port', 'Порт'], ['fort', 'Форт']],
  explorer: [['prospect', 'Разведать']],
};
const AIMED: Readonly<Record<string, readonly (readonly [order: string, label: string])[]>> = { engineer: [['road', 'Дорога']] };
const TEXT: Readonly<Record<string, string>> = { move: 'идти', road: 'дорога', improve: 'улучшить', port: 'порт', fort: 'форт', prospect: 'разведать' };

export interface Choice {
  readonly label: string;
  /** Готовый приказ или, если нужна вторая клетка, его имя: клетку добавит `aimed`. */
  readonly order: Order | string;
  readonly verdict: Verdict;
}

const orderFor = (unit: Unit, order: string): Order => ({ power: unit.power, order, unit: unit.id });

/** Приказ со второй клеткой: `move` и `road`. */
export const aimed = (unit: Unit, order: string, x: number, y: number): Order => ({ ...orderFor(unit, order), x, y });

/** Кнопки отряда. У приказа со второй клеткой отказ один — отряд занят: его называет проверка `sleep`. */
export function choices(seen: Game, unit: Unit): Choice[] {
  const free = check(seen, orderFor(unit, 'sleep'));
  const here = (HERE[unit.kind] ?? []).map(([order, label]) => ({ label, order: orderFor(unit, order), verdict: check(seen, orderFor(unit, order)) }));
  const far = [...(AIMED[unit.kind] ?? []), ['move', 'Идти'] as const].map(([order, label]) => ({ label: `${label}…`, order, verdict: free }));
  return [...here, ...far];
}

/** Соседние клетки, куда приказ со второй клеткой можно отдать: для дороги их подсвечивает карта. */
export function targets(seen: Game, unit: Unit, order: string): { x: number; y: number }[] {
  const near = seen.board.cells[unit.cell]?.neighbors ?? [];
  return near.map((id) => seen.board.cells[id]!).filter((c) => check(seen, aimed(unit, order, c.x, c.y)).ok).map(({ x, y }) => ({ x, y }));
}

export const describe = (order: Order): string => (TEXT[order.order] ?? order.order) + (typeof order.x === 'number' ? ` в (${order.x}, ${order.y})` : '');
