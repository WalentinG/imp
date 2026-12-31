// Охота на малые страны (Ъ124, Ъ125, Ъ127, Ъ129): самые дешёвые области к победе берут подряд, не оглядываясь на срок характера, на войну с державой и на дружбу.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { JOIN_RELATION } from '@imp/rules/content';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { atWar, hasPact, missionOf, relationOf } from '@imp/rules/modules/diplomacy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import { campaign, rested } from './campaign.ts';
import { friendsOf } from './embassy.ts';
import { armyOf } from './force.ts';
import { garrison } from './garrison.ts';
import { affordable, dip, homeOf, minorsOf, neighboursOf, shelf, tec } from './parts.ts';
import { pinnedBy, risingOf } from './leader.ts';
import { appeal } from './path.ts';
import { hunting } from './race.ts';
import { landing } from './sea.ts';
import { isSoft, softFor } from './soft.ts';
import { assault, riders } from './strikes.ts';
import { strangers } from './threat.ts';

/** Ъ125: с такой доли отношений, нужных для присоединения (Ы9), страну проще дождаться, чем брать. */
const NEARLY = 3 / 5;
/** Ъ138: во столько раз милее страна, где есть представительство растущего. */
const COURTED = 2;
/** Ъ101: денег — на столько походов. */
const FOLLOW = 2;

/** Ъ125: страна, которая вот-вот войдёт в империю сама: посольство, отношения близки к нужным, и никто из держав не впереди. */
export function joining(game: Game, power: PowerId, minor: string): boolean {
  const state = dip(game);
  const mine = relationOf(state, power, minor);
  return missionOf(state, power, minor) === 'embassy' && mine >= NEARLY * JOIN_RELATION && game.state.settings.powers.every((p) => p === power || relationOf(state, p, minor) < mine);
}

/** Страны, которых бот не трогает: друзья (представительство или пакт), а с начала охоты — только те, кто вот-вот присоединится. */
export const sparedMinors = (game: Game, power: PowerId): string[] => (hunting(game) ? friendsOf(game, power).filter((m) => joining(game, power, m)) : friendsOf(game, power));

/** Ъ124: следующая малая страна — та, что даёт больше областей на полк и форт (Ъ58), если на неё есть поход (Ъ101) у полков, не занятых столицей и походами на прежних малых врагов; с пактом — последней (Ы11). Нет такой — undefined. */
export function quarry(game: Game, power: PowerId, army: readonly Regiment[], enemies: readonly string[], shut: (to: ProvinceId) => boolean): string | undefined {
  const soft = softFor(game, power);
  if (!hunting(game) && !soft.length) return undefined;
  const home = homeOf(game, power);
  const guard = garrison(game, power, strangers(game, power), army, [home]).get(home) ?? [];
  let free = army.filter((r) => !guard.includes(r));
  const minors = hunting(game) ? minorsOf(game) : [];
  for (const foe of enemies.filter((e) => minors.includes(e) || soft.includes(e))) {
    const busy = campaign(game, power, [foe], free, shut)?.force ?? [];
    free = free.filter((r) => !busy.includes(r));
  }
  // Ъ171: беззащитная держава — раньше малых стран: денег хватит и на один поход, а до неё не дойти — высадка.
  const money = shelf(game, power).money;
  const lands = (p: PowerId): boolean => { const plan = landing(game, power, [p], free, undefined, shut); return !!plan && plan.sure && attackCost(tec(game), power, plan.force.slice(0, plan.enough)) <= money; };
  const bare = soft.find((p) => !atWar(dip(game), power, p) && (campaign(game, power, [p], free, shut, money, pinnedBy(game, power, p)) || lands(p)));
  if (bare !== undefined) return bare;
  const tribes = tribesOnMap(game.state.settings);
  const spared = sparedMinors(game, power);
  const purse = shelf(game, power).money / FOLLOW;
  // Ъ138: страна, которую обхаживает растущий, вдвое милее: возьмёшь её — ему она не достанется.
  const rising = risingOf(game);
  const gain = (m: string): number => appeal(game, power, m) * (rising !== null && rising !== power && missionOf(dip(game), rising, m) ? COURTED : 1);
  const pact = (m: string): number => Number(hasPact(dip(game), power, m));
  return minors
    .filter((m) => !tribes.includes(m) && !spared.includes(m) && !atWar(dip(game), power, m))
    .sort((a, b) => pact(a) - pact(b) || gain(b) - gain(a) || homeOf(game, a) - homeOf(game, b))
    .find((m) => campaign(game, power, [m], free, shut, purse));
}

/** Ъ127: войну с малой страной не кончают, пока отдохнувшее войско её берёт: ждать она не мешает, а мир и новая война каждый второй ход не дают ударить. */
export const chasing = (game: Game, power: PowerId, enemy: string): boolean =>
  ((hunting(game) && minorsOf(game).includes(enemy)) || isSoft(game, enemy)) &&
  (!!campaign(game, power, [enemy], rested(game, armyOf(game, power)), () => false) || (isSoft(game, enemy) && !!landing(game, power, [enemy], rested(game, armyOf(game, power)))));

export interface Hunt {
  readonly attacks: readonly Order[];
  /** Своя область у цели → кто в неё идёт: ударит следующим ходом. */
  readonly camps: ReadonlyMap<ProvinceId, readonly Regiment[]>;
}

/** Ъ129: полки на малую страну-врага отряжают раньше гарнизонов — кроме столичного: чужой удар вернёт одну область, а столица страны даёт их сразу несколько. Из `army` — наименьший отряд, который берёт цель: стоит рядом — бьёт, нет — идёт к ней. */
export function hunt(game: Game, power: PowerId, foes: readonly string[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean, chest: number): Hunt {
  const attacks: Order[] = [];
  const camps = new Map<ProvinceId, readonly Regiment[]>();
  const soft = softFor(game, power).filter((p) => foes.includes(p));
  if (!hunting(game) && !soft.length) return { attacks, camps };
  let [free, purse] = [army, chest];
  const prey = [...soft, ...(hunting(game) ? minorsOf(game) : []).filter((m) => foes.includes(m))].sort((a, b) => Number(soft.includes(b)) - Number(soft.includes(a)) || appeal(game, power, b) - appeal(game, power, a) || homeOf(game, a) - homeOf(game, b));
  for (const minor of prey) {
    const plan = campaign(game, power, [minor], free, shut);
    if (!plan) continue;
    const { to, from } = plan;
    const near = riders(game, to, free.filter((r) => neighboursOf(game.board, r.province).includes(to)));
    const now = assault(game, affordable(game, power, near, purse), to)?.force;
    const force = now ?? assault(game, riders(game, to, [...free.filter((r) => near.includes(r)), ...free.filter((r) => !near.includes(r))]), to)?.force;
    if (!force) continue;
    free = free.filter((r) => !force.includes(r));
    if (now) {
      attacks.push({ power, order: 'attack', regiments: now.map((r) => r.id), to });
      purse -= attackCost(tec(game), power, now);
    } else camps.set(from, [...(camps.get(from) ?? []), ...force]);
  }
  return { attacks, camps };
}
