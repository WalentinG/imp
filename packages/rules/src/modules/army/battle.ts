// Расчёт одного боя (Ч7–Ч18, Ч25–Ч45, Ш14, Г28): чистая функция, без состояния партии. Случай (Ч17) приходит снаружи — `luck.ts`; без него удары средние.

import { FIELD_ROUNDS, GROUNDS, REGIMENTS, SIEGE_ROUNDS, type GunKind } from '../../content/index.ts';
import { isBroken, type Toll } from './api.ts';
import { strike, type Scene } from './blows.ts';
import { EQUAL, deployed } from './deploy.ts';
import { alive, fortOf, lineUp, type Field, type Fighter, type Piece } from './pieces.ts';

export type { Field, Fighter } from './pieces.ts';

/** Ч17: какой удар выйдет вместо среднего. */
export type Roll = (blow: number, attacker: boolean) => number;

export interface BattleResult {
  /** Ч18: победил атакующий. */
  readonly won: boolean;
  readonly rounds: number;
  /** Сначала атакующие, потом защитники; у стороны за теми, кто бился, стоит её запас (Ч47) с прежними потерями. */
  readonly losses: Toll[];
  /** Ч47: кто ждал в запасе: предел полков в бою. */
  readonly reserve: string[];
  /** Ч21: у форта были пушки, и все разбиты, или стена проломлена. */
  readonly silenced: boolean;
  /** Ш13: хоть кто-то, полк или пушка, понёс потери. */
  readonly bloody: boolean;
  /** Ч21: как форт потерял уровень — стену проломили (Ч26), пушки взяли штурмом (Ч25) или подавили огнём. Не потерял — поля нет. */
  readonly fell?: Fell;
}

export type Fell = 'breach' | 'storm' | 'guns';

const tolls = (side: readonly Piece[]): Toll[] => side.flatMap((p) => (p.id === null ? [] : [{ regiment: p.id, from: p.before, to: p.losses }]));
/** Кто не бился: потери прежние; разбитых здесь нет (Ч16). */
export const unhurt = (side: readonly Fighter[]): Toll[] => side.filter((f) => !isBroken(f)).map((f) => ({ regiment: f.id, from: f.losses, to: f.losses }));

/** Один бой: `edge` — артиллерия атакующего бьёт по стене с края (Ч26), а не по пушкам. */
function fight(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind, roll: Roll, edge: boolean, field: Field): BattleResult {
  const ground = GROUNDS[fort ? 'open' : field.ground ?? 'open']; // Ч44: земля — только в поле
  const { guns, rampart } = fortOf(fort, kind);
  const { attacker, defender } = field.limits ?? EQUAL; // Ч47
  const [first, second] = [deployed(attackers, attacker), deployed(defenders, defender)];
  const spare = (side: readonly Fighter[], sent: readonly Fighter[]): Fighter[] => (side.length > sent.length ? side.filter((f) => !isBroken(f) && !sent.includes(f)) : []);
  const [waiting, resting] = [spare(attackers, first), spare(defenders, second)];
  const ours = lineUp(first, true);
  const theirs = [...guns, ...lineUp(second, false)];
  let rounds = 0;
  let stormed = false;
  for (const distance of fort ? SIEGE_ROUNDS : ground.far ? FIELD_ROUNDS : FIELD_ROUNDS.slice(1)) {
    if (!ours.some(alive) || !theirs.some(alive)) break;
    rounds++;
    const wall = guns.some(alive) && alive(rampart);
    // Ч14: обе стороны бьют силой на начало раунда, поэтому потери копятся отдельно.
    const after = new Map([rampart, ...ours, ...theirs].map((p) => [p, p.losses]));
    const open = (e: Piece): boolean => after.get(e)! < e.limit;
    const fronts = [ours, theirs].map((side) => side.filter((p) => alive(p) && !p.rear).length);
    for (const [side, enemies, spare] of [[ours, theirs, fronts[0]! - fronts[1]!], [theirs, ours, fronts[1]! - fronts[0]!]] as const) {
      const scene: Scene = { round: rounds, distance, fort, wall, edge, guns, rampart, side, enemies, open, ground, landing: field.landing === true, through: Math.max(0, spare), screened: enemies.some((e) => alive(e) && !e.rear) };
      for (const piece of side.filter(alive)) {
        const blow = strike(piece, scene);
        if (!blow) continue;
        after.set(blow.target, Math.min(blow.target.limit, after.get(blow.target)! + roll(blow.hit, piece.attacker))); // Ч13: лишнее пропадает; Ч17
        stormed ||= blow.storm;
      }
    }
    for (const [piece, losses] of after) piece.losses = losses;
  }
  const silenced = fort > 0 && !(guns.some(alive) && alive(rampart));
  return {
    won: ours.some(alive) && !theirs.some(alive),
    rounds,
    losses: [...tolls(ours), ...unhurt(waiting), ...tolls(theirs), ...unhurt(resting)],
    reserve: [...waiting, ...resting].map((f) => f.id),
    silenced,
    bloody: [...ours, ...theirs].some((p) => p.losses > p.before),
    ...(silenced && { fell: !alive(rampart) ? 'breach' as const : stormed ? 'storm' as const : 'guns' as const }),
  };
}

const average: Roll = (blow) => blow;
const toll = (result: BattleResult, n: number): number => result.losses.slice(0, n).reduce((sum, l) => sum + l.to - l.from, 0);

/** Бой за область; `fort` — уровень форта, 0 — поле; `kind` — какие в нём пушки (У25); `roll` — случай (Ч17); `field` — земля и высадка (Ч44, Ч45). */
export function battle(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, kind: GunKind = 'royal', roll: Roll = average, field: Field = {}): BattleResult {
  const duel = (): BattleResult => fight(attackers, defenders, fort, kind, average, false, field);
  const edge = (): BattleResult => fight(attackers, defenders, fort, kind, average, true, field);
  // Ч26: пролом или дуэль с пушками — что в среднем бою лучше: победа, сбитый уровень форта, меньше своих потерь.
  const worth = (r: BattleResult): number => (r.won ? 2e6 : 0) + (r.silenced ? 1e6 : 0) - toll(r, attackers.length);
  const breach = fort > 0 && attackers.some((f) => !isBroken(f) && REGIMENTS[f.kind].arm.endsWith('Artillery')) && worth(edge()) > worth(duel());
  return fight(attackers, defenders, fort, kind, roll, breach, field);
}
