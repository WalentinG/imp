// Приказ и причина отказа по-русски: для итога хода. DOM нет.
import type { Game, Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { civilians } from './cellInfo.ts';
import { provinceName } from './places.ts';
import { describe } from './unitOrders.ts';
import { powerName, word, WORDS, type WordGroup } from './words.ts';

const str = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
const named = (group: WordGroup, value: unknown): string => word(group, str(value));
const counted = (order: Order, group: WordGroup): string => `${named(group, order.kind)}${Number(order.count) > 1 ? ` × ${str(order.count)}` : ''}`;

/** План обучения: уровень → сколько. */
const lessons = (plan: unknown): string =>
  Object.entries((plan ?? {}) as Record<string, number>).map(([level, n]) => `${word('worker', level)}${n > 1 ? ` × ${n}` : ''}`).join(', ');

/** Щ24: смелость — только если не обычная. */
const brave = ({ courage }: Order): string => (courage && courage !== 'normal' ? `, ${named('courage', courage)}` : '');
/** Щ20: чей порт в блокаде. */
const portOf = (seen: Game, { power, port }: Order): string => {
  const cell = Array.isArray(port) ? cellAt(seen.board, Number(port[0]), Number(port[1])) : undefined;
  return cell?.province ? `: порт ${provinceName(seen, power, cell.province)}` : '';
};

const TEXT: Readonly<Record<string, (order: Order, seen: Game) => string>> = {
  produce: () => 'план производства',
  trade: () => 'план торговли',
  research: () => 'план науки',
  aid: () => 'помощь малым странам',
  recruit: (o) => `принять рабочих: ${str(o.count)}`,
  train: (o) => `обучить: ${lessons(o.plan)}`,
  hire: (o) => `нанять отряд: ${named('unit', o.kind)}`,
  enlist: (o) => `нанять полк: ${counted(o, 'regiment')}`,
  build: (o) => `заложить корабль: ${counted(o, 'ship')}`,
  consulate: (o) => `консульство: ${powerName(str(o.minor))}`,
  embassy: (o) => `посольство: ${powerName(str(o.minor))}`,
  join: (o) => `присоединить: ${powerName(str(o.minor ?? o.to))}`,
  war: (o) => `объявить войну: ${powerName(str(o.to))}`,
  peace: (o) => `мир: ${powerName(str(o.to))}`,
  ally: (o) => `союз: ${powerName(str(o.to))}`,
  leave: (o) => `выйти из союза: ${powerName(str(o.to))}`,
  pact: (o) => `пакт: ${powerName(str(o.minor))}`,
  defend: (o) => `заступиться: ${powerName(str(o.minor))}`,
  absorb: (o) => `позвать в империю: ${powerName(str(o.to))}`,
  yield: (o) => `уйти в империю: ${powerName(str(o.to))}`,
  upgrade: (o) => `улучшить полки: ${Array.isArray(o.regiments) ? o.regiments.length : 0}`,
  ration: (o) => `еда в последнюю очередь: ${Array.isArray(o.last) ? o.last.length : 0}`,
  demob: () => 'роспуск в конце хода',
  scrap: () => 'роспуск в конце хода',
  refit: (o) => `переделать в ${named('ship', o.kind)}: ${Array.isArray(o.ships) ? o.ships.length : 0}`,
  march: (o, seen) => `поход в область ${provinceName(seen, o.power, Number(o.to))}`,
  attack: (o, seen) => `атака на область ${provinceName(seen, o.power, Number(o.to))}`,
  sail: (o) => (Array.isArray(o.to) ? `плыть в море${brave(o)}` : 'плыть домой'),
  mission: (o, seen) => o.stance === true ? `смелость флота: ${named('courage', o.courage ?? 'normal')}` : `задание «${named('task', o.kind)}»${typeof o.to === 'number' ? ` у области ${provinceName(seen, o.power, o.to)}` : portOf(seen, o)}${brave(o)}`,
};

/** Приказ словами. `seen` — партия глазами игрока: по ней отряд получает имя. */
export function orderText(seen: Game, order: Order): string {
  if (typeof order.unit === 'string') {
    const unit = civilians(seen).units.find((u) => u.id === order.unit);
    return `${unit ? word('unit', unit.kind) : 'отряд'}, ${describe(seen, order)}`;
  }
  return TEXT[order.order]?.(order, seen) ?? order.order;
}

const CODES = new RegExp(`(?<![A-Za-z])(${[...Object.keys(WORDS.country), ...Object.keys(WORDS.tribe)].join('|')})(?![A-Za-z])`, 'g');

const TECHS = new RegExp(`(?<![A-Za-z])(${Object.keys(WORDS.tech).join('|')})(?![A-Za-z])`, 'g');

/** Причина отказа без кодов стран и наук: «войны с spain нет» → «войны с Испания нет», «на landEnclosure» → «на Огораживание». */
export const plain = (reason: string): string => reason.replace(CODES, (code) => powerName(code)).replace(TECHS, (code) => word('tech', code));

/** «доски 2, чугун 1». */
export const bundleText = (goods: Readonly<Record<string, number | undefined>>): string =>
  Object.entries(goods).filter(([, n]) => n).map(([good, n]) => `${word('good', good)} ${n}`).join(', ');
