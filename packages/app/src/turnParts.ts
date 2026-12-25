// Раздел дел, к которому относится приказ или событие: по нему итог хода отбирает строки. DOM нет.
import type { Order } from '@imp/rules';

export type Section = 'riches' | 'production' | 'works' | 'market' | 'science' | 'forces' | 'countries' | 'haul';

const ORDERS: Readonly<Record<string, Section>> = {
  produce: 'production', recruit: 'production', train: 'production', hire: 'production',
  trade: 'market', research: 'science',
  enlist: 'forces', build: 'forces', march: 'forces', attack: 'forces', sail: 'forces', mission: 'forces', upgrade: 'forces', refit: 'forces', disband: 'forces', demob: 'forces', scrap: 'forces', sleep: 'forces', wake: 'forces',
  consulate: 'countries', embassy: 'countries', join: 'countries', pact: 'countries', war: 'countries', peace: 'countries', ally: 'countries', leave: 'countries', aid: 'countries',
};

/** Приказ отряда (`unit`) — работа на карте; прочее — по виду приказа. */
export const orderPart = (order: Order): Section => (typeof order.unit === 'string' ? 'works' : ORDERS[order.order] ?? 'countries');

/** Точные виды событий, что не идут за своим модулем. */
const EVENTS: Readonly<Record<string, Section>> = {
  'civilians/hired': 'production', 'stock/refused': 'production', 'stock/plundered': 'forces', 'navy/caught': 'haul', 'transport/riches': 'riches',
  'politics/captured': 'forces', 'trade/profit': 'market', 'civilians/bought': 'works',
};
const MODULES: Readonly<Record<string, Section>> = {
  industry: 'production', credit: 'production', stock: 'production', civilians: 'works', trade: 'market', technology: 'science',
  army: 'forces', navy: 'forces', diplomacy: 'countries', politics: 'countries', transport: 'haul',
};

/** Раздел события по его виду: сперва точное имя, потом модуль. */
export const eventPart = (type: string): Section => EVENTS[type] ?? MODULES[type.split('/')[0]!] ?? 'countries';
