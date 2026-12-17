// Ь21л: сколько морских зон от порта столицы до племён.
import { coastTouches, portZone, seaZones, zoneSteps, type Board, type ProvinceId, type ZoneId } from '@imp/rules/board';
import type { Realm } from './price.ts';

/** Зоны, из которых на область можно высадиться. */
export const shoresOf = (board: Board, province: ProvinceId): ZoneId[] => seaZones(board).cells.map((_, i) => i + 1).filter((zone) => coastTouches(board, province, zone));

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
