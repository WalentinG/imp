// Гарнизоны (Ъ12, Ъ13): сколько полков и где оставить, чтобы область не взяли в этот ход.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { SHIPS, isRich } from '@imp/rules/content';
import { knownDeposits } from '@imp/rules/modules/civilians';
import { armyOf, risks, wins } from './force.ts';
import { berthsAt } from '@imp/rules/modules/navy';
import { civ, homeOf, nav, overland, provincesOf, shipsOf } from './parts.ts';
import { goodAt } from './prospect.ts';
import { reach, strangers } from './threat.ts';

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

/** Кому из `army` стоять в гарнизонах областей `only`, по очереди, чтобы ни один из `foes` их не взял; область, которую не удержать и всеми, кроме столицы, не держат. Ъ74: где враг держит высадку — с запасом на случай, а не хватает на запас — всеми, если средний бой за них. */
export function garrison(game: Game, power: PowerId, foes: readonly PowerId[], army: readonly Regiment[], only: readonly ProvinceId[]): Posts {
  const home = homeOf(game, power);
  const posts = new Map<ProvinceId, readonly Regiment[]>();
  let free = army;
  for (const p of only) {
    const threats = foes.map((f) => reach(game, f, p)).filter((t) => t.length);
    if (!threats.length) continue;
    // Кто уже здесь, тот и остаётся.
    const ready = [...free.filter((r) => r.province === p), ...free.filter((r) => r.province !== p)];
    const falls = foes.some((f) => berthsAt(nav(game), f, p)) ? risks : wins;
    let n = 0;
    while (n < ready.length && threats.some((t) => falls(game, t, ready.slice(0, n), p))) n++;
    if (p !== home && threats.some((t) => wins(game, t, ready.slice(0, n), p))) continue;
    if (!n) continue;
    posts.set(p, ready.slice(0, n));
    free = ready.slice(n);
  }
  return posts;
}

/** Ъ60: кто остаётся в столице, пока войско за морем: столько, чтобы не взял её десант ни одной чужой державы, сколько его ни влезло бы на её корабли. Не удержать и всеми — никто: сидя дома, войны не выиграть. */
export function homeGuard(game: Game, power: PowerId, army: readonly Regiment[]): readonly Regiment[] {
  const home = homeOf(game, power);
  const raids = strangers(game, power).map((foe) => armyOf(game, foe).slice(0, shipsOf(game, foe).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0))).filter((raid) => raid.length);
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
