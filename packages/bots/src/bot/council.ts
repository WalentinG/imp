// Военный совет (Ъ94, Ъ95, Ъ104, Ъ105): на войне с державой, до которой дошли по суше, удары и оборона спорят за одни и те же полки, и каждый полк идёт туда, где от него больше пользы.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { newWorld } from '@imp/rules/modules/politics';
import { garrison, type Posts } from './garrison.ts';
import { hunt } from './hunt.ts';
import { lootIn, stays } from './land.ts';
import { affordable, homeOf, minorsOf, neighboursOf, pol, provincesOf, tec } from './parts.ts';
import { homelands } from './stance.ts';
import { lacking } from './race.ts';
import { assault, riders } from './strikes.ts';
import { reach } from './threat.ts';

/** Ъ94: столица врага кончает войну, поэтому стоит как столько областей. */
const CAPITAL = 8;
/** Ъ95: сколько областей враг успевает атаковать за ход; угроза делится на все, до которых он достаёт. */
const BLOWS = 2;

/** Ъ139: не хватает не больше стольких областей — последний бросок. */
const LAST = 3;

/** Ъ94: чего стоит область: одна к победе, застроенная — до двух; своя прежняя и та, что у столицы — чужой или своей, — на половину больше. */
export function valueOf(game: Game, power: PowerId, rivals: readonly PowerId[], to: ProvinceId): number {
  if (rivals.some((r) => homeOf(game, r) === to)) return CAPITAL;
  // Ъ129: со столицей малой страны достаётся вся её земля Старого Света (Э5).
  const minor = minorsOf(game).find((m) => pol(game).owners[to] === m && homeOf(game, m) === to);
  if (minor !== undefined) return Math.max(1, [...game.board.provinces.keys()].filter((p) => pol(game).owners[p] === minor && !newWorld(game.state.settings).has(p)).length);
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

/** Ъ94, Ъ95: сперва гарнизон столицы, потом взятые области (Ъ104), потом раз за разом самое полезное дело на полк — удар или гарнизон, — пока есть кому. `foes` — все враги, `rivals` из них державы. */
export function council(game: Game, power: PowerId, rivals: readonly PowerId[], foes: readonly string[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean, chest: number): Council {
  const home = homeOf(game, power);
  const { owners } = pol(game);
  const posts = new Map(garrison(game, power, rivals, army, [home]));
  let free = army.filter((r) => !posts.get(home)?.includes(r));
  let purse = chest;
  const attacks: Order[] = [];
  const done = new Set<ProvinceId>([home]);
  // Ъ139: последний бросок — до победы рукой подать: бьют всем, кроме гарнизона столицы, не глядя, удержат ли взятое.
  const last = lacking(game, power) <= LAST;
  // Ъ129: с начала охоты малые страны-враги — раньше гарнизонов.
  const { attacks: seized, camps } = hunt(game, power, foes, free, shut, purse);
  for (const order of seized) {
    done.add(order.to as ProvinceId);
    attacks.push(order);
    free = free.filter((r) => !(order.regiments as string[]).includes(r.id));
    purse -= attackCost(tec(game), power, army.filter((r) => (order.regiments as string[]).includes(r.id)));
  }
  for (const [camp, force] of camps) {
    done.add(camp);
    posts.set(camp, [...(posts.get(camp) ?? []), ...force]);
    free = free.filter((r) => !force.includes(r));
  }
  const mine = provincesOf(game, power).filter((p) => p !== home);
  const chance = new Map(rivals.map((r) => [r, Math.min(1, BLOWS / (provincesOf(game, power).filter((p) => reach(game, r, p).length).length || 1))]));
  const risk = (p: ProvinceId): number => Math.max(0, ...rivals.filter((r) => reach(game, r, p).length).map((r) => chance.get(r)!));
  const hot = mine.map((p) => ({ p, worth: valueOf(game, power, rivals, p) * risk(p) })).filter(({ worth }) => worth > 0);
  // Ъ104: взятое держат раньше, чем бьют дальше: гарнизон во взятую область, до которой враг достаёт, — до ударов; ценная раньше.
  const own = homelands(game, power);
  for (const { p } of (last ? [] : hot).filter(({ p }) => !own.includes(p) && !done.has(p)).sort((a, b) => b.worth - a.worth || a.p - b.p)) {
    const force = garrison(game, power, rivals, free, [p]).get(p);
    done.add(p);
    if (!force) continue;
    posts.set(p, force);
    free = free.filter((r) => !force.includes(r));
  }
  const goals = [...game.board.provinces.keys()].filter((to) => (owners[to] === undefined || foes.includes(owners[to])) && !shut(to)).map((to) => ({ to, worth: valueOf(game, power, rivals, to) }));
  // Ъ105: область, которую соседи врага тут же отобьют, не берут — кроме столицы врага (с ней он падает) и той, что даёт победу.
  const holds = (worth: number) => (_: Game, force: readonly Regiment[], to: ProvinceId): boolean => worth >= CAPITAL || last || stays(game, force, to, rivals, army);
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
      const stay = holds(worth);
      const force = ask(`a${to}:${attacks.length}`, ready, () => assault(game, ready, to, stay)?.force ?? []);
      if (force.length) deeds.push({ to, attack: true, force, gain: worth / force.length });
    }
    // Гарнизоны — из тех, кому бить нечего.
    if (!last || !deeds.length) for (const { p, worth } of hot) {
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
