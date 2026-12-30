// Военный совет (Ъ94–Ъ96): на войне с державой, до которой дошли по суше, удары и оборона спорят за одни и те же полки, и каждый полк идёт туда, где от него больше пользы.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { newWorld } from '@imp/rules/modules/politics';
import { postedIn } from './force.ts';
import { garrison, take, type Posts } from './garrison.ts';
import { lootIn, stays } from './land.ts';
import { affordable, homeOf, neighboursOf, pol, provincesOf, tec } from './parts.ts';
import { homelands } from './stance.ts';
import { riders, squad } from './strikes.ts';
import { reach } from './threat.ts';

/** Ъ94: столица врага кончает войну, поэтому стоит как столько областей. */
const CAPITAL = 8;
/** Ъ94: область, которую на следующий ход отобьют соседи, стоит такую долю. */
const FLEETING = 1 / 5;
/** Ъ95: сколько областей враг успевает атаковать за ход; угроза делится на все, до которых он достаёт. */
const BLOWS = 2;

/** Ъ94: чего стоит область: одна к победе, застроенная — до двух; своя прежняя и та, что у столицы — чужой или своей, — на половину больше. */
export function valueOf(game: Game, power: PowerId, rivals: readonly PowerId[], to: ProvinceId): number {
  if (rivals.some((r) => homeOf(game, r) === to)) return CAPITAL;
  const near = neighboursOf(game.board, to);
  const doors = [homeOf(game, power), ...rivals.map((r) => homeOf(game, r))].some((home) => near.includes(home));
  return (newWorld(game.state.settings).has(to) ? 1 / 2 : 1) + lootIn(game, to) / 10 + Number(homelands(game, power).includes(to)) / 2 + Number(doors) / 2;
}

/** Есть ли у державы сухопутная граница с врагом. */
export const fronted = (game: Game, power: PowerId, rivals: readonly PowerId[]): boolean =>
  provincesOf(game, power).some((p) => neighboursOf(game.board, p).some((q) => rivals.includes(pol(game).owners[q] ?? '')));

export interface Council {
  readonly posts: Posts;
  readonly attacks: readonly Order[];
  /** Полки, которым дела не нашлось. */
  readonly spare: readonly Regiment[];
}

/** Ъ94, Ъ95: сперва гарнизон столицы, потом раз за разом самое полезное дело на полк — удар или гарнизон, — пока есть кому. `foes` — все враги, `rivals` из них державы. */
export function council(game: Game, power: PowerId, rivals: readonly PowerId[], foes: readonly string[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean, chest: number): Council {
  const home = homeOf(game, power);
  const { owners } = pol(game);
  const posts = new Map(garrison(game, power, rivals, army, [home]));
  let free = army.filter((r) => !posts.get(home)?.includes(r));
  let purse = chest;
  const attacks: Order[] = [];
  const done = new Set<ProvinceId>([home]);
  const mine = provincesOf(game, power).filter((p) => p !== home);
  const chance = new Map(rivals.map((r) => [r, Math.min(1, BLOWS / (provincesOf(game, power).filter((p) => reach(game, r, p).length).length || 1))]));
  const risk = (p: ProvinceId): number => Math.max(0, ...rivals.filter((r) => reach(game, r, p).length).map((r) => chance.get(r)!));
  const hot = mine.map((p) => ({ p, worth: valueOf(game, power, rivals, p) * risk(p) })).filter(({ worth }) => worth > 0);
  const goals = [...game.board.provinces.keys()].filter((to) => (owners[to] === undefined || foes.includes(owners[to])) && !shut(to)).map((to) => ({ to, worth: valueOf(game, power, rivals, to) }));
  // Пока годные для дела полки те же, ответ тот же.
  const known = new Map<string, readonly Regiment[]>();
  const ask = (key: string, ready: readonly Regiment[], find: () => readonly Regiment[]): readonly Regiment[] => {
    const full = `${key}:${ready.map((r) => r.id).join()}`;
    if (!known.has(full)) known.set(full, find());
    return known.get(full)!;
  };
  for (;;) {
    const deeds: { to: ProvinceId; attack: boolean; force: readonly Regiment[]; gain: number }[] = [];
    for (const { to, worth } of goals) {
      if (done.has(to)) continue;
      const ready = affordable(game, power, riders(game, to, free.filter((r) => neighboursOf(game.board, r.province).includes(to))), purse);
      if (!ready.length) continue;
      const force = ask(`a${to}`, ready, () => squad(game, ready, to, () => true));
      if (force.length) deeds.push({ to, attack: true, force, gain: (worth * (worth >= CAPITAL || stays(game, force, to, rivals) ? 1 : FLEETING)) / force.length });
    }
    for (const { p, worth } of hot) {
      if (done.has(p)) continue;
      const force = ask(`d${p}`, free, () => garrison(game, power, rivals, free, [p]).get(p) ?? []);
      if (force.length) deeds.push({ to: p, attack: false, force, gain: worth / force.length });
    }
    const best = deeds.sort((a, b) => b.gain - a.gain || a.to - b.to)[0];
    if (!best) break;
    done.add(best.to);
    free = free.filter((r) => !best.force.includes(r));
    if (best.attack) {
      purse -= attackCost(tec(game), power, best.force);
      attacks.push({ power, order: 'attack', regiments: best.force.map((r) => r.id), to: best.to });
    } else posts.set(best.to, best.force);
  }
  return { posts, attacks, spare: free };
}

/** Ъ96: кому дела не нашлось — в кулак: в свою область у фронта, откуда ближе самая ценная из слабее всего прикрытых целей. */
export function rally(game: Game, power: PowerId, rivals: readonly PowerId[], spare: readonly Regiment[], shut: (to: ProvinceId) => boolean): Order[] {
  if (!spare.length) return [];
  const { owners } = pol(game);
  const best = provincesOf(game, power)
    .flatMap((from) => neighboursOf(game.board, from).filter((to) => rivals.includes(owners[to] ?? '') && !shut(to)).map((to) => ({ from, to, gain: valueOf(game, power, rivals, to) / (1 + postedIn(game, to).length) })))
    .sort((a, b) => b.gain - a.gain || a.from - b.from)[0];
  return best ? take(power, new Map([[best.from, spare]])) : [];
}
