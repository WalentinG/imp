// Отход (Ч19, Ч20, Ч22–Ч24): куда уходят полки, кто уходит без боя и сколько людей у спасшегося.

import { borders, coastTouches, seaZones, type Board, type ProvinceId } from '../../board/index.ts';
import { ESCAPED, LUCK, SHIPS, type GunKind } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import type { NavyState } from '../navy/api.ts';
import { capitalOf, hostOf, type PoliticsState } from '../politics/api.ts';
import type { Regiment } from './api.ts';
import { battle, type Field, type Fighter, type Roll } from './battle.ts';

/** Все удары стороны сильнее среднего на разброс Ч17, а врага — слабее на столько же. */
const favour = (attacker: boolean): Roll => (blow, side) => Math.floor((blow * (side === attacker ? 100 + LUCK.spread : 100 - LUCK.spread)) / 100);

/** Ч22: атакующему не взять область и при удаче. Если в среднем бою он собьёт форту уровень (Ч21), бой ему нужен. */
export const hopelessAttack = (ours: readonly Fighter[], theirs: readonly Fighter[], fort: number, guns?: GunKind, field?: Field): boolean =>
  !battle(ours, theirs, fort, guns, favour(true), field).won && !battle(ours, theirs, fort, guns, undefined, field).silenced;

/** Ч22: защитнику не удержать область и при удаче. */
export const hopelessDefence = (ours: readonly Fighter[], theirs: readonly Fighter[], fort: number, guns?: GunKind, field?: Field): boolean =>
  battle(ours, theirs, fort, guns, favour(false), field).won;

/** Ч23: погибший в бою полк, которому есть куда уйти, спасается с последними людьми. */
export const escaped = <R extends Regiment>(r: R): R => (r.losses > ESCAPED ? { ...r, losses: ESCAPED } : r);

export interface Refuge {
  /** Куда уйдут эти полки одного владельца из области `from`; кого нет в ответе, тому некуда. Места на кораблях не занимает. */
  find(from: ProvinceId, regiments: readonly Regiment[]): Map<string, ProvinceId>;
  /** То же, и места на кораблях заняты до конца хода. */
  take(from: ProvinceId, regiments: readonly Regiment[]): Map<string, ProvinceId>;
}

/** Отход этого хода; `owners` меняется по ходу боёв, поэтому читается при каждом вопросе. */
export function refugeIn(board: Board, politics: PoliticsState, navy: DeepReadonly<NavyState>, owners: Readonly<Record<ProvinceId, string>>): Refuge {
  const used = new Map<string, number>();
  const own = (p: ProvinceId, owner: string): boolean => owners[p] !== undefined && (owners[p] === owner || hostOf(politics, owners[p]!) === owner);
  /** Ч19: соседняя по суше своя область или своя колония, с меньшим номером. */
  const byLand = (from: ProvinceId, owner: string): ProvinceId | null => {
    const near = [...board.provinces.keys()].filter((p) => p !== from && own(p, owner) && borders(board, from, p));
    return near.length ? Math.min(...near) : null;
  };
  /** Ч24: с берега — в столицу, если есть корабли; сколько на них мест осталось. */
  const bySea = (from: ProvinceId, owner: string): { to: ProvinceId; berths: number } | null => {
    const berths = navy.ships.filter((s) => s.owner === owner).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0) - (used.get(owner) ?? 0);
    if (berths <= 0) return null;
    const to = board.cells[capitalOf(politics, owner)]!.province;
    return to !== from && own(to, owner) && seaZones(board).cells.some((_, i) => coastTouches(board, from, i + 1)) ? { to, berths } : null;
  };
  const plan = (from: ProvinceId, regiments: readonly Regiment[], keep: boolean): Map<string, ProvinceId> => {
    const owner = regiments[0]?.owner;
    if (owner === undefined) return new Map();
    const land = byLand(from, owner);
    if (land !== null) return new Map(regiments.map((r) => [r.id, land]));
    const sea = bySea(from, owner);
    if (!sea) return new Map();
    const aboard = regiments.slice(0, sea.berths);
    if (keep) used.set(owner, (used.get(owner) ?? 0) + aboard.length);
    return new Map(aboard.map((r) => [r.id, sea.to]));
  };
  return { find: (from, regiments) => plan(from, regiments, false), take: (from, regiments) => plan(from, regiments, true) };
}
