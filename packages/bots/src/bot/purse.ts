// Ъ51: казна по статьям. Запас держится на стройки, наём и войну; наука, представительства и рынок ради выгоды берут каждая свою долю того, что сверх запаса.
import type { Game, PowerId } from '@imp/rules';
import { shelf } from './parts.ts';

/** Запас: ниже него казну тратят только на свои нужды — материалы на стройку, полк, корабль и форт. */
export const RESERVE = 1000;
/** Ниже этого бот не покупает и своё: казна не уходит в ноль. */
export const FLOOR = 300;

/** Доля денег сверх запаса, которую статья может взять за ход. Вместе не больше единицы: запас не трогает никто из них. */
export const SHARES = { science: 0.5, diplomacy: 0.25, market: 0.25 } as const;
export type Item = keyof typeof SHARES;

/** Деньги сверх запаса. */
export const free = (game: Game, power: PowerId): number => Math.max(0, shelf(game, power).money - RESERVE);

/** Сколько статья может потратить в этот ход. */
export const budget = (game: Game, power: PowerId, item: Item): number => Math.floor(free(game, power) * SHARES[item]);
