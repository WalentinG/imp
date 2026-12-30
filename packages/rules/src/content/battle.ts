// «Бой 2»: роды войск, земля и высадка в расчёте боя. Источник: «Свод правил — армия и бой», Ч30–Ч45. Числа — проценты удара [Н].

import type { Arm } from './army.ts';

/** Ч30: тыл — в рукопашной его достают, когда у врага не осталось заслона. */
export const REAR: readonly Arm[] = ['archers', 'lightArtillery', 'heavyArtillery'];
export const CAVALRY: readonly Arm[] = ['heavyCavalry', 'lanceCavalry', 'lightCavalry'];

export const ROLES = Object.freeze({
  /** Ч31: конница, прошедшая мимо заслона, бьёт тыл. */
  through: 200,
  /** Ч32: лишний полк бьёт с фланга. */
  flank: 125,
  /** Ч33: линейная пехота бьёт конницу, конница — её. */
  pikes: { hit: 150, taken: 75 },
  /** Ч34: первая рукопашная конницы: копейной и прочей. */
  charge: { lance: 200, other: 130 },
  /** Ч35: с такого «хода» полк быстрый: на подходе в поле по нему не стреляют. */
  fast: 6,
  /** Ч36: огонь по лёгкой пехоте с ружьём. */
  skirmish: 67,
  /** Ч37: залп тяжёлой пехоты с места. */
  volley: 125,
  /** Ч38: лучники по защите от такой и выше — латы не пробивают. */
  plate: { armor: 5, hit: 50 },
  /** Ч39: огонь по лёгкой коннице. */
  gallop: 50,
  /** Ч40: рукопашная по тяжёлой коннице. */
  cuirass: 75,
  /** Ч41: лёгкая артиллерия с этой дистанции и ближе. */
  canister: { from: 3, hit: 150 },
  /** Ч42: конница по орудию. */
  crew: 200,
  /** Ч43: дубинщикам за каждый свой полк дубинщиков рядом и не больше стольких полков. */
  mob: { each: 10, most: 3 },
});

/** Ч44: земля боя — преобладающая местность области. */
export type Ground = 'open' | 'forest' | 'hills' | 'mountains' | 'swamp';
/** Какая клетка какой землёй считается; прочие — открытая. */
export const GROUND_OF: Readonly<Record<string, Ground>> = Object.freeze({ F: 'forest', h: 'hills', b: 'hills', M: 'mountains', w: 'swamp' });

export interface GroundSpec {
  /** Огонь обеих сторон. */
  readonly fire: number;
  /** Любой удар атакующего. */
  readonly attack: number;
  /** Рукопашная конницы обеих сторон и, сверх того, конницы атакующего. */
  readonly cavalry: number;
  readonly riders: number;
  /** Огонь артиллерии атакующего. */
  readonly guns: number;
  /** Есть ли разгон (Ч34). */
  readonly charge: boolean;
  /** Есть ли раунд на дистанции 6 и бросок быстрых (Ч35). */
  readonly far: boolean;
  /** На сколько дальше достают стрелки защитника. */
  readonly reach: number;
}
const OPEN: GroundSpec = { fire: 100, attack: 100, cavalry: 100, riders: 100, guns: 100, charge: true, far: true, reach: 0 };
export const GROUNDS: Readonly<Record<Ground, GroundSpec>> = Object.freeze({
  open: OPEN,
  forest: { ...OPEN, fire: 70, cavalry: 60, charge: false, far: false },
  hills: { ...OPEN, attack: 85, reach: 1 },
  mountains: { ...OPEN, attack: 70, cavalry: 50, charge: false },
  swamp: { ...OPEN, attack: 80, riders: 50, guns: 50, charge: false },
});
/** Ч45: высадка с моря — сколько первых раундов атакующий бьёт слабее и на сколько. Разгона нет весь бой. */
export const LANDING = Object.freeze({ rounds: 4, attack: 90 });
