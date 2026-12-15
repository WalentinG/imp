// Числа торговли. Источник: «Свод правил — торговля», разделы 2 и 5.

import type { Good } from './goods.ts';

/** Т1, Т2: чем торгуют и в каком порядке разбирают товары. Еды и денег здесь нет. */
export const TRADE_GOODS = [
  'cloth', 'lumber', 'paper', 'bronze', 'castIron', 'steel', 'sugar', 'cigars', 'hats',
  'wool', 'cotton', 'timber', 'iron', 'coal', 'copper', 'tin', 'horses', 'sugarCane', 'tobacco', 'furs',
] as const satisfies readonly Good[];
export type TradeGood = (typeof TRADE_GOODS)[number];
export const isTradeGood = (name: string): name is TradeGood => (TRADE_GOODS as readonly string[]).includes(name);

/** Т4: на сколько разных товаров держава подаёт заявки за ход без наук [М]. */
export const MAX_BIDS = 3;

/** Ц1: стартовая цена: сырьё $100, материалы и лошади $250 [И]. */
const RAW = 100;
const MADE = 250;
export const START_PRICE: Readonly<Record<TradeGood, number>> = Object.freeze({
  cloth: MADE, lumber: MADE, paper: MADE, bronze: MADE, castIron: MADE, steel: MADE, sugar: MADE, cigars: MADE, hats: MADE,
  wool: RAW, cotton: RAW, timber: RAW, iron: RAW, coal: RAW, copper: RAW, tin: RAW, horses: MADE, sugarCane: RAW, tobacco: RAW, furs: RAW,
});

/** Ц4: шаг цены за ход, доля стартовой [Н]. */
export const PRICE_STEP = 0.04;
/** Ц5: цена держится между этими долями стартовой [Н]. */
export const PRICE_LIMITS = Object.freeze({ min: 0.5, max: 2 });
