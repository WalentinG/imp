// Порядок ходов игрока: кому он давал приказы в прошлый ход раньше, того раньше и предложит новый. DOM здесь нет.
import type { Order } from '@imp/rules';
import type { Party } from './party.ts';

const namesOf = ({ unit, regiments, ships }: Order): string[] => [unit, ...(Array.isArray(regiments) ? regiments : []), ...(Array.isArray(ships) ? ships : [])].filter((name) => typeof name === 'string');

/** Порядок на следующий ход: сперва те, кто ходил сейчас; занятые и стоявшие — за ними, как прежде. */
export function nextRhythm({ rhythm }: Pick<Party, 'rhythm'>, orders: readonly Order[]): string[] {
  return [...new Set([...orders.flatMap(namesOf), ...rhythm])];
}

/** Отряды и остановки в порядке игрока; незнакомые — в конце, как шли. */
export function inRhythm<T extends { readonly names: readonly string[] }>(items: readonly T[], rhythm: readonly string[]): T[] {
  const place = new Map(rhythm.map((name, i) => [name, i]));
  const rank = ({ names }: T): number => Math.min(rhythm.length, ...names.map((name) => place.get(name) ?? rhythm.length));
  return [...items].sort((a, b) => rank(a) - rank(b));
}
