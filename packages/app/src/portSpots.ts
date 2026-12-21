// Г21: инженер строит порт только там, где стоит. Чтобы игрок знал, куда его вести, карта показывает берега, где порт встанет.
import type { Game, Order } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { check } from './draft.ts';
import { hiddenCells } from './unknown.ts';

/** Та же партия, но отряд уже стоит на клетке `cell`: так движок сам скажет, примет ли он там порт. */
function standing(seen: Game, unit: Unit, cell: number): Game {
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const units = land.units.map((u) => (u.id === unit.id ? { ...u, cell } : u));
  return { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [CIVILIANS]: { ...land, units } } } };
}

/** Дойдёт ли инженер до клетки и поставит ли там потом порт; отбор дешёвый, как «вода рядом» в движке, решает всё равно движок. */
export function portAt(seen: Game, unit: Unit, cell: Cell): Order | null {
  const { cells } = seen.board;
  if (unit.kind !== 'engineer' || cell.id === unit.cell || !cell.terrain || cell.terrain.water) return null;
  if (!cell.river && !cell.neighbors.some((n) => cells[n]!.terrain?.water)) return null;
  const step: Order = { power: unit.power, order: 'move', unit: unit.id, x: cell.x, y: cell.y };
  const port: Order = { power: unit.power, order: 'port', unit: unit.id };
  return check(seen, step).ok && check(standing(seen, unit, cell.id), port).ok ? step : null;
}

/** Все такие берега: карта ставит на них якорь. */
export function portSpots(seen: Game, unit: Unit): Order[] {
  if (unit.kind !== 'engineer') return [];
  const dark = hiddenCells(seen, unit.power);
  return seen.board.cells.filter((c) => !dark.has(c.id)).flatMap((c) => portAt(seen, unit, c) ?? []);
}
