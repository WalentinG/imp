// Еда кораблей одной державы за ход (Щ6–Щ8): кто поел, что съедено, кто погиб от голода.

import { SHIP_HUNGER, SHIP_REPAIR, type Bundle } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import type { Tally } from '../industry/api.ts';
import { served } from '../army/api.ts';
import type { Ship } from './api.ts';

interface Meal {
  /** Живые корабли с новым уроном, в том же порядке. */
  readonly ships: Ship[];
  readonly eaten: Tally;
  readonly hungry: number;
  readonly died: string[];
}

/** Кого кормят последним (`last`, Ш16), сколько еды оставить для полков, прежде чем кормить их, и кто построен в этот ход (`fresh`): без еды он цел (Щ6). */
export interface Table {
  readonly last?: ReadonlySet<string>;
  readonly fresh?: ReadonlySet<string>;
  readonly reserve?: number;
}

/** Еды не на всех: раньше едят те, кто раньше построен. Сытый чинит урон, если в этот ход не был в бою (Щ8), голодный получает его (Щ7). */
export function feed(ships: readonly DeepReadonly<Ship>[], shelf: Bundle, fought: ReadonlySet<string> = new Set(), { last = new Set(), fresh = new Set(), reserve = 0 }: Table = {}): Meal {
  const eaten: Tally = {};
  const fed = served(ships, shelf, eaten, new Set([...last, ...fresh]), reserve);
  const starves = (s: { id: string }): boolean => !fed.has(s.id) && !fresh.has(s.id);
  const after = ships.map((s) => ({ ...s, damage: starves(s) ? s.damage + SHIP_HUNGER : fought.has(s.id) ? s.damage : Math.max(0, s.damage - SHIP_REPAIR) }));
  return {
    ships: after.filter((s) => s.damage < 100),
    eaten,
    hungry: ships.filter(starves).length,
    died: after.filter((s) => s.damage >= 100).map((s) => s.id),
  };
}
