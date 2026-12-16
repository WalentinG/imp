// Фора на старте: таблица раздела 6 свода «Соперники» (Ъ29) и перевод её в настройки модулей (Ъ31). Кому и за что фора, решает тот, кто начинает партию.

import type { PowerId } from '../core/index.ts';
import type { RegimentKind } from './army.ts';
import { START_STOCK, type Bundle } from './goods.ts';
import type { TechId } from './technology.ts';

/** Статьи форы: казна, остальной склад, полки в столице, известные науки, отношения с малыми странами. */
export const HEAD_START_ITEMS = ['money', 'goods', 'regiments', 'techs', 'relations'] as const;
export type HeadStartItem = (typeof HEAD_START_ITEMS)[number];

interface Row {
  /** Прибавка к казне и к складу С2 в процентах: ×1,5 и ×2,4 [И]. */
  readonly stock: number;
  readonly regiments: readonly RegimentKind[];
  readonly techs: readonly TechId[];
  readonly relations: number;
}

/** Две величины форы [Н]. */
export const HEAD_START = {
  small: { stock: 50, regiments: ['pikemen'], techs: ['sawMill'], relations: 10 },
  large: { stock: 140, regiments: ['pikemen', 'pikemen', 'pikemen'], techs: ['sawMill', 'landEnclosure', 'ironMining'], relations: 20 },
} as const satisfies Readonly<Record<string, Row>>;
export type HeadStartSize = keyof typeof HEAD_START;

/** Статья → величина; чего нет, за то форы нет. */
export type HeadStart = Readonly<Partial<Record<HeadStartItem, HeadStartSize>>>;

/** Настройки `extra` по id модуля; модуля, которому прибавлять нечего, здесь нет. */
export type Extras = Readonly<Record<string, { readonly extra: Readonly<Record<PowerId, unknown>> }>>;

/** Доля стартового склада С2, до целых. */
const more = (size: HeadStartSize, takes: (good: string) => boolean): Bundle =>
  Object.fromEntries(Object.entries(START_STOCK).filter(([good]) => takes(good)).map(([good, n]) => [good, Math.round((n * HEAD_START[size].stock) / 100)]));

export function headStart(given: Readonly<Record<PowerId, HeadStart>>): Extras {
  const out: Record<string, { extra: Record<PowerId, unknown> }> = {};
  const add = (module: string, power: PowerId, what: unknown): void => void ((out[module] ??= { extra: {} }).extra[power] = what);
  for (const [power, { money, goods, regiments, techs, relations }] of Object.entries(given)) {
    if (money || goods) add('stock', power, { ...(goods && more(goods, (g) => g !== 'money')), ...(money && more(money, (g) => g === 'money')) });
    if (regiments) add('army', power, HEAD_START[regiments].regiments);
    if (techs) add('technology', power, HEAD_START[techs].techs);
    if (relations) add('diplomacy', power, HEAD_START[relations].relations);
  }
  return out;
}
