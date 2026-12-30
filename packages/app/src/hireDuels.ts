// «Силён против» и «Слаб против»: равные числом полки одной эпохи — боем движка. DOM нет.
// Судим по виду, а не по партии: чужих войск здесь не выдать. Морской бой движок наружу не отдаёт — его итог лежит таблицей, тест `hire.test.ts` сверяет её с движком.
import { LINE, REGIMENTS, type Arm, type RegimentKind, type ShipKind } from '@imp/rules/content';
import type { Fighter } from '@imp/rules/modules/army';
import { armKinds, eraOf } from './economyKinds.ts';
import { oddsOf } from './odds.ts';

export interface Duel<T> {
  /** Кого бьёт и кто бьёт его: главный первым. */
  readonly beats: readonly T[];
  readonly fears: readonly T[];
}

/** Перевес в морском бою, с которого «справится» или «беречь»: разница потерь сторон, сотая доля всей стороны. */
export const SEA_EDGE = 10;
const ERAS = 4;

/** С какого шанса «силён» и до какого «слаб»: побед из ста, трое на трое в поле. */
export const [STRONG, WEAK] = [65, 35];
const TROOPS = 3;
const TRIES = 100;

const side = (kind: RegimentKind, id: string): Fighter[] => Array.from({ length: TROOPS }, (_, i) => ({ id: `${id}${i}`, kind, losses: 0, points: 0 }));
const fought = new Map<string, number>();
/** Побед из ста у нападающего вида над стоящим. Каждая пара считается один раз. */
export function chance(attacker: RegimentKind, defender: RegimentKind): number {
  const key = `${attacker}:${defender}`;
  if (!fought.has(key)) fought.set(key, oddsOf(side(attacker, 'a'), side(defender, 'd'), 0, 'royal', TRIES).chance);
  return fought.get(key)!;
}

/** Вид рода в эту эпоху; рода ещё нет — `undefined`. */
export const kindIn = (arm: Arm, era: number): RegimentKind | undefined => armKinds(arm).filter((kind) => eraOf(kind) <= era).at(-1);

/** В какой эпохе сравнивать вид, если игрок дошёл до `era`: пока его не сменил следующий вид рода. Лучники живут во всех четырёх, пикинёры — только в первой. */
export function eraFor(kind: RegimentKind, era: number): number {
  const next = armKinds((LINE as readonly Arm[]).find((arm) => armKinds(arm).includes(kind))!).find((k) => eraOf(k) > eraOf(kind));
  return Math.min(Math.max(era, eraOf(kind)), next ? eraOf(next) - 1 : ERAS);
}

/** Кого вид бьёт и кого боится в эпохе `era`: в среднем в атаке и в обороне. Тяжёлая артиллерия — оружие обороны (Ч15), её судим только стоя. */
export function duel(kind: RegimentKind, era: number): Duel<RegimentKind> {
  const rows = LINE.flatMap((arm) => kindIn(arm, era) ?? []).filter((foe) => foe !== kind).map((foe) => {
    const holds = 100 - chance(foe, kind);
    return { foe, wins: REGIMENTS[kind].arm === 'heavyArtillery' ? holds : (chance(kind, foe) + holds) / 2 };
  });
  // Устаревшего в эту эпоху почти не встретить — он в конце.
  const old = ({ foe }: { foe: RegimentKind }): number => Number(eraOf(foe) < era);
  // Первым — самый грозный из побеждённых: на карточке видны трое.
  const might = ({ foe }: { foe: RegimentKind }): number => REGIMENTS[foe].fire + REGIMENTS[foe].melee;
  return {
    beats: rows.filter((r) => r.wins >= STRONG).sort((a, b) => old(a) - old(b) || might(b) - might(a)).map((r) => r.foe),
    fears: rows.filter((r) => r.wins <= WEAK).sort((a, b) => old(a) - old(b) || a.wins - b.wins).map((r) => r.foe),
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
