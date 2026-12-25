// Порядок ходов: сперва по виду, а внутри вида — как игрок ходил в прошлый ход. DOM здесь нет.
import type { Order } from '@imp/rules';
import type { Party } from './party.ts';

/** Кто за кем ходит: разведка, стройка, войска, флот. `army` — полки, `fleet` — корабли. */
const TURNS: readonly string[] = ['explorer', 'builder', 'engineer', 'railBuilder', 'merchant', 'army', 'fleet'];

const namesOf = ({ unit, regiments, ships }: Order): string[] => [unit, ...(Array.isArray(regiments) ? regiments : []), ...(Array.isArray(ships) ? ships : [])].filter((name) => typeof name === 'string');

/** Порядок на следующий ход: сперва те, кто ходил сейчас; занятые и стоявшие — за ними, как прежде. */
export function nextRhythm({ rhythm }: Pick<Party, 'rhythm'>, orders: readonly Order[]): string[] {
  return [...new Set([...orders.flatMap(namesOf), ...rhythm])];
}

/** Отряды и остановки по видам, внутри вида — в порядке игрока; незнакомые — в конце своего вида, как шли. */
export function inRhythm<T extends { readonly kind: string; readonly names: readonly string[] }>(items: readonly T[], rhythm: readonly string[]): T[] {
  const place = new Map(rhythm.map((name, i) => [name, i]));
  const rank = ({ names }: T): number => Math.min(rhythm.length, ...names.map((name) => place.get(name) ?? rhythm.length));
  return [...items].sort((a, b) => TURNS.indexOf(a.kind) - TURNS.indexOf(b.kind) || rank(a) - rank(b));
}
