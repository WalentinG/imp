// Имя области на экране — по её городу: номеров областей на карте нет. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { hiddenCells } from './unknown.ts';
import { townName } from './words.ts';

/** Город области, если игрок его открыл (Й5): у области, открытой с краю, город ещё тайна. */
function townOf(seen: Game, me: PowerId, province: number): { name: string; cell: Cell } | undefined {
  const town = seen.board.towns.find((t) => t.province === province);
  return town && !hiddenCells(seen, me).has(town.cell) ? { name: town.name, cell: seen.board.cells[town.cell]! } : undefined;
}

/** «Руан»; у области без города или с неоткрытым городом — «№ 12». */
export function provinceName(seen: Game, me: PowerId, province: number): string {
  const town = townOf(seen, me, province);
  return town ? townName(town.name) : `№ ${province}`;
}

/** Клетка города области: туда ведёт строка итога. */
export function provinceCell(seen: Game, me: PowerId, province: number): { x: number; y: number } | undefined {
  const cell = townOf(seen, me, province)?.cell;
  return cell && { x: cell.x, y: cell.y };
}
