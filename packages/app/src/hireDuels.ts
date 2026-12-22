// «Силён против» и «Слаб против»: равные числом полки одной эпохи в поле, боем движка. DOM нет.
// Считается по виду, а не по партии: чужих войск здесь не выдать. Морской бой движок наружу не отдаёт — его итог лежит таблицей, тест `hire.test.ts` сверяет её с движком.
import { LINE, type Arm, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { battle, breakingPoint, type Fighter } from '@imp/rules/modules/army';
import { armKinds, eraOf } from './economyKinds.ts';

export interface Duel<T> {
  /** Кого бьёт и кто бьёт его: от самого явного. */
  readonly beats: readonly T[];
  readonly fears: readonly T[];
}

/** Перевес, с которого «силён» или «слаб»: разница потерь сторон, сотая доля всей стороны. */
export const [EDGE, SEA_EDGE] = [20, 10];
const SIZES = [1, 2, 3, 4, 5];
const ERAS = 4;

const side = (kind: RegimentKind, n: number, id: string): Fighter[] => Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, kind, losses: 0, points: 0 }));

/** Перевес нападающего вида над стоящим, от −100 до 100, в среднем по 1–5 полков. */
export function edge(attacker: RegimentKind, defender: RegimentKind): number {
  const whole = breakingPoint(0);
  const one = (n: number): number =>
    battle(side(attacker, n, 'a'), side(defender, n, 'd'), 0).losses.reduce((sum, { regiment, to }) => sum + (regiment.startsWith('a') ? -to : to), 0) * (100 / (whole * n));
  return SIZES.reduce((sum, n) => sum + one(n), 0) / SIZES.length;
}

/** Вид рода в эту эпоху; рода ещё нет — `undefined`. */
export const kindIn = (arm: Arm, era: number): RegimentKind | undefined => armKinds(arm).filter((kind) => eraOf(kind) <= era).at(-1);

/** В какой эпохе сравнивать вид, если игрок дошёл до `era`: пока его не сменил следующий вид рода. Лучники живут во всех четырёх, пикинёры — только в первой. */
export function eraFor(kind: RegimentKind, era: number): number {
  const next = armKinds((LINE as readonly Arm[]).find((arm) => armKinds(arm).includes(kind))!).find((k) => eraOf(k) > eraOf(kind));
  return Math.min(Math.max(era, eraOf(kind)), next ? eraOf(next) - 1 : ERAS);
}

const done = new Map<string, Duel<RegimentKind>>();
/** Кого вид бьёт и кого боится в эпохе `era`. Считается один раз. */
export function duel(kind: RegimentKind, era: number): Duel<RegimentKind> {
  const key = `${kind}:${era}`;
  const kept = done.get(key);
  if (kept) return kept;
  // Тяжёлая пушка после первой эпохи сильна только стоя (Ч15), поэтому «силён» — в обороне, «слаб» — в атаке; у прочих — среднее.
  const gun = armKinds('heavyArtillery').includes(kind) && era > 1;
  const rows = LINE.flatMap((arm) => kindIn(arm, era) ?? []).filter((foe) => foe !== kind).map((foe) => {
    const [strikes, holds] = [edge(kind, foe), -edge(foe, kind)];
    const mean = (strikes + holds) / 2;
    // Устаревшего в эту эпоху почти не встретить — он в конце.
    return { foe, old: eraOf(foe) < era ? 1 : 0, up: gun ? holds : mean, down: gun ? strikes : mean };
  });
  const found = {
    beats: rows.filter((r) => r.up >= EDGE).sort((a, b) => a.old - b.old || b.up - a.up).map((r) => r.foe),
    fears: rows.filter((r) => r.down <= -EDGE).sort((a, b) => a.old - b.old || a.down - b.down).map((r) => r.foe),
  };
  done.set(key, found);
  return found;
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
