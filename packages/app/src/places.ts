// Имя области на экране — по её городу: номеров областей на карте нет. DOM нет.
import type { Game } from '@imp/rules';
import { word } from './words.ts';

/** «Руан»; у области без города — «№ 12». */
export function provinceName({ board }: Game, province: number): string {
  const town = board.towns.find((t) => t.province === province);
  return town ? word('town', town.name) : `№ ${province}`;
}

/** Клетка города области: туда ведёт строка итога. */
export function provinceCell({ board }: Game, province: number): { x: number; y: number } | undefined {
  const town = board.provinces.get(province)?.town;
  const cell = town == null ? undefined : board.cells[town];
  return cell && { x: cell.x, y: cell.y };
}
