// Черновик приказов игрока на ход: у отряда один приказ (Г22), новый заменяет прежний. DOM здесь нет.
import { seenBy, validate, type Game, type Order, type PowerId, type Verdict } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import type { Party } from './party.ts';

export type Draft = readonly Order[];

const views = new WeakMap<Game, Map<PowerId, Game>>();

/** Партия глазами игрока: её читают экраны и по ней проверяются приказы. Черновик её не меняет, поэтому на ход она считается один раз. */
export function seenOf({ game, me }: Pick<Party, 'game' | 'me'>): Game {
  let known = views.get(game);
  if (!known) views.set(game, (known = new Map()));
  let seen = known.get(me);
  if (!seen) known.set(me, (seen = seenBy(game, me)));
  return seen;
}

/** Можно ли отдать приказ и почему нет; `seen` — из `seenOf`. */
export const check = (seen: Game, order: Order): Verdict => validate(seen, order);

/** Приказ отряда; «проснуться» — не приказ: проснувшийся ждёт настоящего (Г6). */
export const orderOf = (draft: Draft, unit: string): Order | undefined => draft.find((o) => o.unit === unit && o.order !== 'wake');

/** Спящего разбудили касанием: в этот ход он снова ждёт приказа. */
export const woken = (draft: Draft, unit: string): boolean => draft.some((o) => o.unit === unit && o.order === 'wake');

/** Г6: касание спящего будит его; у кого есть приказ или кто не спит — черновик прежний (`null`). */
export const rouse = (draft: Draft, unit: Unit): Draft | null =>
  unit.asleep && !draft.some((o) => o.unit === unit.id) ? [...draft, { power: unit.power, order: 'wake', unit: unit.id }] : null;

/** Убрать приказ отряда. */
export const drop = (draft: Draft, unit: string): Draft => draft.filter((o) => o.unit !== unit);

/** Положить приказ отряду; прежний приказ этого отряда уходит. */
export const put = (draft: Draft, order: Order): Draft => [...drop(draft, String(order.unit)), order];
