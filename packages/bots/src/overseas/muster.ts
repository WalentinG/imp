// Кого нанять тому, кто воюет: пушки и мушкеты, если есть из чего, иначе лучники с пикинёрами.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, type RegimentKind } from '@imp/rules/content';
import { regimentOpen } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { affords, regimentsOf, tec, workersOf } from '../first/parts.ts';
import { accepted } from './common.ts';

/** Чем берут форт: от новых видов к старым; устаревший правила не дадут. */
const GUNS: readonly RegimentKind[] = ['siegeArtillery', 'heavyArtillery', 'royalArtillery', 'fieldArtillery', 'lightArtillery', 'horseArtillery', 'guards', 'grenadiers', 'musketeers'];

/** Линейная пехота от новой к старой: нанять можно только новейшую открытую. */
const FOOT: readonly RegimentKind[] = ['rifleInfantry', 'regulars', 'halberdiers', 'pikemen'];
export const footKind = (game: Game, power: PowerId): RegimentKind => FOOT.find((kind) => regimentOpen(tec(game), power, kind))!;

/** Пехота или лучники: чего меньше нужного, а не из чего сделать пехоту — лучники. */
export const footOrBow = (game: Game, power: PowerId, foot: boolean): RegimentKind => (foot && affords(game, power, REGIMENTS[footKind(game, power)].cost) ? footKind(game, power) : 'bowmen');

/** Один пикинёр на трёх стрелков; пушка, если есть из чего. */
export function wanted(game: Game, power: PowerId): RegimentKind | null {
  const own = regimentsOf(game, power);
  if (own.length >= workersOf(game, power) + 2) return null;
  const gun = GUNS.find((kind) => accepted(game, { power, order: 'enlist', kind, count: 1 }));
  if (gun) return gun;
  const foot = own.filter((r) => REGIMENTS[r.kind].arm === 'lineInfantry').length;
  return footOrBow(game, power, own.length >= 3 * (foot + 1));
}

/** Металл на пушки и новую пехоту: бронза — сразу, как открыта первая пушка, сталь — с первым видом, которому она нужна. */
export function metal(game: Game, power: PowerId): Lots {
  const open = [...GUNS, ...FOOT].filter((kind) => regimentOpen(tec(game), power, kind));
  const needs = (good: 'bronze' | 'steel'): boolean => open.some((kind) => good in REGIMENTS[kind].cost);
  return { ...(needs('steel') ? { steel: 4 } : {}), ...(needs('bronze') ? { bronze: 3 } : {}) };
}
