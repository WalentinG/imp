// Гражданские отряды: кто дома, кто за морем и кого нанять.
import type { Game, Order, PowerId } from '@imp/rules';
import type { UnitKind } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { civ } from '../first/parts.ts';
import { accepted, money } from './common.ts';
import { idle } from './works.ts';

/** Сколько каких отрядов нужно; первые важнее. */
export type Staff = readonly (readonly [UnitKind, number])[];

/** С такой казной нанимают отряды. */
const PURSE = 1000;

/** Столько строителей и столько инженеров работают дома; остальные — за морем. */
export const HOME_CREW = 2;
const countOf = (game: Game, power: PowerId, kind: UnitKind): number => civ(game).units.filter((u) => u.power === power && u.kind === kind).length;

/** Свободные отряды этого вида: первые нанятые — дома, прочие — за морем. */
export function crewOf(game: Game, power: PowerId, kind: UnitKind): { home: Unit[]; abroad: Unit[] } {
  const home = civ(game).units.filter((u) => u.power === power && u.kind === kind).slice(0, HOME_CREW).map((u) => u.id);
  const free = idle(game, power, kind);
  return { home: free.filter((u) => home.includes(u.id)), abroad: free.filter((u) => !home.includes(u.id)) };
}

/** Кого нанять: первого, кого не хватает и на кого хватает казны. */
export function hire(game: Game, power: PowerId, staff: Staff): Order[] {
  const kind = staff.find(([k, n]) => countOf(game, power, k) < n)?.[0];
  const order = { power, order: 'hire', kind };
  return kind && money(game, power) >= PURSE && accepted(game, order) ? [order] : [];
}

/** Не хватает ли кого-то из `staff`: под него копят бумагу. */
export const understaffed = (game: Game, power: PowerId, staff: Staff): boolean => staff.some(([k, n]) => countOf(game, power, k) < n);
