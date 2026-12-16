// Еда кораблей одной державы за ход (Щ6–Щ8): кто поел, что съедено, кто погиб от голода.

import { FOODS, SHIP_HUNGER, SHIP_REPAIR, type Bundle } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { take, type Tally } from '../industry/api.ts';
import type { Ship } from './api.ts';

interface Meal {
  /** Живые корабли с новым уроном, в том же порядке. */
  readonly ships: Ship[];
  readonly eaten: Tally;
  readonly hungry: number;
  readonly died: string[];
}

/** Еды не на всех: раньше едят те, кто раньше построен. Сытый чинит урон, если в этот ход не был в бою (Щ8), голодный получает его (Щ7). */
export function feed(ships: readonly DeepReadonly<Ship>[], shelf: Bundle, fought: ReadonlySet<string> = new Set()): Meal {
  const eaten: Tally = {};
  const fed = take({ ...shelf }, FOODS, ships.length, eaten);
  const after = ships.map((s, i) => ({ ...s, damage: i >= fed ? s.damage + SHIP_HUNGER : fought.has(s.id) ? s.damage : Math.max(0, s.damage - SHIP_REPAIR) }));
  return {
    ships: after.filter((s) => s.damage < 100),
    eaten,
    hungry: ships.length - fed,
    died: after.filter((s) => s.damage >= 100).map((s) => s.id),
  };
}
