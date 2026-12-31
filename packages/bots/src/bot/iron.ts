// Железная яма (Ъ181): без своего железа нет чугуна, а без чугуна не построить ни дороги к железу, ни рудника — сама держава из этого не выйдет.
import type { Game, PowerId } from '@imp/rules';
import type { Good } from '@imp/rules/content';
import { levelOf } from '@imp/rules/modules/civilians';
import type { Lots } from '@imp/rules/modules/trade';
import type { Ship } from '@imp/rules/modules/navy';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { civ, isMerchant, linksOf, pol, shelf, shipsOf } from './parts.ts';
import { goodAt } from './prospect.ts';

/** Приход своего сырья за ход по суше. */
export const income = (game: Game, power: PowerId, good: Good): number =>
  [...linksOf(game, power)].reduce((sum, [cell, { land }]) => (goodAt(game, power, cell) === good ? sum + Math.min(levelOf(civ(game), cell), land) : sum), 0);

/** Чугуна на выход: два участка дороги и подъём клетки. */
export const WAYOUT = 3;

const ironless = (game: Game, power: PowerId): boolean => income(game, power, 'iron') === 0;

/** Своего железа нет, и чугуна на выход не хватает. */
export const stranded = (game: Game, power: PowerId): boolean => ironless(game, power) && shelf(game, power).castIron < WAYOUT;

/** Найдено ли железо там, куда от столицы можно довести дорогу по своей земле. */
function within(game: Game, power: PowerId): boolean {
  const { cells } = game.board;
  const own = new Set(cellsOf(game.board, pol(game), power).filter((c) => !cells[c]!.terrain!.water));
  const seen = new Set([capitalOf(pol(game), power)]);
  for (const c of seen) for (const n of cells[c]!.neighbors) if (own.has(n)) seen.add(n);
  return [...seen].some((c) => goodAt(game, power, c) === 'iron');
}

/** Чугун, который без своего железа не отдают ни на что, кроме дороги к нему и рудника; вести дорогу не к чему — один, про запас. */
export const sealed = (game: Game, power: PowerId): number => (!ironless(game, power) ? 0 : within(game, power) ? WAYOUT : 1);

/** Что в яме покупают раньше всего остального: железо и чугун, сколько не хватает; вне ямы — ничего. */
export function lifeline(game: Game, power: PowerId): Lots {
  if (!stranded(game, power)) return {};
  const { iron, castIron } = shelf(game, power);
  const cast = WAYOUT - castIron;
  return { ...(iron < 2 * cast && { iron: 2 * cast - iron }), castIron: cast };
}

/** Меньше такого прихода своего железа — и железо ещё возит купец. */
const THIN = 2;

/** Купец, который не уходит ни в десант, ни на разведку, пока своего железа мало и чугуна нет: его трюмы везут железо. */
export const supplier = (game: Game, power: PowerId): Ship | undefined => {
  if (income(game, power, 'iron') >= THIN || shelf(game, power).castIron >= WAYOUT) return undefined;
  const merchants = shipsOf(game, power).filter(isMerchant);
  return merchants.find((s) => s.at === undefined) ?? merchants[0];
};
