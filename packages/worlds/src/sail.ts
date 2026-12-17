// Ь21л: сколько морских зон от порта столицы до племён.
import { passable, portZone, seaZones, zoneSteps, type Board, type ProvinceId, type ZoneId } from '@imp/rules/board';
import type { Realm } from './price.ts';

/** Зоны, из которых на область можно высадиться, по возрастанию номера; то же, что coastTouches по каждой зоне, но за один обход. */
export function shoresOf(board: Board, province: ProvinceId): ZoneId[] {
  const { zoneOf } = seaZones(board);
  const open = (board.provinces.get(province)?.cells ?? []).filter((id) => passable(board.cells[id]!));
  return [...new Set(open.flatMap((id) => board.cells[id]!.neighbors.flatMap((n) => zoneOf.get(n) ?? [])))].sort((a, b) => a - b);
}

/** Шаги флота от порта столицы до берега; выйти из порта — тоже шаг (Щ18). */
export const stepsTo = (board: Board, realm: Realm, shores: readonly ZoneId[]): number => {
  const gate = portZone(board, realm.capital)!;
  return 1 + Math.min(...shores.map((zone) => zoneSteps(board, gate, zone) ?? Infinity));
};

/** Путь каждой державы до племён, в среднем; племя — номера его областей. */
export function voyagesOf(board: Board, realms: readonly Realm[], tribes: readonly (readonly ProvinceId[])[]): Map<string, number> {
  const shores = tribes.map((provinces) => provinces.flatMap((province) => shoresOf(board, province)));
  return new Map(realms.filter((r) => r.power).map((realm) => [realm.name, shores.reduce((sum, zones) => sum + stepsTo(board, realm, zones), 0) / shores.length]));
}
