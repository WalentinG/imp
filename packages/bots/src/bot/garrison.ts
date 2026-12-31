// Гарнизоны (Ъ12, Ъ13): сколько полков и где оставить, чтобы область не взяли в этот ход.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { SHIPS, isRich } from '@imp/rules/content';
import { knownDeposits } from '@imp/rules/modules/civilians';
import { armyOf, fight, risks, wins } from './force.ts';
import { worthOf } from './tactics.ts';
import { atWar } from '@imp/rules/modules/diplomacy';
import { berthsAt } from '@imp/rules/modules/navy';
import { battleLimit } from '@imp/rules/modules/technology';
import { civ, dip, homeOf, nav, overland, pol, provincesOf, shipsOf, tec } from './parts.ts';
import { goodAt } from './prospect.ts';
import { closing, reach, strangers } from './threat.ts';

export type Posts = ReadonlyMap<ProvinceId, readonly Regiment[]>;

/** Ъ13: столица, потом области по числу городов, клеток с рудой и с пряностями. Те, откуда до столицы идут по суше, — раньше заморских: взяв такую, враг бьёт по столице. */
export function byWorth(game: Game, power: PowerId): ProvinceId[] {
  const home = homeOf(game, power);
  const ore = Object.keys(knownDeposits(civ(game), power)).map((cell) => game.board.cells[Number(cell)]!.province);
  const spices = (p: ProvinceId): number => game.board.provinces.get(p)!.cells.filter((c) => !game.board.cells[c]!.terrain!.needsSurvey && isRich(goodAt(game, power, c) ?? 'fish')).length;
  const worths = new Map(provincesOf(game, power).map((p) => [p, p === home ? Infinity : Number(game.board.provinces.get(p)!.town !== null) + ore.filter((o) => o === p).length + spices(p)]));
  const worth = (p: ProvinceId): number => worths.get(p)!;
  const near = overland(game, power);
  return provincesOf(game, power).sort((a, b) => Number(near.has(b)) - Number(near.has(a)) || (worth(b) > worth(a) ? 1 : worth(b) < worth(a) ? -1 : a - b));
}

/** Ъ84: кто встаёт в гарнизон — по одному, каждый раз тот вид, с которым бой для врага хуже всего: тяжёлая артиллерия в обороне стреляет каждый раунд, а одни орудия конница вырубит. При равном — кто уже здесь. */
function stand(game: Game, threats: readonly (readonly Regiment[])[], free: readonly Regiment[], p: ProvinceId, falls: typeof wins): Regiment[] {
  const rest = [...free.filter((r) => r.province === p), ...free.filter((r) => r.province !== p)];
  const chosen: Regiment[] = [];
  const holds = (r: Regiment): number => threats.reduce((sum, t) => sum - worthOf(fight(game, t, [...chosen, r], p), t.length), 0);
  const limit = battleLimit(tec(game), pol(game).owners[p] ?? null); // Ъ85: сверх предела обороне не помогают
  while (rest.length && chosen.length < limit && threats.some((t) => falls(game, t, chosen, p))) {
    const kinds = rest.filter((r, i) => rest.findIndex((x) => x.kind === r.kind) === i);
    const scores = kinds.map(holds);
    const best = kinds[scores.indexOf(Math.max(...scores))]!;
    chosen.push(best);
    rest.splice(rest.indexOf(best), 1);
  }
  return chosen;
}

/** Кому из `army` стоять в гарнизонах областей `only`, по очереди, чтобы ни один из `foes` их не взял; область, которую не удержать и всеми, кроме столицы, не держат. Ъ74: где враг держит высадку — с запасом на случай, а не хватает на запас — всеми, если средний бой за них. */
export function garrison(game: Game, power: PowerId, foes: readonly PowerId[], army: readonly Regiment[], only: readonly ProvinceId[]): Posts {
  const home = homeOf(game, power);
  const posts = new Map<ProvinceId, readonly Regiment[]>();
  let free = army;
  for (const p of only) {
    const threats = foes.map((f) => reach(game, f, p)).filter((t) => t.length);
    if (!threats.length) continue;
    const falls = foes.some((f) => berthsAt(nav(game), f, p)) ? risks : wins;
    const ready = stand(game, threats, free, p, falls);
    const n = ready.length;
    if (p !== home && threats.some((t) => wins(game, t, ready.slice(0, n), p))) continue;
    if (!n) continue;
    posts.set(p, ready);
    free = free.filter((r) => !ready.includes(r));
  }
  return posts;
}

/** Ъ60: кто остаётся в столице, пока войско за морем: столько, чтобы не взял её десант ни одной чужой державы, сколько его ни влезло бы на её корабли. Не удержать и всеми — никто: сидя дома, войны не выиграть. */
export function homeGuard(game: Game, power: PowerId, army: readonly Regiment[]): readonly Regiment[] {
  const home = homeOf(game, power);
  const raids = strangers(game, power).filter((foe) => atWar(dip(game), power, foe) || closing(game, foe, home)).map((foe) => armyOf(game, foe).slice(0, shipsOf(game, foe).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0))).filter((raid) => raid.length);
  const ready = [...army].sort((a, b) => Number(b.province === home) - Number(a.province === home));
  let n = 0;
  while (n < ready.length && raids.some((raid) => wins(game, raid, ready.slice(0, n), home))) n++;
  return raids.some((raid) => wins(game, raid, ready.slice(0, n), home)) ? [] : ready.slice(0, n);
}

/** Переходы по местам. */
export const take = (power: PowerId, posts: Posts): Order[] =>
  [...posts].flatMap(([to, regiments]) => {
    const going = regiments.filter((r) => r.province !== to).map((r) => r.id);
    return going.length ? [{ power, order: 'march', regiments: going, to }] : [];
  });
