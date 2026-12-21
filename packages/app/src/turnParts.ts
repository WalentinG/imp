// Вкладки «Конца хода» и «Итога хода» — одни на оба экрана: какой приказ и какое событие в какую идёт. DOM нет.
import type { Order } from '@imp/rules';

export const PARTS = [
  { id: 'summary', title: 'Сводка', sign: 'frame:log' },
  { id: 'riches', title: 'Богатство', sign: 'gold' },
  { id: 'production', title: 'Производство', sign: 'Хозяйство' },
  { id: 'works', title: 'Работы на карте', short: 'Работы', sign: 'fig:units/engineer' },
  { id: 'market', title: 'Рынок', sign: 'Рынок' },
  { id: 'science', title: 'Наука', sign: 'Наука' },
  { id: 'forces', title: 'Войска и флот', short: 'Войска', sign: 'arm:lineInfantry' },
  { id: 'countries', title: 'Страны', sign: 'Страны' },
  { id: 'haul', title: 'Перевозка', sign: 'ship:merchant' },
] as const;

export type PartId = (typeof PARTS)[number]['id'];
/** Раздел без сводки: в него ложатся строки. */
export type Section = Exclude<PartId, 'summary'>;

const ORDERS: Readonly<Record<string, Section>> = {
  produce: 'production', recruit: 'production', train: 'production', hire: 'production',
  trade: 'market', research: 'science',
  enlist: 'forces', build: 'forces', march: 'forces', attack: 'forces', sail: 'forces', mission: 'forces', upgrade: 'forces', refit: 'forces', disband: 'forces', sleep: 'forces', wake: 'forces',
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

/** Статья денег (`ITEMS` в `turnMoney.ts`) — раздел. */
export const ITEM_PART: Readonly<Record<string, Section>> = {
  industry: 'production', civilians: 'works', army: 'forces', navy: 'forces', technology: 'science', trade: 'market', sales: 'market',
  diplomacy: 'countries', profit: 'countries', riches: 'riches', plunder: 'forces', interest: 'production', selloff: 'production',
};
