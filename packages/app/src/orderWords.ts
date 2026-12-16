// Приказ и причина отказа по-русски: для итога хода. DOM нет.
import type { Game, Order } from '@imp/rules';
import { civilians } from './cellInfo.ts';
import { describe } from './unitOrders.ts';
import { powerName, word, WORDS, type WordGroup } from './words.ts';

const str = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
const named = (group: WordGroup, value: unknown): string => word(group, str(value));
const counted = (order: Order, group: WordGroup): string => `${named(group, order.kind)}${Number(order.count) > 1 ? ` × ${str(order.count)}` : ''}`;

const TEXT: Readonly<Record<string, (order: Order) => string>> = {
  produce: () => 'план производства',
  trade: () => 'план торговли',
  research: () => 'план науки',
  aid: () => 'помощь малым странам',
  recruit: (o) => `принять рабочих: ${str(o.count)}`,
  train: (o) => `обучить: ${named('worker', o.level)}${Number(o.count) > 1 ? ` × ${str(o.count)}` : ''}`,
  hire: (o) => `нанять отряд: ${named('unit', o.kind)}`,
  enlist: (o) => `нанять полк: ${counted(o, 'regiment')}`,
  build: (o) => `заложить корабль: ${counted(o, 'ship')}`,
  consulate: (o) => `консульство: ${powerName(str(o.minor))}`,
  embassy: (o) => `посольство: ${powerName(str(o.minor))}`,
  join: (o) => `присоединить: ${powerName(str(o.minor ?? o.to))}`,
  war: (o) => `объявить войну: ${powerName(str(o.to))}`,
  peace: (o) => `мир: ${powerName(str(o.to))}`,
  march: (o) => `поход в область ${str(o.to)}`,
  attack: (o) => `атака на область ${str(o.to)}`,
  sail: (o) => (Array.isArray(o.to) ? `плыть в море (${o.to.join(', ')})` : 'плыть домой'),
  mission: (o) => `задание «${named('task', o.kind)}»${typeof o.to === 'number' ? ` у области ${o.to}` : ''}`,
};

/** Приказ словами. `seen` — партия глазами игрока: по ней отряд получает имя. */
export function orderText(seen: Game, order: Order): string {
  if (typeof order.unit === 'string') {
    const unit = civilians(seen).units.find((u) => u.id === order.unit);
    return `${unit ? word('unit', unit.kind) : 'отряд'}, ${describe(order)}`;
  }
  return TEXT[order.order]?.(order) ?? order.order;
}

const CODES = new RegExp(`(?<![A-Za-z])(${Object.keys(WORDS.country).join('|')})(?![A-Za-z])`, 'g');

/** Причина отказа без кодов стран: «войны с spain нет» → «войны с Испания нет». */
export const plain = (reason: string): string => reason.replace(CODES, (code) => powerName(code));

/** «доски 2, чугун 1». */
export const bundleText = (goods: Readonly<Record<string, number | undefined>>): string =>
  Object.entries(goods).filter(([, n]) => n).map(([good, n]) => `${word('good', good)} ${n}`).join(', ');
