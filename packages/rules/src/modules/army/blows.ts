// Удар одного полка в раунде: чем бьёт, по кому и во сколько раз сильнее (Ч8–Ч12, Ч15, Ч25–Ч43, Ч46).

import { BREACH, COVER, FAR, FIELD_ROUNDS, LANDING, ROLES, STORM, type GroundSpec } from '../../content/index.ts';
import { strengthOf } from './api.ts';
import { alive, type Piece } from './pieces.ts';

/** Раунд глазами одной стороны. */
export interface Scene {
  readonly round: number;
  readonly distance: number;
  readonly fort: number;
  /** Ч9: стена цела. */
  readonly wall: boolean;
  /** Ч26: артиллерия атакующего бьёт по стене с края. */
  readonly edge: boolean;
  readonly guns: readonly Piece[];
  readonly rampart: Piece;
  readonly side: readonly Piece[];
  readonly enemies: readonly Piece[];
  /** Ч13: цель в этом раунде ещё не разбита. */
  readonly open: (piece: Piece) => boolean;
  /** Ч44: земля; у форта — открытая. */
  readonly ground: GroundSpec;
  /** Ч45: атакующий высадился с моря. */
  readonly landing: boolean;
  /** Ч31: сколько конных ещё пройдёт мимо заслона. */
  through: number;
  /** Ч46: у противника жив заслон — его артиллерию из-за стены не достать. */
  readonly screened: boolean;
}

export interface Blow {
  readonly target: Piece;
  /** Потери цели до случая (Ч11, Ч12). */
  readonly hit: number;
  /** Ч25: штурм — рукопашная по пушке через целую стену. */
  readonly storm: boolean;
}

const front = (pieces: readonly Piece[]): Piece[] => pieces.filter((p) => !p.rear);
const times = (mult: number, percent: number): number => (mult * percent) / 100;

/** Ч30–Ч34, Ч40, Ч42, Ч43: по кому придётся рукопашная и во сколько раз она сильнее; некого — null. */
function melee(p: Piece, s: Scene): { target: Piece; mult: number } | null {
  const foes = s.distance === 1 ? s.enemies.filter((e) => s.open(e) && (!s.wall || (p.foot && (p.attacker || e.foot)))) : [];
  const ours = s.side.filter(alive);
  // Ч30: тыл за живым заслоном в рукопашную не идёт.
  if (!p.melee || !foes.length || (s.wall && !p.foot) || (p.rear && front(ours).length > 0)) return null;
  let [target, mult] = [foes[0]!, 100];
  if (!s.wall) {
    const [screen, back] = [front(foes), foes.filter((e) => e.rear)];
    const mine = p.rear ? ours : front(ours);
    const i = mine.indexOf(p);
    if (p.cavalry && screen.length && back.length && s.through > 0) {
      s.through--; // Ч31
      [target, mult] = [back.at(-1)!, ROLES.through];
    } else {
      const line = screen.length ? screen : back;
      target = line[i % line.length]!; // Ч32
      if (i >= line.length) mult = ROLES.flank;
    }
  }
  if (p.artillery && target.cavalry) return null; // Ч42
  if (p.cavalry && target.pike) mult = times(mult, ROLES.pikes.taken); // Ч33
  else if (p.cavalry && !p.clashed && !s.fort && s.ground.charge && !s.landing) mult = times(mult, p.arm === 'lanceCavalry' ? ROLES.charge.lance : ROLES.charge.other); // Ч34
  if (p.cavalry) mult = times(times(mult, s.ground.cavalry), p.attacker ? s.ground.riders : 100); // Ч44
  if (p.pike && target.cavalry) mult = times(mult, ROLES.pikes.hit);
  if (p.cavalry && target.artillery && mult < ROLES.crew) mult = times(mult, ROLES.crew); // Ч42
  if (target.arm === 'heavyCavalry') mult = times(mult, ROLES.cuirass); // Ч40
  if (p.kind === 'clubmen') mult = times(mult, 100 + ROLES.mob.each * Math.min(ROLES.mob.most, ours.filter((q) => q.kind === 'clubmen').length - 1)); // Ч43
  return { target, mult };
}

/** Ч10, Ч13, Ч26, Ч27, Ч36–Ч39, Ч41, Ч46: по кому придётся выстрел и во сколько раз он сильнее; некого — null. */
function shot(p: Piece, s: Scene): { target: Piece; mult: number } | null {
  // Ч46: артиллерию за живым заслоном из-за стены не достать; встала на выстрел — издали бьют и по заслону без огня.
  const battery = s.wall && s.screened && s.enemies.some((e) => alive(e) && e.artillery && e.range >= s.distance);
  const far = (e: Piece): boolean => s.wall && s.distance > FAR.picky && e.fire === 0;
  // Ч26: у края артиллерию достаёт одна пушка. Ч27: издали из-за стены бьют только по тем, у кого есть огонь.
  const seen = (e: Piece): boolean => !(s.edge && e.artillery && p.place < 0 && p !== s.guns[0]) && !(far(e) && !(battery && !e.rear)) && !(s.wall && s.screened && e.artillery);
  // Ч35: быстрые проходят поле броском — на подходе по ним не стреляют.
  const dash = (e: Piece): boolean => e.fast && !s.fort && s.ground.far && s.distance > 1 && s.distance < FIELD_ROUNDS[0]!;
  const target = p.attacker && s.edge && s.wall && p.artillery ? s.rampart : s.enemies.find((e) => s.open(e) && !dash(e) && (p.attacker || seen(e)));
  if (!target) return null;
  let mult = 100;
  if (target.arm === 'lightInfantry' && target.fire > 0) mult = times(mult, ROLES.skirmish); // Ч36
  if (target.arm === 'lightCavalry') mult = times(mult, ROLES.gallop); // Ч39
  if (p.arm === 'heavyInfantry' && (!p.attacker || p.shots > 0)) mult = times(mult, ROLES.volley); // Ч37
  if (p.arm === 'archers' && target.armor >= ROLES.plate.armor) mult = times(mult, ROLES.plate.hit); // Ч38
  if (p.arm === 'lightArtillery' && s.distance <= ROLES.canister.from) mult = times(mult, ROLES.canister.hit); // Ч41
  if ((p.place < 0 && s.distance > FAR.half) || (!p.attacker && far(target))) mult /= 2; // Ч27, Ч46
  mult = times(times(mult, s.ground.fire), p.attacker && p.artillery ? s.ground.guns : 100); // Ч44
  return { target, mult };
}

/** Удар полка в этом раунде; не бьёт — null. Помечает, что полк стрелял или бился. */
export function strike(p: Piece, s: Scene): Blow | null {
  const moving = p.attacker && p.heavy && s.round % 2 === 1; // Ч15
  // Ч8: вплотную артиллерия стреляет только из-за стены или из-за своего заслона (Ч30).
  const sheltered = s.wall || front(s.side.filter(alive)).length > 0;
  const fire = p.range + (p.attacker ? 0 : s.ground.reach) >= s.distance && !moving && !(p.artillery && s.distance === 1 && !sheltered) ? p.fire : 0;
  const hand = melee(p, s);
  const byHand = hand !== null && (p.melee >= fire || !fire);
  const aim = byHand ? hand : fire ? shot(p, s) : null;
  if (!aim) return null;
  const { target } = aim;
  let { mult } = aim;
  // Ч40: тяжёлая конница в первой сшибке бьёт огнём и клинком сразу.
  const score = byHand ? p.melee + (p.arm === 'heavyCavalry' && !p.clashed ? p.fire : 0) : fire;
  const ram = !byHand && p.attacker && p.artillery && target.place < 0; // Ч28
  if (ram) mult *= BREACH;
  if (p.attacker) mult = times(times(mult, s.ground.attack), s.landing && s.round <= LANDING.rounds ? LANDING.attack : 100); // Ч44, Ч45
  if (byHand) p.clashed = true;
  else p.shots++;
  const hit = Math.floor((strengthOf(p.losses, p.medals) * score * (10 + p.medals) * (9 - target.armor) * mult) / 100000); // Ч11
  // Ч12, Ч38: стена не укрывает от тяжёлой артиллерии, лучников, гренадеров и гвардии; сама стена — не укрытие себе.
  const bare = ram || target === s.rampart || p.arm === 'archers' || p.kind === 'grenadiers' || p.kind === 'guards';
  const covered = s.wall && p.attacker && !bare;
  const kept = covered ? Math.floor((hit * (100 - COVER[s.fort]!)) / 100) : hit;
  // Ч25: рукопашная через стену слабеет с её уровнем.
  return { target, hit: covered && byHand ? Math.floor((kept * STORM[s.fort]!) / 100) : kept, storm: byHand && s.wall && p.attacker && target.place < 0 };
}
