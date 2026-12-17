// Ь21: цена старта державы = земля + положение. Земля — в долларах за ход, средняя по державам — 100 очков.
import { borders, distance, type Board, type CellId } from '@imp/rules/board';
import { DEPOSITS, START_PRICE, isTradeGood, terrainOf } from '@imp/rules/content';
import { pathsOf, watersAt } from './paths.ts';

/** Ь21б: еда и руда стоят как сырьё. */
const RAW = 100;
/** Ь21г: клетка стоит × FADE / (FADE + путь). */
const FADE = 10;
/** Ь21е–Ь21к, очки. */
const SEA_SIDE = 3;
const SEA_SIDE_CELLS = 2;
const RIVAL = -6;
const RIVAL_CAPITAL = -3;
const CAPITAL_NEAR = 8;
const MINOR = 8;
const PROVINCE = 5;
/** Ь21л: за каждую зону пути дальше среднего. */
const VOYAGE = -1;

export interface Realm {
  readonly name: string;
  readonly power: boolean;
  readonly provinces: readonly number[];
  readonly capital: CellId;
}

/** Цена старта по частям, в очках; `total` — сумма. */
export interface Price {
  readonly land: number;
  readonly sea: number;
  readonly rivals: number;
  readonly minors: number;
  readonly provinces: number;
  readonly tribes: number;
  readonly total: number;
}

/** Ь2: цена старта шести держав и разброс мира. */
export interface Report {
  readonly powers: Readonly<Record<string, Price>>;
  readonly spread: number;
}

/** Есть ли под клеткой руда; пока номер партии не выбран, не известно. */
export type Ore = (cell: CellId) => boolean;

/** Ь21а–Ь21в: $ за ход без скидки за путь. */
export function cellValue(code: string, found?: boolean): number {
  const { resource, maxLevel, needsSurvey } = terrainOf(code);
  if (!resource) return 0;
  const level = (1 + maxLevel) / 2;
  if (needsSurvey) return RAW * level * (found === undefined ? DEPOSITS[code]!.chance : Number(found));
  return (isTradeGood(resource) ? START_PRICE[resource] : RAW) * level;
}

const cellsOf = (board: Board, realm: Realm): CellId[] => realm.provinces.flatMap((p) => board.provinces.get(p)!.cells);

/** Ь21а–Ь21д: $ за ход со всей земли державы. */
export function landValue(board: Board, realm: Realm, ore?: Ore): number {
  const { ports, turns } = pathsOf(board, realm.provinces, realm.capital);
  const near = (id: CellId): number => FADE / (FADE + turns.get(id)!);
  const land = cellsOf(board, realm).reduce((sum, id) => sum + (turns.has(id) ? cellValue(board.cells[id]!.code, ore?.(id)) * near(id) : 0), 0);
  return land + ports.reduce((sum, id) => sum + RAW * watersAt(board, id) * near(id), 0);
}

/** Ь21е: у скольких сторон света берег не меньше двух клеток. */
export function seaSides(board: Board, realm: Realm): number {
  const sides = [0, 0, 0, 0];
  for (const id of cellsOf(board, realm)) {
    const { x, y, neighbors } = board.cells[id]!;
    const sea = neighbors.map((n) => board.cells[n]!).filter((c) => c.terrain!.water);
    [sea.some((c) => c.y < y), sea.some((c) => c.y > y), sea.some((c) => c.y === y && c.x < x), sea.some((c) => c.y === y && c.x > x)].forEach((here, i) => (sides[i]! += Number(here)));
  }
  return sides.filter((n) => n >= SEA_SIDE_CELLS).length;
}

/** С кем страна граничит по суше. Закрытую горами границу правила границей не считают (Ь47), поэтому и здесь её нет (Ь48). */
function neighboursOf(board: Board, realm: Realm, ownerOf: ReadonlyMap<number, Realm>): Set<Realm> {
  const found = new Set<Realm>();
  for (const p of realm.provinces)
    for (const q of new Set(board.provinces.get(p)!.cells.flatMap((id) => board.cells[id]!.neighbors.map((n) => board.cells[n]!.province)))) {
      const other = ownerOf.get(q);
      if (other && other !== realm && !found.has(other) && borders(board, p, q)) found.add(other);
    }
  return found;
}

/** Ь21: отчёт о цене старта. `ore` — руда выбранной партии, без неё руда считается по шансу; `voyages` — путь держав до племён (Ь21л), без него эта часть — 0. */
export function priceStart(board: Board, realms: readonly Realm[], ore?: Ore, voyages?: ReadonlyMap<string, number>): Report {
  const powers = realms.filter((r) => r.power);
  const ownerOf = new Map(realms.flatMap((r) => r.provinces.map((p) => [p, r] as const)));
  const neighbours = new Map(realms.map((r) => [r, neighboursOf(board, r, ownerOf)]));
  const rivalsOf = (r: Realm): Realm[] => [...neighbours.get(r)!].filter((n) => n.power);
  const lands = powers.map((p) => landValue(board, p, ore));
  const mean = lands.reduce((a, b) => a + b, 0) / lands.length;
  const voyage = powers.reduce((sum, { name }) => sum + (voyages?.get(name) ?? 0), 0) / powers.length;
  const prices = powers.map((power, i): [string, Price] => {
    const land = (100 * lands[i]!) / mean;
    const sea = SEA_SIDE * seaSides(board, power);
    const near = (rival: Realm): boolean => distance(board, board.cells[rival.capital]!, board.cells[power.capital]!) < CAPITAL_NEAR;
    const rivals = rivalsOf(power).reduce((sum, rival) => sum + RIVAL + (near(rival) ? RIVAL_CAPITAL : 0), 0);
    const minors = [...neighbours.get(power)!].filter((n) => !n.power).reduce((sum, minor) => sum + MINOR / rivalsOf(minor).length, 0);
    const provinces = PROVINCE * power.provinces.length;
    const tribes = voyages ? VOYAGE * (voyages.get(power.name)! - voyage) : 0;
    return [power.name, { land, sea, rivals, minors, provinces, tribes, total: land + sea + rivals + minors + provinces + tribes }];
  });
  const totals = prices.map(([, { total }]) => total);
  return { powers: Object.fromEntries(prices), spread: (Math.max(...totals) - Math.min(...totals)) / Math.max(...totals) };
}
