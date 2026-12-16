// Оборона колонизатора: сколько полков нужно в столице, чтобы её не взяла ни одна держава, и откуда их взять.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type RegimentKind } from '@imp/rules/content';
import { armyOf, postedIn, wins } from '../first/force.ts';
import { homeOf, powersOf, regimentsOf } from '../first/parts.ts';
import { footOrBow } from './muster.ts';

/** Больше полков столицу не стерегут: их не прокормить. */
const MOST = 10;

const inDanger = (game: Game, power: PowerId, posts = postedIn(game, homeOf(game, power))): boolean => powersOf(game).some((p) => p !== power && wins(game, armyOf(game, p), posts, homeOf(game, power)));

/** Какой полк нанять: пока столицу может взять хоть одна чужая армия целиком. На двух лучников один пикинёр. */
export function guard(game: Game, power: PowerId): RegimentKind | null {
  const own = regimentsOf(game, power);
  if (own.length >= MOST || !inDanger(game, power)) return null;
  const bows = own.filter((r) => r.kind === 'bowmen').length;
  return footOrBow(game, power, bows >= 2 * own.filter((r) => REGIMENTS[r.kind].arm === 'lineInfantry').length);
}

/** Гарнизоны присоединённых стран идут в столицу, пока ей грозят. */
export function recall(game: Game, power: PowerId): Order[] {
  const home = homeOf(game, power);
  const away = regimentsOf(game, power).filter((r) => r.province !== home).map((r) => r.id);
  return away.length && inDanger(game, power) ? [{ power, order: 'march', regiments: away, to: home }] : [];
}
