// Кто бьётся в бою: полки сторон, пушки форта и его стена (Ч13, Ч16, Ч26, Г28).

import { CAVALRY, GUNS, LINE, REAR, REGIMENTS, ROLES, STORMERS, WALL, type Arm, type Ground, type GunKind, type RegimentKind } from '../../content/index.ts';
import { breakingPoint, isBroken, medalsOf } from './api.ts';
import type { Limits } from './deploy.ts';

/** Ч44, Ч45: где идёт бой. Без поля — открытая земля, по суше. */
export interface Field {
  readonly ground?: Ground;
  /** Вся армия атакующего высаживается с моря. */
  readonly landing?: boolean;
  /** Ч47: предел полков у сторон; без него — обычный у обеих. */
  readonly limits?: Limits;
}

/** Полк на входе в бой. */
export interface Fighter {
  readonly id: string;
  readonly kind: RegimentKind;
  readonly losses: number;
  readonly points: number;
}

/** Полк, пушка форта или его стена в бою. */
export interface Piece {
  readonly id: string | null;
  readonly attacker: boolean;
  /** Место в строю; −1 — пушка форта и стена. */
  readonly place: number;
  /** Род войск; у пушки форта и стены — null. */
  readonly arm: Arm | null;
  readonly kind: RegimentKind | null;
  /** Ч8: рукопашную артиллерия ведёт только рукопашной оценкой. */
  readonly artillery: boolean;
  /** Ч25: пехота, может лезть на стену. */
  readonly foot: boolean;
  /** Ч15: тяжёлая артиллерия. */
  readonly heavy: boolean;
  readonly cavalry: boolean;
  /** Ч30: стоит в тылу. */
  readonly rear: boolean;
  /** Ч33: линейная пехота. */
  readonly pike: boolean;
  /** Ч35: быстрый — поле проходит броском. */
  readonly fast: boolean;
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  readonly medals: number;
  /** С этих потерь разбит; больше в бою не теряет (Ч13). */
  readonly limit: number;
  readonly before: number;
  losses: number;
  /** Ч37: сколько раз стрелял. */
  shots: number;
  /** Ч34: уже бился врукопашную. */
  clashed: boolean;
}

export const alive = (piece: Piece): boolean => piece.losses < piece.limit;

/** Ч13, Ч16: сторона в строю, без разбитых; одинаковые роды — в порядке списка. */
export const lineUp = (fighters: readonly Fighter[], attacker: boolean): Piece[] =>
  fighters
    .filter((f) => !isBroken(f))
    .map(({ id, kind, losses, points }): Piece => {
      const { arm, fire, melee, range, armor, speed } = REGIMENTS[kind];
      const medals = medalsOf(points);
      return {
        id, kind, arm, medals, attacker, fire, melee, range, armor, limit: breakingPoint(medals), place: LINE.indexOf(arm), before: losses, losses, shots: 0, clashed: false,
        artillery: arm === 'lightArtillery' || arm === 'heavyArtillery', foot: STORMERS.includes(arm), heavy: arm === 'heavyArtillery', cavalry: CAVALRY.includes(arm), rear: REAR.includes(arm), pike: arm === 'lineInfantry',
        fast: speed >= ROLES.fast,
      };
    })
    .sort((a, b) => a.place - b.place);

/** Г28, Ч26: пушки форта — по одной на уровень — и его стена. */
export function fortOf(fort: number, kind: GunKind): { guns: Piece[]; rampart: Piece } {
  const gun = { ...GUNS[kind], id: null, kind: null, arm: null, attacker: false, place: -1, artillery: true, foot: false, heavy: true, cavalry: false, rear: true, pike: false, fast: false, melee: 0, medals: 0, before: 0, shots: 0, clashed: false };
  return { guns: Array.from({ length: fort }, (): Piece => ({ ...gun, limit: breakingPoint(0), losses: 0 })), rampart: { ...gun, fire: 0, limit: WALL * fort, losses: 0 } };
}
