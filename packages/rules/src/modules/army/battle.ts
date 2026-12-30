// Расчёт одного боя (Ч7–Ч18, Ч25–Ч28, Ш14, Г28): чистая функция, без состояния партии. Случай (Ч17) приходит снаружи — `luck.ts`; без него удары средние.

import { BREACH, COVER, FAR, FIELD_ROUNDS, GUNS, LINE, REGIMENTS, SIEGE_ROUNDS, STORMERS, WALL, type GunKind, type RegimentKind } from '../../content/index.ts';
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
  /** Ч21: у форта были пушки, и все разбиты, или стена проломлена. */
  readonly silenced: boolean;
  /** Ш13: хоть кто-то, полк или пушка, понёс потери. */
  readonly bloody: boolean;
  /** Ч21: как форт потерял уровень — стену проломили (Ч26), пушки взяли штурмом (Ч25) или подавили огнём. Не потерял — поля нет. */
  readonly fell?: Fell;
}

export type Fell = 'breach' | 'storm' | 'guns';

/** Полк, пушка форта или его стена в бою. */
interface Piece {
  readonly id: string | null;
  readonly attacker: boolean;
  /** Место в строю; −1 — пушка форта. */
  readonly place: number;
  /** Ч8: рукопашную артиллерия ведёт только рукопашной оценкой. */
  readonly artillery: boolean;
  /** Ч25: пехота, может лезть на стену. */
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

/** Ч8, Ч9, Ч15, Ч25: чем бьёт полк в этом раунде; 0 — не бьёт. */
function score(piece: Piece, distance: number, round: number, wall: boolean): number {
  const moving = piece.attacker && piece.heavy && round % 2 === 1;
  const fire = piece.range >= distance && !moving ? piece.fire : 0;
  if (distance > 1) return fire;
  // Через целую стену бьётся только пехота; остальные стреляют.
  if (wall) return piece.foot ? Math.max(fire, piece.melee) : fire;
  return piece.artillery ? piece.melee : Math.max(fire, piece.melee);
}

/** Один бой: `edge` — артиллерия атакующего бьёт по стене с края (Ч26), а не по пушкам. */
function fight(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind, roll: Roll, edge: boolean): BattleResult {
  const gun = { ...GUNS[kind], id: null, attacker: false, place: -1, artillery: true, foot: false, heavy: true, melee: 0, medals: 0, before: 0 };
  const guns = Array.from({ length: fort }, (): Piece => ({ ...gun, limit: breakingPoint(0), losses: 0 }));
  const rampart: Piece = { ...gun, fire: 0, limit: WALL * fort, losses: 0 };
  const ours = lineUp(attackers, true);
  const theirs = [...guns, ...lineUp(defenders, false)];
  let rounds = 0;
  let stormed = false;
  for (const distance of fort ? SIEGE_ROUNDS : FIELD_ROUNDS) {
    if (!ours.some(alive) || !theirs.some(alive)) break;
    rounds++;
    const wall = guns.some(alive) && alive(rampart);
    // Ч14: обе стороны бьют силой на начало раунда, поэтому потери копятся отдельно.
    const after = new Map([rampart, ...ours, ...theirs].map((p) => [p, p.losses]));
    const open = (e: Piece): boolean => after.get(e)! < e.limit;
    for (const [side, enemies] of [[ours, theirs], [theirs, ours]] as const)
      for (const piece of side.filter(alive)) {
        const blow = score(piece, distance, rounds, wall);
        if (!blow) continue;
        // Ч26: у края артиллерию достаёт одна пушка. Ч27: издали из-за стены бьют только по тем, у кого есть огонь.
        const seen = (e: Piece): boolean => !(edge && e.artillery && piece.place < 0 && piece !== guns[0]) && !(wall && distance > FAR.picky && e.fire === 0);
        const target = piece.attacker ? (edge && wall && piece.artillery ? rampart : enemies.find(open)) : enemies.find((e) => open(e) && seen(e));
        if (!target) continue;
        const ram = piece.attacker && piece.heavy && target.place < 0; // Ч28
        const far = piece.place < 0 && distance > FAR.half; // Ч27
        const hit = Math.floor((strengthOf(piece.losses, piece.medals) * blow * (10 + piece.medals) * (9 - target.armor) * (ram ? BREACH : 1)) / (far ? 2000 : 1000)); // Ч11
        const covered = wall && piece.attacker && !ram && target !== rampart;
        const lost = roll(covered ? Math.floor((hit * (100 - COVER[fort]!)) / 100) : hit, piece.attacker); // Ч12, Ч17
        after.set(target, Math.min(target.limit, after.get(target)! + lost)); // Ч13: лишнее пропадает
        if (covered && distance === 1 && piece.foot && target.place < 0 && piece.melee >= blow) stormed = true;
      }
    for (const [piece, losses] of after) piece.losses = losses;
  }
  const silenced = fort > 0 && !(guns.some(alive) && alive(rampart));
  return {
    won: ours.some(alive) && !theirs.some(alive),
    rounds,
    losses: [...ours, ...theirs].flatMap((p) => (p.id === null ? [] : [{ regiment: p.id, from: p.before, to: p.losses }])),
    silenced,
    bloody: [...ours, ...theirs].some((p) => p.losses > p.before),
    ...(silenced && { fell: !alive(rampart) ? 'breach' as const : stormed ? 'storm' as const : 'guns' as const }),
  };
}

const average: Roll = (blow) => blow;
const toll = (result: BattleResult, n: number): number => result.losses.slice(0, n).reduce((sum, l) => sum + l.to - l.from, 0);

/** Бой за область; `fort` — уровень форта, 0 — поле; `kind` — какие в нём пушки (У25); `roll` — случай (Ч17). */
export function battle(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind = 'royal', roll: Roll = average): BattleResult {
  const duel = (): BattleResult => fight(attackers, defenders, fort, kind, average, false);
  const edge = (): BattleResult => fight(attackers, defenders, fort, kind, average, true);
  // Ч26: пролом или дуэль с пушками — что в среднем бою лучше: победа, сбитый уровень форта, меньше своих потерь.
  const worth = (r: BattleResult): number => (r.won ? 2e6 : 0) + (r.silenced ? 1e6 : 0) - toll(r, attackers.length);
  const breach = fort > 0 && attackers.some((f) => !isBroken(f) && REGIMENTS[f.kind].arm.endsWith('Artillery')) && worth(edge()) > worth(duel());
  return fight(attackers, defenders, fort, kind, roll, breach);
}
