// Перевозка этого хода глазами игрока: что привезут по суше и по воде, сколько трюмов займёт, что пропадёт.
// Считает движок (`cargoForecast`) по партии, какой её знает держава; здесь только сумма и порядок. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, GOODS, type Bundle, type Good } from '@imp/rules/content';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { TRANSPORT, cargoForecast, type Load, type TransportState } from '@imp/rules/modules/transport';

/** Одна строка товара: сколько приедет и сколько пропадёт. */
export interface Freight {
  readonly good: Good;
  readonly land: number;
  readonly water: number;
  readonly lost: number;
}

export interface Haul {
  /** Товары, что везут или теряют, в порядке таблицы GOODS. */
  readonly goods: readonly Freight[];
  /** Трюмов дома и сколько из них займёт перевозка. */
  readonly holds: number;
  readonly used: number;
  readonly lost: number;
}

/** Груз державы, если ход начнётся сейчас: тот же расчёт, что в фазе 0. `split` и `holds` — деление и трюмы черновика (`holdSplit.ts`), без них — по партии. */
export function forecast(seen: Game, me: PowerId, split?: Bundle | null, holds?: number): Load {
  const { modules, settings } = seen.state;
  const transport = modules[TRANSPORT] as TransportState;
  return cargoForecast(seen.board, settings, modules[POLITICS] as PoliticsState, modules[CIVILIANS] as CiviliansState,
    modules[TECHNOLOGY] as TechnologyState, modules[NAVY] as NavyState, split === undefined ? transport : { ...transport, split: { ...transport.split, [me]: split } }, me, holds);
}

const n = (bundle: Bundle, good: Good): number => bundle[good] ?? 0;

/** `plan` — деление и трюмы черновика (`haulPlan` в holdSplit.ts); без него — по партии. */
export function haulOf(seen: Game, me: PowerId, plan?: { readonly split: Bundle | null; readonly holds: number }): Haul {
  const { byLand, byWater, lost, holdsUsed } = (plan ? forecast(seen, me, plan.split, plan.holds) : forecast(seen, me)).shipment;
  const goods = GOODS.map((good) => ({ good, land: n(byLand, good), water: n(byWater, good), lost: n(lost, good) })).filter((f) => f.land + f.water + f.lost > 0);
  return { goods, holds: plan?.holds ?? holdsOf(seen.state.modules[NAVY] as NavyState, me), used: holdsUsed, lost: goods.reduce((sum, f) => sum + f.lost, 0) };
}

/** Сколько приедет товара за ход. */
export const arriving = (haul: Haul, good: Good): number => {
  const f = haul.goods.find((g) => g.good === good);
  return f ? f.land + f.water : 0;
};

/** Главное для короткой строки: еду видно у склада, здесь остальное — сначала то, чего везут больше. */
export function headline(haul: Haul, limit: number): readonly Freight[] {
  return haul.goods.filter((f) => f.land + f.water > 0 && !(FOODS as readonly Good[]).includes(f.good))
    .sort((a, b) => b.land + b.water - (a.land + a.water))
    .slice(0, limit);
}
