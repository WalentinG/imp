// Расчёт одного боя (Ч7–Ч18, Г28): чистая функция, без состояния партии и без случайности (Ч17).

import { BROKEN, COVER, FIELD_ROUNDS, GUNS, LINE, REGIMENTS, SIEGE_ROUNDS, type GunKind, type RegimentKind } from '../../content/index.ts';
import type { Toll } from './api.ts';

/** Полк на входе в бой. */
export interface Fighter {
  readonly id: string;
  readonly kind: RegimentKind;
  readonly losses: number;
}

export interface BattleResult {
  /** Ч18: победил атакующий. */
  readonly won: boolean;
  readonly rounds: number;
  /** Все, кто был в бою: сначала атакующие, потом защитники. */
  readonly losses: Toll[];
  /** Ч21: у форта были пушки, и все разбиты. */
  readonly silenced: boolean;
}

/** Полк или пушка форта в бою. */
interface Piece {
  readonly id: string | null;
  readonly attacker: boolean;
  /** Место в строю; −1 — пушка форта. */
  readonly place: number;
  /** Ч8: рукопашную артиллерия ведёт только рукопашной оценкой. */
  readonly artillery: boolean;
  /** Ч15: тяжёлая. */
  readonly heavy: boolean;
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  readonly before: number;
  losses: number;
}

/** Раздел 2: сила полка без медалей — вдвое меньше потерь. */
const strength = (losses: number): number => Math.max(0, 100 - 2 * losses);
const alive = (piece: Piece): boolean => piece.losses < BROKEN;

/** Ч13, Ч16: сторона в строю, без разбитых; одинаковые роды — в порядке списка. */
const lineUp = (fighters: readonly Fighter[], attacker: boolean): Piece[] =>
  fighters
    .filter((f) => f.losses < BROKEN)
    .map(({ id, kind, losses }) => {
      const { arm, fire, melee, range, armor } = REGIMENTS[kind];
      return { id, attacker, place: LINE.indexOf(arm), artillery: arm === 'lightArtillery' || arm === 'heavyArtillery', heavy: arm === 'heavyArtillery', fire, melee, range, armor, before: losses, losses };
    })
    .sort((a, b) => a.place - b.place);

/** Ч8, Ч9, Ч15: чем бьёт полк в этом раунде; 0 — не бьёт. */
function score(piece: Piece, distance: number, round: number, wall: boolean): number {
  const moving = piece.attacker && piece.heavy && round % 2 === 1;
  const fire = piece.range >= distance && !moving ? piece.fire : 0;
  if (distance > 1 || wall) return fire;
  return piece.artillery ? piece.melee : Math.max(fire, piece.melee);
}

/** Бой за область; `fort` — уровень форта, 0 — поле; `kind` — какие в нём пушки (У25). */
export function battle(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind = 'royal'): BattleResult {
  const guns = Array.from({ length: fort }, (): Piece => ({ ...GUNS[kind], id: null, attacker: false, place: -1, artillery: true, heavy: true, melee: 0, before: 0, losses: 0 }));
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
        // Ч10: из-за целой стены бьют только по тем, у кого есть огонь.
        const target = blow ? enemies.find((e) => after.get(e)! < BROKEN && (piece.attacker || !wall || e.fire > 0)) : undefined;
        if (!target) continue;
        const hit = Math.floor((strength(piece.losses) * blow * (9 - target.armor)) / 100); // Ч11 без медалей
        const lost = wall && piece.attacker ? Math.floor((hit * (100 - COVER[fort]!)) / 100) : hit; // Ч12
        after.set(target, Math.min(BROKEN, after.get(target)! + lost)); // Ч13: лишнее пропадает
      }
    for (const [piece, losses] of after) piece.losses = losses;
  }
  return {
    won: ours.some(alive) && !theirs.some(alive),
    rounds,
    losses: [...ours, ...theirs].flatMap((p) => (p.id === null ? [] : [{ regiment: p.id, from: p.before, to: p.losses }])),
    silenced: fort > 0 && !guns.some(alive),
  };
}
