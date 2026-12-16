// Партия глазами державы (свод «Соперники», Ъ4–Ъ7): то же состояние, в котором скрытое заменено пустым.
// Карта, полки, корабли, форты, отношения, цены и открытые науки видны всем (Ъ5).

import type { PowerId } from '../core/index.ts';
import { GOODS, WORKER_LEVELS } from '../content/index.ts';
import type { GameState, Pending } from '../engine/index.ts';
import { CIVILIANS, knownDeposits, type CiviliansState } from '../modules/civilians/api.ts';
import { CREDIT, type Credit, type CreditState } from '../modules/credit/api.ts';
import { DIPLOMACY, type DiplomacyState } from '../modules/diplomacy/api.ts';
import { INDUSTRY, type IndustryState, type Workers } from '../modules/industry/api.ts';
import { NAVY, type Mission, type NavyState } from '../modules/navy/api.ts';
import { STOCK, type Shelf, type StockState } from '../modules/stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../modules/technology/api.ts';
import { TRADE, type TradeState } from '../modules/trade/api.ts';
import { TRANSPORT, type TransportState } from '../modules/transport/api.ts';

const NO_SHELF = Object.fromEntries([...GOODS, 'limit'].map((good) => [good, 0])) as Shelf;
const NO_CREDIT: Credit = { incomes: [], rate: 0, inDebt: false, over: 0 };
const NO_WORKERS = Object.fromEntries(WORKER_LEVELS.map((level) => [level, { total: 0, sick: 0 }])) as Workers;
/** Чужой корабль в море виден, а задание — нет: он будто стоит, как после перехода. */
const AT_ANCHOR: Mission = { kind: 'anchor', courage: 'normal' };

/** Что скрыто в части состояния каждого модуля (Ъ6); модулей, которых здесь нет, не скрывают ничего. */
function hidden(power: PowerId): Readonly<Record<string, (part: never) => unknown>> {
  /** Своя строка как есть, чужие — через `blank`. */
  const others = <T>(rows: Readonly<Record<PowerId, T>>, blank: (row: T) => T): Record<PowerId, T> =>
    Object.fromEntries(Object.entries(rows).map(([p, row]) => [p, p === power ? row : blank(row)]));
  return {
    [STOCK]: (stock: StockState) => others(stock, () => NO_SHELF),
    [CREDIT]: (credit: CreditState) => others(credit, () => NO_CREDIT),
    [INDUSTRY]: ({ workers, plans }: IndustryState) => ({ workers: others(workers, () => NO_WORKERS), plans: others(plans, () => ({})) }),
    [TRADE]: (trade: TradeState) => ({ ...trade, plans: others(trade.plans, () => ({ bids: {}, offers: {} })) }),
    [TRANSPORT]: ({ split, used }: TransportState) => ({ split: others<TransportState['split'][string]>(split, () => null), used: others(used, () => 0) }),
    [DIPLOMACY]: (diplomacy: DiplomacyState) => ({ ...diplomacy, aid: others(diplomacy.aid, () => ({})) }),
    [TECHNOLOGY]: (science: TechnologyState) => others(science, ({ known }) => ({ known, plan: {}, saved: {} })),
    [NAVY]: ({ ships }: NavyState) => ({ ships: ships.map((s) => (s.owner === power || !s.mission ? s : { ...s, mission: AT_ANCHOR })) }),
    // Г31: держава знает только то, что разведала сама; чужую разведку не видно, как и в viewFor.
    [CIVILIANS]: (land: CiviliansState) => ({
      ...land,
      deposits: knownDeposits(land, power),
      surveys: others(land.surveys, () => ({})),
      works: land.works.filter((w) => w.kind !== 'survey' || w.power === power),
    }),
  };
}

/** Посреди хода: приказы и вопросы только свои (Ъ3); в событиях видно и чужое, поэтому их нет. */
const ownPending = (pending: Pending, power: PowerId): Pending => ({
  ...pending,
  orders: pending.orders.filter((o) => o.power === power),
  events: [],
  questions: pending.questions.filter((q) => q.power === power),
});

/** Ъ4: состояние партии, каким его знает держава. Считать по нему ход нельзя: чужие склады в нём пусты. */
export function seenBy(state: GameState, power: PowerId): GameState {
  if (!state.settings.powers.includes(power)) throw new Error(`Нет державы ${power}`);
  const hide = hidden(power);
  return {
    ...state,
    seed: 0,
    rng: Object.fromEntries(Object.keys(state.rng).map((id) => [id, 0])),
    modules: Object.fromEntries(Object.entries(state.modules).map(([id, part]) => [id, hide[id]?.(part as never) ?? part])),
    pending: state.pending && ownPending(state.pending, power),
  };
}
