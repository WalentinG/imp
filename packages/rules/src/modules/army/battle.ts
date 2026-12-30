// Расчёт одного боя (Ч7–Ч18, Ш14, Г28): чистая функция, без состояния партии. Случай (Ч17) приходит снаружи — `luck.ts`; без него удары средние.

import { COVER, FIELD_ROUNDS, GUNS, LINE, REGIMENTS, SIEGE_ROUNDS, STORM, STORMERS, type GunKind, type RegimentKind } from '../../content/index.ts';
import { breakingPoint, isBroken, medalsOf, strengthOf, type Toll } from './api.ts';

/** Полк на входе в бой. */
export interface Fighter {
  readonly id: string;
  readonly kind: RegimentKind;
  readonly losses: number;
  readonly points: number;
}

/** Ч17: какой удар выйдет вместо среднего. */
export type Roll = (blow: number, attacker: boolean) => number;

export interface BattleResult {
  /** Ч18: победил атакующий. */
  readonly won: boolean;
  readonly rounds: number;
  /** Все, кто был в бою: сначала атакующие, потом защитники. */
  readonly losses: Toll[];
  /** Ч21: у форта были пушки, и все разбиты. */
  readonly silenced: boolean;
  /** Ш13: хоть кто-то, полк или пушка, понёс потери. */
  readonly bloody: boolean;
}

/** Полк или пушка форта в бою. */
interface Piece {
  readonly id: string | null;
  readonly attacker: boolean;
  /** Место в строю; −1 — пушка форта. */
  readonly place: number;
  /** Ч8: рукопашную артиллерия ведёт только рукопашной оценкой. */
  readonly artillery: boolean;
  /** Ч9: пехота, может лезть на стену. */
  readonly foot: boolean;
  /** Ч15: тяжёлая. */
  readonly heavy: boolean;
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  readonly medals: number;
  /** С этих потерь разбит; больше в бою не теряет (Ч13). */
  readonly limit: number;
  readonly before: number;
  losses: number;
}

const alive = (piece: Piece): boolean => piece.losses < piece.limit;

/** Ч13, Ч16: сторона в строю, без разбитых; одинаковые роды — в порядке списка. */
const lineUp = (fighters: readonly Fighter[], attacker: boolean): Piece[] =>
  fighters
    .filter((f) => !isBroken(f))
    .map(({ id, kind, losses, points }) => {
      const { arm, fire, melee, range, armor } = REGIMENTS[kind];
      const medals = medalsOf(points);
      return { id, medals, limit: breakingPoint(medals), attacker, place: LINE.indexOf(arm), artillery: arm === 'lightArtillery' || arm === 'heavyArtillery', foot: STORMERS.includes(arm), heavy: arm === 'heavyArtillery', fire, melee, range, armor, before: losses, losses };
    })
    .sort((a, b) => a.place - b.place);

/** Ч8, Ч9, Ч15: чем бьёт полк в этом раунде; 0 — не бьёт. */
function score(piece: Piece, distance: number, round: number, wall: boolean): number {
  const moving = piece.attacker && piece.heavy && round % 2 === 1;
  const fire = piece.range >= distance && !moving ? piece.fire : 0;
  if (distance > 1) return fire;
  // Пехота лезет на целую стену с трудом, а сверху её встречают в полную.
  if (wall) return piece.foot ? Math.max(fire, piece.attacker ? (piece.melee * STORM) / 100 : piece.melee) : fire;
  return piece.artillery ? piece.melee : Math.max(fire, piece.melee);
}

/** Бой за область; `fort` — уровень форта, 0 — поле; `kind` — какие в нём пушки (У25); `roll` — случай (Ч17). */
export function battle(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind = 'royal', roll: Roll = (blow) => blow): BattleResult {
  const guns = Array.from({ length: fort }, (): Piece => ({ ...GUNS[kind], id: null, attacker: false, place: -1, artillery: true, foot: false, heavy: true, melee: 0, medals: 0, limit: breakingPoint(0), before: 0, losses: 0 }));
  const ours = lineUp(attackers, true);
  const theirs = [...guns, ...lineUp(defenders, false)];
  let rounds = 0;
  for (const distance of fort ? SIEGE_ROUNDS : FIELD_ROUNDS) {
    if (!ours.some(alive) || !theirs.some(alive)) break;
    rounds++;
    const wall = guns.some(alive);
    // Ч14: обе стороны бьют силой на начало раунда, поэтому потери копятся отдельно.
    const after = new Map([...ours, ...theirs].map((p) => [p, p.losses]));
    for (const [side, enemies] of [[ours, theirs], [theirs, ours]] as const)
      for (const piece of side.filter(alive)) {
        const blow = score(piece, distance, rounds, wall);
        // Ч10: из-за целой стены бьют только по тем, у кого есть огонь, и по тем, кто на неё лезет.
        const target = blow ? enemies.find((e) => after.get(e)! < e.limit && (piece.attacker || !wall || e.fire > 0 || (e.foot && distance === 1))) : undefined;
        if (!target) continue;
        const hit = Math.floor((strengthOf(piece.losses, piece.medals) * blow * (10 + piece.medals) * (9 - target.armor)) / 1000); // Ч11
        const lost = roll(wall && piece.attacker ? Math.floor((hit * (100 - COVER[fort]!)) / 100) : hit, piece.attacker); // Ч12, Ч17
        after.set(target, Math.min(target.limit, after.get(target)! + lost)); // Ч13: лишнее пропадает
      }
    for (const [piece, losses] of after) piece.losses = losses;
  }
  return {
    won: ours.some(alive) && !theirs.some(alive),
    rounds,
    losses: [...ours, ...theirs].flatMap((p) => (p.id === null ? [] : [{ regiment: p.id, from: p.before, to: p.losses }])),
    silenced: fort > 0 && !guns.some(alive),
    bloody: [...ours, ...theirs].some((p) => p.losses > p.before),
  };
}
