// Груз державы за ход: что выработали клетки и города, каким путём оно едет и что влезло в трюмы (П5–П10, П13, К7, Ж11–Ж14, Й36, Щ14).

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board, CellId, ProvinceId } from '../../board/index.ts';
import { GOODS, type Bundle, type Good } from '../../content/index.ts';
import type { Settings } from '../../engine/index.ts';
import { yieldOf, type CiviliansState } from '../civilians/api.ts';
import { capitalOf, type PoliticsState } from '../politics/api.ts';
import type { TechnologyState } from '../technology/api.ts';
import { homeGrain, portsOf, ways, type PortCargo, type Shipment } from './api.ts';
import { hoards } from './riches.ts';
import { townGoods } from './towns.ts';

export type Tally = Partial<Record<Good, number>>;
export const put = (tally: Tally, good: Good, n: number): void => {
  if (n > 0) tally[good] = (tally[good] ?? 0) + n;
};
/** Товары в порядке таблицы GOODS: так события и склад не зависят от порядка обхода клеток. */
export const ordered = (tally: Tally): Bundle => Object.fromEntries(GOODS.filter((g) => tally[g]).map((g) => [g, tally[g]!]));

/** П9, П10: что из ждущего в портах влезает в трюмы. Трюм везёт 1 единицу за ход. */
function load(waiting: Tally, holds: number, split: Bundle | null): Tally {
  const loaded: Tally = {};
  if (split) {
    for (const good of GOODS) put(loaded, good, Math.min(waiting[good] ?? 0, split[good] ?? 0));
    return loaded;
  }
  for (let free = holds, moved = true; free > 0 && moved; ) {
    moved = false;
    for (const good of GOODS)
      if (free > 0 && (waiting[good] ?? 0) > (loaded[good] ?? 0)) {
        put(loaded, good, 1);
        free--;
        moved = true;
      }
  }
  return loaded;
}

/** Щ14: трюмов стало меньше, чем роздано приказом `holds`, — деление урезается с конца порядка товаров. */
function trimmed(split: Bundle | null, holds: number): Bundle | null {
  if (!split) return null;
  let over = Object.values(split).reduce((sum, n) => sum + (n ?? 0), 0) - holds;
  if (over <= 0) return split;
  const cut: Tally = { ...split };
  for (const good of [...GOODS].reverse()) {
    const part = Math.min(cut[good] ?? 0, over);
    if (part) cut[good] = cut[good]! - part;
    over -= part;
  }
  return cut;
}

/** Груз державы за ход и он же по портам отправления. */
export interface Load {
  readonly shipment: Shipment;
  readonly ports: readonly PortCargo[];
}

/** Что из ждущего в каждом порту увезли: если влез не весь товар, раньше берут из порта, построенного раньше. */
function byPort(waiting: ReadonlyMap<CellId, Tally>, loaded: Tally, ports: readonly CellId[]): PortCargo[] {
  const left: Tally = { ...loaded };
  return ports.flatMap((port) => {
    const goods: Tally = {};
    for (const good of GOODS) {
      const n = Math.min(waiting.get(port)?.[good] ?? 0, left[good] ?? 0);
      put(goods, good, n);
      left[good] = (left[good] ?? 0) - n;
    }
    return Object.keys(goods).length ? [{ port, goods: ordered(goods) }] : [];
  });
}

export function ship(board: Board, settings: Settings, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, science: DeepReadonly<TechnologyState>, power: PowerId, holds: number, split: Bundle | null): Load {
  const byLand: Tally = {};
  const waiting: Tally = {};
  const queued = new Map<CellId, Tally>();
  const lost: Tally = {};
  /** Груз ждёт трюмов в порту. */
  const queue = (port: CellId | null, good: Good, n: number): void => {
    if (port === null || n <= 0) return;
    put(waiting, good, n);
    if (!queued.has(port)) queued.set(port, {});
    put(queued.get(port)!, good, n);
  };
  const roads = ways(board, politics, land, science, power);
  /** Ж12: что отдают клетки области, до деления трюмов. */
  const carried = new Map<ProvinceId, Tally>();
  for (const [cell, link] of roads) {
    const made = yieldOf(board, land, cell);
    if (!made) continue;
    // П5, П6: по суше бесплатно, сколько даёт её уровень; до лучшего уровня добирает вода.
    const dry = Math.min(made.amount, link.land);
    const wet = Math.min(made.amount, Math.max(link.land, link.water)) - dry;
    put(byLand, made.good, dry);
    queue(link.port, made.good, wet);
    put(lost, made.good, made.amount - dry - wet);
    const { province } = board.cells[cell]!;
    if (!carried.has(province)) carried.set(province, {});
    put(carried.get(province)!, made.good, dry + wet);
  }
  for (const goods of townGoods(board, settings, land, science, power, roads, carried)) {
    put(byLand, goods.good, goods.dry);
    queue(roads.get(goods.town)!.port, goods.good, goods.wet);
    put(lost, goods.good, goods.lost);
  }
  put(byLand, 'grain', homeGrain(settings)); // П13
  // К7: море и клетка с рекой дают по 1 рыбе каждому порту рядом.
  const capital = capitalOf(politics, power);
  const ports = portsOf(board, politics, land, power);
  for (const port of ports) {
    const fish = [port, ...board.cells[port]!.neighbors].filter((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river).length;
    if (port === capital) put(byLand, 'fish', fish);
    else queue(port, 'fish', fish);
  }
  // Й32: чужие порты — после своих.
  const abroad = hoards(board, settings, politics, land, science, power);
  for (const { good, made, wet, port } of abroad) {
    queue(port, good, wet);
    put(lost, good, made - wet);
  }
  const foreign = land.ports.filter((port) => abroad.some((h) => h.port === port));
  const byWater = load(waiting, holds, trimmed(split, holds));
  for (const good of GOODS) put(lost, good, (waiting[good] ?? 0) - (byWater[good] ?? 0));
  const holdsUsed = Object.values(byWater).reduce((sum, n) => sum + n, 0);
  return { shipment: { power, byLand: ordered(byLand), byWater: ordered(byWater), lost: ordered(lost), holdsUsed }, ports: byPort(queued, byWater, [...ports, ...foreign]) };
}
