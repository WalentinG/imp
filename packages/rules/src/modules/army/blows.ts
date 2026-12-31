// Удар одного полка в раунде: чем бьёт, по кому и во сколько раз сильнее (Ч8–Ч12, Ч15, Ч26–Ч43, Ч48, Ч49).

import { BREACH, COVER, FAR, FIELD_ROUNDS, GUNPORT, LANDING, ROLES, type GroundSpec } from '../../content/index.ts';
import { strengthOf } from './api.ts';
import { alive, type Piece } from './pieces.ts';

/** Раунд глазами одной стороны. */
export interface Scene {
  readonly round: number;
  readonly distance: number;
  readonly fort: number;
  /** Ч9: стена цела — ни дыры, ни пролома; рукопашной через неё нет. */
  readonly intact: boolean;
  /** Ч12: стена укрывает от огня — жива хоть одна пушка, и стену не проломили с края. */
  readonly cover: boolean;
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
}

export interface Blow {
  readonly target: Piece;
  /** Потери цели до случая (Ч11, Ч12). */
  readonly hit: number;
}

const front = (pieces: readonly Piece[]): Piece[] => pieces.filter((p) => !p.rear);
const times = (mult: number, percent: number): number => (mult * percent) / 100;

/** Ч8, Ч15: каким огнём полк бьёт в этом раунде; не достаёт, идёт или остался без прикрытия вплотную — 0. */
function fireOf(p: Piece, s: Scene, own: readonly Piece[]): number {
  const moving = p.attacker && p.heavy && s.round % 2 === 1; // Ч15
  // Ч8: вплотную артиллерия стреляет только со стены, из-за целой стены или из-за своего заслона (Ч30).
  const sheltered = p.place < 0 || s.intact || front(own.filter(alive)).length > 0;
  if (p.attacker && p.artillery && s.fort > 0 && s.distance > FAR.siege) return 0; // Ч28: издали стену не пробить
  return p.range + (p.attacker ? 0 : s.ground.reach) >= s.distance && !moving && !(p.artillery && s.distance === 1 && !sheltered) ? p.fire : 0;
}

/** Ч30–Ч34, Ч40, Ч42, Ч43: по кому придётся рукопашная и во сколько раз она сильнее; некого — null. */
function melee(p: Piece, s: Scene): { target: Piece; mult: number } | null {
  // Ч9: через целую стену клинком не достать никому.
  const foes = s.distance === 1 && !s.intact ? s.enemies.filter(s.open) : [];
  const ours = s.side.filter(alive);
  // Ч30: тыл за живым заслоном в рукопашную не идёт.
  if (!p.melee || !foes.length || (p.rear && front(ours).length > 0)) return null;
  const [screen, back] = [front(foes), foes.filter((e) => e.rear)];
  const mine = p.rear ? ours : front(ours);
  const i = mine.indexOf(p);
  let [target, mult] = [foes[0]!, 100];
  if (p.cavalry && screen.length && back.length && s.through > 0) {
    s.through--; // Ч31
    [target, mult] = [back.at(-1)!, ROLES.through];
  } else {
    const line = screen.length ? screen : back;
    target = line[i % line.length]!; // Ч32
    if (i >= line.length) mult = ROLES.flank;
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

/** Ч10, Ч13, Ч26, Ч27, Ч49: по кому придётся выстрел; некого — null. */
function aim(p: Piece, s: Scene): Piece | null {
  if (p.attacker && s.edge && s.cover && p.artillery) return s.rampart; // Ч26
  // Ч35: быстрые проходят поле броском — на подходе по ним не стреляют.
  const dash = (e: Piece): boolean => e.fast && !s.fort && s.ground.far && s.distance > 1 && s.distance < FIELD_ROUNDS[0]!;
  if (p.artillery) {
    const all = s.enemies.filter((e) => alive(e) && !dash(e));
    // Ч26: у края по артиллерии бьёт одна пушка; остальные — по строю, а без строя — по ней же.
    const line = s.edge && s.cover && p.place < 0 && p !== s.guns[0] ? all.filter((e) => !e.artillery) : [];
    const reach = line.length ? line : all;
    // Ч49: сперва по орудиям, которые сами ведут огонь, потом по строю; пушки форта делят цели — каждая берёт следующую.
    const loud = reach.filter((e) => e.artillery && fireOf(e, s, s.enemies) > 0);
    // В поле — и по молчащим орудиям: кто достаёт дальше, бьёт первым.
    const mute = s.fort ? [] : reach.filter((e) => e.artillery && !loud.includes(e));
    const order = [...loud, ...mute, ...reach.filter((e) => !loud.includes(e) && !mute.includes(e))];
    const turn = p.place < 0 ? s.guns.filter(alive).indexOf(p) : 0;
    return order.map((_, i) => order[(turn + i) % order.length]!).find(s.open) ?? null;
  }
  const live = s.enemies.filter((e) => s.open(e) && !dash(e));
  // Заслон в броске (Ч35) тыл не прикрывает.
  const screened = s.enemies.some((e) => alive(e) && !e.rear && !dash(e));
  // Ч10: издали из-за стены стрелки бьют только по тем, у кого есть огонь. Ч49: тыл за живым заслоном ружьём не достать.
  const far = (e: Piece): boolean => !p.attacker && s.cover && s.distance > FAR.picky && e.fire === 0;
  const seen = live.filter((e) => !far(e) && !(screened && e.rear && e.place >= 0));
  // Ч48: по пушке форта стрелки бьют, когда больше не по кому.
  return seen.find((e) => e.place >= 0) ?? seen[0] ?? null;
}

/** Ч27, Ч36–Ч39, Ч41, Ч44: во сколько раз выстрел сильнее. */
function shot(p: Piece, target: Piece, s: Scene): number {
  let mult = 100;
  if (target.arm === 'lightInfantry' && target.fire > 0) mult = times(mult, ROLES.skirmish); // Ч36
  if (target.arm === 'lightCavalry') mult = times(mult, ROLES.gallop); // Ч39
  if (p.arm === 'heavyInfantry' && (!p.attacker || p.shots > 0)) mult = times(mult, ROLES.volley); // Ч37
  if (p.arm === 'archers' && target.armor >= ROLES.plate.armor) mult = times(mult, ROLES.plate.hit); // Ч38
  if (p.arm === 'lightArtillery' && s.distance <= ROLES.canister.from) mult = times(mult, ROLES.canister.hit); // Ч41
  if (p.place < 0 && s.distance > FAR.half) mult /= 2; // Ч27
  return times(times(mult, s.ground.fire), p.attacker && p.artillery ? s.ground.guns : 100); // Ч44
}

/** Удар полка в этом раунде; не бьёт — null. Помечает, что полк стрелял или бился. */
export function strike(p: Piece, s: Scene): Blow | null {
  const fire = fireOf(p, s, s.side);
  const hand = melee(p, s);
  const byHand = hand !== null && (p.melee >= fire || !fire);
  const target = byHand ? hand.target : fire ? aim(p, s) : null;
  if (!target) return null;
  let mult = byHand ? hand.mult : shot(p, target, s);
  // Ч40: тяжёлая конница в первой сшибке бьёт огнём и клинком сразу.
  const score = byHand ? p.melee + (p.arm === 'heavyCavalry' && !p.clashed ? p.fire : 0) : fire;
  const ram = !byHand && p.attacker && p.artillery && target.place < 0; // Ч28
  if (ram) mult *= BREACH;
  if (p.attacker) mult = times(times(mult, s.ground.attack), s.landing && s.round <= LANDING.rounds ? LANDING.attack : 100); // Ч44, Ч45
  if (byHand) p.clashed = true;
  else p.shots++;
  const hit = Math.floor((strengthOf(p.losses, p.medals) * score * (10 + p.medals) * (9 - target.armor) * mult) / 100000); // Ч11
  if (byHand || !s.cover || !p.attacker || ram || target === s.rampart) return { target, hit }; // рукопашной через дыру стена не мешает
  // Ч48: до пушки форта ружьём и луком почти не достать.
  if (target.place < 0) return { target, hit: Math.floor((hit * GUNPORT[s.fort]!) / 100) };
  // Ч12, Ч38: стена не укрывает от лучников, гренадеров и гвардии.
  const bare = p.arm === 'archers' || p.kind === 'grenadiers' || p.kind === 'guards';
  return { target, hit: bare ? hit : Math.floor((hit * (100 - COVER[s.fort]!)) / 100) };
}
