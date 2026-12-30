// «Силён против» и «Слаб против»: полки — по таблице «Кто кого бьёт», корабли — по бою движка. DOM нет.
// Судим по виду, а не по партии: чужих войск здесь не выдать. Морской бой движок наружу не отдаёт — его итог лежит таблицей, тест `hire.test.ts` сверяет её с движком.
import { LINE, REGIMENTS, type Arm, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { armKinds, eraOf } from './economyKinds.ts';

export interface Duel<T> {
  /** Кого бьёт и кто бьёт его: от самого явного. */
  readonly beats: readonly T[];
  readonly fears: readonly T[];
}

/** Перевес в морском бою, с которого «справится» или «беречь»: разница потерь сторон, сотая доля всей стороны. */
export const SEA_EDGE = 10;
const ERAS = 4;

const HORSE = ['lanceCavalry', 'heavyCavalry', 'lightCavalry'] as const;
/** «Кто кого бьёт» из `docs/engine`: против кого род силён и против кого слаб, главный враг первым. Лучников в таблице нет: они за строем, конница их сносит. */
export const TABLE: Readonly<Record<Arm, Duel<Arm>>> = {
  lightInfantry: { beats: ['lineInfantry'], fears: ['lightCavalry', 'heavyInfantry', 'lanceCavalry', 'heavyCavalry'] },
  lineInfantry: { beats: HORSE, fears: ['heavyInfantry', 'lightInfantry'] },
  heavyInfantry: { beats: ['lineInfantry', 'lightInfantry'], fears: ['heavyCavalry', 'heavyArtillery'] },
  archers: { beats: [], fears: HORSE },
  heavyCavalry: { beats: ['heavyInfantry', 'lightInfantry', 'lightCavalry', 'heavyArtillery', 'lightArtillery'], fears: ['lineInfantry'] },
  lanceCavalry: { beats: ['heavyInfantry', 'lightInfantry', 'heavyArtillery', 'lightArtillery'], fears: ['lineInfantry'] },
  lightCavalry: { beats: ['lightInfantry', 'heavyArtillery', 'lightArtillery'], fears: ['lineInfantry', 'heavyCavalry'] },
  lightArtillery: { beats: ['lineInfantry', 'heavyInfantry'], fears: ['heavyArtillery'] },
  heavyArtillery: { beats: ['lineInfantry', 'heavyInfantry', 'lightArtillery'], fears: ['lightCavalry', 'lanceCavalry', 'heavyCavalry'] },
};

/** Вид рода в эту эпоху; рода ещё нет — `undefined`. */
export const kindIn = (arm: Arm, era: number): RegimentKind | undefined => armKinds(arm).filter((kind) => eraOf(kind) <= era).at(-1);

/** В какой эпохе сравнивать вид, если игрок дошёл до `era`: пока его не сменил следующий вид рода. Лучники живут во всех четырёх, пикинёры — только в первой. */
export function eraFor(kind: RegimentKind, era: number): number {
  const next = armKinds((LINE as readonly Arm[]).find((arm) => armKinds(arm).includes(kind))!).find((k) => eraOf(k) > eraOf(kind));
  return Math.min(Math.max(era, eraOf(kind)), next ? eraOf(next) - 1 : ERAS);
}

/** Ополчение не стреляет, поэтому пик не бьёт: в таблице лёгкая пехота — с ружьём. */
const unarmed = (kind: RegimentKind): boolean => REGIMENTS[kind].arm === 'lightInfantry' && !REGIMENTS[kind].fire;
const wins = (kind: RegimentKind, foe: RegimentKind): boolean => !unarmed(kind) && TABLE[REGIMENTS[kind].arm].beats.includes(REGIMENTS[foe].arm);

/** Кого вид бьёт и кого боится в эпохе `era`. Боится и тех, кто сам против него силён: в таблице одна сторона бывает «ровно». */
export function duel(kind: RegimentKind, era: number): Duel<RegimentKind> {
  const { beats, fears } = TABLE[REGIMENTS[kind].arm];
  const at = (arms: readonly Arm[]): RegimentKind[] =>
    // Устаревшего в эту эпоху почти не встретить — он в конце.
    arms.flatMap((arm) => kindIn(arm, era) ?? []).sort((a, b) => Number(eraOf(a) < era) - Number(eraOf(b) < era));
  return {
    beats: at(beats).filter((foe) => wins(kind, foe)),
    fears: at([...fears, ...LINE.filter((arm) => !fears.includes(arm))]).filter((foe) => (fears.includes(REGIMENTS[foe].arm) && !unarmed(foe)) || wins(foe, kind)),
  };
}

/** Морской бой 1–3 на 1–3 между кораблями одной эпохи. */
export const SEA: Readonly<Record<ShipKind, Duel<ShipKind>>> = {
  carrack: { beats: [], fears: ['galleon', 'sloop', 'fluyte'] },
  fluyte: { beats: ['carrack'], fears: ['galleon'] },
  sloop: { beats: ['carrack'], fears: ['galleon'] },
  galleon: { beats: ['carrack', 'sloop', 'fluyte'], fears: [] },
  trader: { beats: [], fears: ['shipOfTheLine', 'frigate', 'indiaman'] },
  indiaman: { beats: ['trader'], fears: ['shipOfTheLine'] },
  frigate: { beats: ['trader'], fears: ['shipOfTheLine'] },
  shipOfTheLine: { beats: ['trader', 'frigate', 'indiaman'], fears: [] },
  clipper: { beats: [], fears: ['ironclad', 'raider', 'steamship'] },
  steamship: { beats: ['clipper'], fears: ['ironclad', 'raider'] },
  raider: { beats: ['clipper', 'steamship'], fears: ['ironclad'] },
  ironclad: { beats: ['clipper', 'steamship', 'raider'], fears: [] },
};
