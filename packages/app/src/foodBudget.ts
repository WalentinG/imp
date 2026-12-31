// Еда державы глазами игрока: кто ест (рабочие, корабли, полки — по 1 за ход, Е1, Щ6, Ш7), что привезут в этот ход и что останется.
// Порядок тот же, что у движка: рабочие едят сперва привезённое, потом склад (Е3), за ними корабли и полки берут из остатка, названные игроком — последними (Ш16, `ration.ts`); каждый раз — та еда, которой больше (Е2).
// Прошлый ход — из событий `industry/fed`, `navy/fed`, `army/fed`. DOM нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { FOODS, WORKER_LEVELS, type Good } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { take, type Tally } from '@imp/rules/modules/industry';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import { arriving, haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { lastOf, starving, troopsOf, type Eater as Trooper } from './ration.ts';

export type Food = (typeof FOODS)[number];
export type Eater = 'workers' | 'ships' | 'regiments';
export const EATERS: readonly Eater[] = ['workers', 'ships', 'regiments'];

export interface FoodRow {
  readonly good: Food;
  /** На складе сейчас, привезут в этот ход, съедят, останется после хода. */
  readonly stock: number;
  readonly coming: number;
  readonly eaten: number;
  readonly left: number;
}

export interface FoodBudget {
  readonly rows: readonly FoodRow[];
  /** Едоки сейчас: по одной еде за ход каждый. Гражданские не едят (Е12). */
  readonly mouths: Readonly<Record<Eater, number>>;
  readonly coming: number;
  readonly eaten: number;
  /** Привезут минус съедят: больше нуля — запас растёт. */
  readonly net: number;
  /** Кому в этот ход не хватит, по группам. */
  readonly hungry: Readonly<Record<Eater, number>>;
  /** Голодные корабли и полки поимённо. */
  readonly starving: readonly Trooper[];
  /** Запас тает — на сколько ходов его хватит при нынешних едоках; `null` — не тает. */
  readonly lasts: number | null;
}

/** Прошлый ход: сколько съела каждая группа и кто голодал. */
export interface FoodPast {
  readonly eaten: Readonly<Record<Eater, number>>;
  /** Чего именно; у рабочих вместе с роскошью. */
  readonly meals: Readonly<Record<Eater, Tally>>;
  /** Больные: обученным не хватило роскоши (Е10). */
  readonly sick: number;
  /** Рабочие, умершие от голода (Е5); полки и корабли без еды получают урон (Ш8, Щ7). */
  readonly died: number;
  readonly hungryShips: number;
  readonly hungryRegiments: number;
}

const total = (tally: Tally): number => FOODS.reduce((n, good) => n + (tally[good] ?? 0), 0);
const sum = (all: Readonly<Record<Eater, number>>): number => EATERS.reduce((n, who) => n + all[who], 0);

/** Сколько едоков у державы сейчас. */
export function mouthsOf(seen: Game, me: PowerId): Record<Eater, number> {
  const workers = industry(seen).workers[me]!;
  return {
    workers: WORKER_LEVELS.reduce((n, level) => n + workers[level].total, 0),
    ships: (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me).length,
    regiments: (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me).length,
  };
}

/** Этот ход, если его закончить сейчас: склад, перевозка черновика, нынешние едоки. */
export function foodBudget(seen: Game, draft: Draft, me: PowerId): FoodBudget {
  const shelf = shelfOf(seen, me);
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const troops = troopsOf(seen, draft, me);
  const mouths = { workers: mouthsOf(seen, me).workers, ships: troops.filter((t) => t.group === 'ships').length, regiments: troops.filter((t) => t.group === 'regiments').length };
  // Нанятый полк и заложенный корабль уводят крестьянина от стола рабочих; сами в этот ход едят последними и без еды не слабеют (Ш7, Щ6).
  const leaving = Math.min(mouths.workers, draft.reduce((n, o) => n + (o.power === me && (o.order === 'enlist' || o.order === 'build') ? Number(o.count ?? 1) : 0), 0));
  const hands = mouths.workers - leaving;
  const fresh: Tally = Object.fromEntries(FOODS.map((good) => [good, arriving(haul, good)]));
  const stored: Tally = Object.fromEntries(FOODS.map((good) => [good, shelf[good]]));
  const eaten: Tally = {};
  const first = take(fresh, FOODS as readonly Good[], hands, eaten);
  const workers = first + take(stored, FOODS as readonly Good[], hands - first, eaten);
  const pool: Tally = Object.fromEntries(FOODS.map((good) => [good, (fresh[good] ?? 0) + (stored[good] ?? 0)]));
  const without = starving(troops, lastOf(draft, me), total(pool));
  const count = (group: 'ships' | 'regiments'): number => without.filter((t) => t.group === group).length;
  take(pool, FOODS as readonly Good[], mouths.ships - count('ships'), eaten);
  take(pool, FOODS as readonly Good[], mouths.regiments - count('regiments') + leaving, eaten);
  const rows = FOODS.map((good) => ({ good, stock: shelf[good], coming: arriving(haul, good), eaten: eaten[good] ?? 0, left: pool[good] ?? 0 }));
  const coming = rows.reduce((n, r) => n + r.coming, 0);
  const ate = total(eaten);
  const need = sum(mouths);
  const net = coming - need;
  const stock = rows.reduce((n, r) => n + r.stock, 0);
  return {
    rows, mouths, coming, eaten: ate, net,
    hungry: { workers: hands - workers, ships: count('ships'), regiments: count('regiments') },
    starving: without,
    lasts: net < 0 ? Math.floor(stock / -net) : null,
  };
}

/** Прошлый ход по событиям партии. */
export function foodPast(events: readonly GameEvent[], me: PowerId): FoodPast {
  const of = (type: string): { eaten?: Tally; died?: number; sick?: number; hungry?: number } | undefined =>
    events.find((e) => e.type === type && (e.data as { power: string }).power === me)?.data as { eaten?: Tally; died?: number; sick?: number; hungry?: number } | undefined;
  const [workers, ships, regiments] = [of('industry/fed'), of('navy/fed'), of('army/fed')];
  return {
    eaten: { workers: total(workers?.eaten ?? {}), ships: total(ships?.eaten ?? {}), regiments: total(regiments?.eaten ?? {}) },
    meals: { workers: workers?.eaten ?? {}, ships: ships?.eaten ?? {}, regiments: regiments?.eaten ?? {} },
    died: workers?.died ?? 0,
    sick: workers?.sick ?? 0,
    hungryShips: ships?.hungry ?? 0,
    hungryRegiments: regiments?.hungry ?? 0,
  };
}
