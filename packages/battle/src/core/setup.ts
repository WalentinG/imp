// Сборка боя: поле, полки сторон, расстановка.
import { LINE } from '@imp/rules/content';
import { makeField, zone, type FieldPlan } from './field.ts';
import { col, neighbors, row } from './hex.ts';
import { SPECS, specOf, type Battle, type Side, type Unit } from './types.ts';

/** Ходов на бой, как в оригинале; полков на сторону — 10, с «Национализмом» 12; генерал — сверх того. */
export const TURNS = 18;
export const MOST = 12;

export interface Recruit {
  readonly kind: string;
  readonly medals?: number;
  /** Потери до боя, 0–100. */
  readonly losses?: number;
}

export interface Plan extends FieldPlan {
  readonly armies: readonly [readonly Recruit[], readonly Recruit[]];
}

/** Строй по умолчанию: пехота впереди, стрелки и пушки за ней, конница по краям. Чем меньше число, тем ближе к врагу. */
function depth(kind: string): number {
  const { arm, fire } = SPECS[kind]!;
  if (arm === 'general' || arm === 'heavyArtillery') return 2;
  if (arm === 'lightArtillery' || arm === 'archers') return 1;
  return arm === 'heavyInfantry' && fire > 0 ? 1 : 0;
}
const wing = (kind: string): boolean => SPECS[kind]!.arm.endsWith('Cavalry');

/** Расставить сторону в её зоне. */
export function deploy(b: Battle, side: Side): void {
  const cells = zone(b, side);
  const free = new Set(cells.filter((cell) => !b.units.some((u) => u.at === cell && u.gun)));
  const zoneSet = new Set(cells);
  const mine = b.units.filter((u) => u.side === side && !u.gun);
  const front = side === 0 ? Math.max(...cells.map((c) => col(b.w, c))) : Math.min(...cells.map((c) => col(b.w, c)));
  const back = side === 0 ? -1 : 1;
  const mid = (b.h - 1) / 2;
  // Середину занимает пехота, края — конница; каждый берёт ближайшую свободную клетку своей линии.
  const order = [...mine].sort((a, c) => Number(wing(a.kind)) - Number(wing(c.kind)) || LINE.indexOf(SPECS[a.kind]!.arm as never) - LINE.indexOf(SPECS[c.kind]!.arm as never));
  for (const u of order) {
    const want = front + back * depth(u.kind);
    let best = -1, score = Infinity;
    for (const cell of free) {
      const off = Math.abs(row(b.w, cell) - mid);
      // Вплотную не встают: строй читается, когда между полками есть воздух.
      const crowd = neighbors(b.w, b.h, cell).filter((n) => zoneSet.has(n) && !free.has(n)).length;
      const s = Math.abs(col(b.w, cell) - want) * 10 + (wing(u.kind) ? mid - off : off) + crowd * 4 + (row(b.w, cell) % 2 ? 0.3 : 0);
      if (s < score) [best, score] = [cell, s];
    }
    u.at = best;
    free.delete(best);
  }
}

export function makeBattle(plan: Plan): Battle {
  const field = makeField(plan);
  const units: Unit[] = [];
  const add = (side: Side, kind: string, gun: boolean, at: number, medals = 0, losses = 0): void => {
    units.push({ id: units.length, side, kind, medals, gun, before: losses, red: losses, gray: Math.min(100 - losses, Math.floor((losses * (4 - medals)) / 4)), at, mp: 0, moved: 0, acted: false, done: false, reserved: 0, winded: false, fate: 'ok' });
  };
  for (const side of [0, 1] as const) for (const r of plan.armies[side]) if (SPECS[r.kind]) add(side, r.kind, false, -1, r.medals, r.losses);
  for (const cell of field.gunCells) add(1, 'gun', true, cell);
  const b: Battle = { ...field, fort: plan.fort, guns: plan.guns, limit: TURNS, units, turn: 1, side: 0, rng: plan.seed >>> 0, over: null };
  deploy(b, 0);
  deploy(b, 1);
  // Первый ход — атакующего; защитник встречает его сбережённым огнём.
  for (const u of units) {
    u.mp = specOf(b, u).speed;
    u.reserved = u.side === 1 && specOf(b, u).fire > 0 && specOf(b, u).range > 1 ? (u.gun ? 2 : 1) : 0;
  }
  return b;
}

/** Переставить полк до первого выстрела: только в своей зоне, на свободную клетку. */
export function place(b: Battle, id: number, cell: number): boolean {
  const u = b.units[id];
  if (!u || u.gun || !zone(b, u.side).includes(cell) || b.units.some((x) => x.at === cell)) return false;
  u.at = cell;
  return true;
}
