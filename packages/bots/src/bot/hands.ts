// Ъ116: второй строитель дома. Один строитель поднимает клетку за два-четыре хода; когда держава уже не мала, он занят, а материалы на следующий подъём еды уже лежат, держит рост он, а не чугун.
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import { UNIT_COST, type Bundle } from '@imp/rules/content';
import type { Lots } from '@imp/rules/modules/trade';
import { FLOOR } from './purse.ts';
import { young } from './growth.ts';
import { affords, civ, foreman, shelf, workersOf } from './parts.ts';
import { foodWorks } from './works.ts';

/** Строителей у державы, дома и за морем вместе: второй — сразу, третий — выросшей. */
const CREWS = 2;
const GROWN = 12;

export interface Hands {
  readonly orders: Order[];
  /** Что уйдёт со склада в этот ход. */
  readonly cost: Bundle;
  /** Чего не хватает на наём: это бот делает и держит. */
  readonly goal: Lots;
}

export function hands(game: Game, power: PowerId): Hands {
  const none: Hands = { orders: [], cost: {}, goal: {} };
  // Ъ182: дома не осталось ни одного строителя или инженера — нового нанимают раньше прочих трат, и малая держава тоже.
  const lost = (['engineer', 'builder'] as const).find((kind) => !foreman(game, power, kind));
  if (lost) {
    const order: Order = { power, order: 'hire', kind: lost };
    if (shelf(game, power).paper < UNIT_COST.paper!) return { ...none, goal: { paper: UNIT_COST.paper! } };
    return shelf(game, power).money >= UNIT_COST.money! && validate(game, order).ok ? { orders: [order], cost: UNIT_COST, goal: {} } : none;
  }
  const builders = civ(game).units.filter((u) => u.power === power && u.kind === 'builder');
  if (young(game, power) || builders.length >= CREWS + Number(workersOf(game, power) >= GROWN) || builders.some((u) => !civ(game).works.some((w) => w.unit === u.id))) return none;
  const next = foodWorks(game, power);
  if (!Object.keys(next).length || !affords(game, power, next) || shelf(game, power).money < UNIT_COST.money! + FLOOR) return none;
  const order: Order = { power, order: 'hire', kind: 'builder' };
  if (shelf(game, power).paper < UNIT_COST.paper!) return { ...none, goal: { paper: UNIT_COST.paper! } };
  return validate(game, order).ok ? { orders: [order], cost: UNIT_COST, goal: {} } : none;
}
