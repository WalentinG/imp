// Морской бой двух флотов: чистая функция, как `battle.ts` у `army` (Щ27–Щ32). Случай (Щ31) приходит кубиком; без него удар средний.

import { CLOSE_RANGE, CLOSE_ROUNDS, FAR_RANGES, FAR_ROUNDS_LEAD, SHIPS, SHIP_KINDS, type ShipClass, type ShipKind } from '../../content/index.ts';

/** Корабль в бою; список флота идёт в порядке постройки. */
export interface Combatant {
  readonly id: string;
  readonly kind: ShipKind;
  /** Урон до боя, 0–99. */
  readonly damage: number;
  /** Медали: каждая даёт +10% к удару (Щ10). */
  readonly medals: number;
}

/** Итог боя: урон каждого корабля после, в порядке списка; 100 — потоплен (Щ32). */
export interface Outcome {
  readonly rounds: number;
  readonly a: readonly number[];
  readonly b: readonly number[];
}

/** Щ31: удар после броска; `first` — бьёт первый флот. */
export type Roll = (blow: number, first: boolean) => number;
const even: Roll = (hit) => hit;

/** Щ30: боевые, быстрые, купцы. */
const CLASSES: readonly ShipClass[] = ['battle', 'fast', 'merchant'];

/** Щ30: строй от первых к последним; внутри рода новые виды раньше старых, внутри вида — кто раньше построен. Возвращает номера кораблей списка. */
export function line(ships: readonly Combatant[]): number[] {
  return ships
    .map((_, i) => i)
    .sort((x, y) => {
      const [p, q] = [ships[x]!.kind, ships[y]!.kind];
      return CLASSES.indexOf(SHIPS[p].class) - CLASSES.indexOf(SHIPS[q].class) || SHIP_KINDS.indexOf(q) - SHIP_KINDS.indexOf(p) || x - y;
    });
}

/** Скорость флота — ход самого медленного; дальность — самого дальнобойного корабля. */
export const speedOf = (ships: readonly Pick<Combatant, 'kind'>[]): number => Math.min(...ships.map((s) => SHIPS[s.kind].speed));
export const reachOf = (ships: readonly Pick<Combatant, 'kind'>[]): number => Math.max(...ships.map((s) => SHIPS[s.kind].range));

/** Щ29: сколько урона наносит выстрел. */
export function blow(shooter: Combatant, damage: number, target: Combatant): number {
  const { fire } = SHIPS[shooter.kind];
  const { vulnerability, hull } = SHIPS[target.kind];
  return Math.floor((fire * (100 - damage) * (10 + shooter.medals) * vulnerability) / (1000 * hull));
}

/** Щ27, Щ28: дистанции раундов. Флот, который и быстрее, и достаёт дальше, держит дальние дистанции вдвое дольше. */
export function distances(a: readonly Combatant[], b: readonly Combatant[]): number[] {
  const lead = (x: readonly Combatant[], y: readonly Combatant[]): boolean => speedOf(x) > speedOf(y) && reachOf(x) > reachOf(y);
  const far = FAR_RANGES.flatMap((d) => Array<number>(lead(a, b) || lead(b, a) ? FAR_ROUNDS_LEAD : 1).fill(d));
  return [...far, ...Array<number>(CLOSE_ROUNDS).fill(CLOSE_RANGE)];
}

/** Щ30, Щ31: один залп одной стороны по строю другой, по урону на начало раунда; цель — первый не потопленный в этом раунде. */
function volley(shooters: readonly Combatant[], start: readonly number[], order: readonly number[], targets: readonly Combatant[], row: readonly number[], damage: number[], distance: number, roll: (hit: number) => number): void {
  for (const i of order) {
    if (start[i]! >= 100 || SHIPS[shooters[i]!.kind].range < distance) continue;
    const j = row.find((t) => damage[t]! < 100);
    if (j === undefined) return; // лишнее пропадает
    damage[j] = Math.min(100, damage[j]! + roll(blow(shooters[i]!, start[i]!, targets[j]!)));
  }
}

/** Щ27–Щ32: бой идёт раундами, обе стороны бьют одновременно; кончается, когда у одной стороны нет кораблей или кончились раунды. */
export const battle = (a: readonly Combatant[], b: readonly Combatant[], roll: Roll = even): Outcome => fight(a, b, a.length && b.length ? distances(a, b) : [], roll);

/** Щ25, Щ40: `n` залпов в упор вместо боя; `answer` — отвечает ли второй флот. */
export const volleys = (a: readonly Combatant[], b: readonly Combatant[], n: number, answer: boolean, roll: Roll = even): Outcome => fight(a, b, Array<number>(n).fill(CLOSE_RANGE), roll, answer);

function fight(a: readonly Combatant[], b: readonly Combatant[], ranges: readonly number[], roll: Roll, answer = true): Outcome {
  const [da, db] = [a.map((s) => s.damage), b.map((s) => s.damage)];
  const [la, lb] = [line(a), line(b)];
  let rounds = 0;
  for (const distance of ranges) {
    const [sa, sb] = [[...da], [...db]];
    volley(a, sa, la, b, lb, db, distance, (hit) => roll(hit, true));
    if (answer) volley(b, sb, lb, a, la, da, distance, (hit) => roll(hit, false));
    rounds++;
    if (da.every((d) => d >= 100) || db.every((d) => d >= 100)) break;
  }
  return { rounds, a: da, b: db };
}
