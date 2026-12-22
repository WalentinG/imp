// Цель науки и «Авто»: план наук своей страны строит бот (`study`), с целью игрока впереди своих целей. DOM здесь нет.
import { byCountry, study } from '@imp/bots';
import type { Game, PowerId } from '@imp/rules';
import { TECHS, type TechId } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { placesOf, type ResearchPlan } from '@imp/rules/modules/technology';
import { check, seenOf, type Draft } from './draft.ts';
import { spending } from './economyNeeds.ts';
import type { Party } from './party.ts';
import { mostOf, science, stepOf } from './researchOrders.ts';
import { projectOf } from './scienceSum.ts';

export interface Study {
  /** Цель игрока; одна на партию. */
  readonly goal: TechId | null;
  /** «Авто»: план наук каждый ход строит бот. */
  readonly auto: boolean;
}

export const NO_STUDY: Study = { goal: null, auto: false };

/** Наука со всеми предшественниками, от первых к ней самой; `overseas` — с предшественниками из Нового Света. */
export const pathTo = (id: TechId, overseas = false): TechId[] => [...new Set([...TECHS[id].needs, ...(overseas ? TECHS[id].newWorldNeeds ?? [] : [])].flatMap((n) => pathTo(n, overseas)).concat(id))];

/** Сколько наук до цели ещё не изучено, сама цель — тоже. */
export const leftTo = (known: readonly TechId[], goal: TechId, overseas = false): number => pathTo(goal, overseas).filter((id) => !known.includes(id)).length;

/** Сколько наука оставляет в казне на сырьё — как бот. */
export const PURSE = 200;

/** Деньги, которые наука может взять: казна без прочих трат черновика и без запаса. */
export function scienceMoney(party: Party): number {
  const { me, draft } = party;
  const seen = seenOf(party);
  // Без своей науки: пустой план, иначе вычтется и тот, что помнит движок.
  const rest = [...draft.filter((o) => !(o.power === me && o.order === 'research')), { power: me, order: 'research', plan: {} }];
  return ((seen.state.modules[STOCK] as StockState)[me]?.money ?? 0) - (spending(seen, rest, me).money ?? 0) - PURSE;
}

/** Партия, как её видит бот, но в казне только то, что останется после прочих трат черновика. */
const leftover = (seen: Game, me: PowerId, money: number): Game => {
  const stock = seen.state.modules[STOCK] as StockState;
  return { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [STOCK]: { ...stock, [me]: { ...stock[me]!, money } } } } };
};

/**
 * План «Авто» на этот ход: черновик, в котором приказ науки — от бота, и сколько денег он вложит.
 * Места выбирает бот; деньги идут сперва по пути к цели, потом прочим, и не всё-или-ничего, а сколько есть, шагом слайдера.
 * Ждёт место наука пути к цели, а место держит чужая цели наука, которой денег не хватило, — та уступает.
 */
export function autoPlan(party: Party): { draft: Draft; cost: number } {
  const { me, draft, study: { goal } } = party;
  const seen = seenOf(party);
  const free = Math.max(0, scienceMoney(party));
  const own = science(seen, me);
  const { orders } = study(leftover(seen, me, free + PURSE), me, byCountry(seen.state.settings.powers)[me as PowerId]!, goal ?? undefined);
  const chosen = Object.keys((orders[0]?.plan as ResearchPlan | undefined) ?? own.plan) as TechId[];
  const overseas = newWorld(seen.state.settings).size > 0;
  const way = goal ? pathTo(goal, overseas).filter((id) => !own.known.includes(id)) : [];
  const open = (id: TechId): boolean => check(seen, { power: me, order: 'research', plan: { [id]: 0 } }).ok;
  const waiting = way.filter((id) => !chosen.includes(id) && open(id));
  // Чужие цели и без денег: сперва уступают те, где накоплено меньше.
  const order = (ids: readonly TechId[]): TechId[] => [...ids.filter((id) => way.includes(id)).sort((a, b) => way.indexOf(a) - way.indexOf(b)), ...ids.filter((id) => !way.includes(id))];
  // У31: у почти открытой или подешевевшей науки спишут меньше наибольшего вклада.
  const most = (id: TechId): number => projectOf(seen, me, id, mostOf(id)).pay;
  let places = order(chosen);
  const spare = places.filter((id) => way.includes(id)).reduce((left, id) => Math.max(0, left - most(id)), free);
  const idle = places.filter((id) => !way.includes(id) && spare < stepOf(id)).sort((a, b) => (own.saved[a] ?? 0) - (own.saved[b] ?? 0));
  for (const id of waiting) {
    const full = places.length >= placesOf(own.known);
    const out = full ? idle.shift() : undefined;
    if (full && !out) break;
    places = order([...places.filter((p) => p !== out), id]);
  }
  const plan: Record<string, number> = {};
  let cost = 0;
  for (const id of places) {
    plan[id] = most(id) <= free - cost ? mostOf(id) : Math.max(0, Math.floor((free - cost) / stepOf(id)) * stepOf(id));
    cost += projectOf(seen, me, id, plan[id]!).pay;
  }
  const rest = draft.filter((o) => !(o.power === me && o.order === 'research'));
  const same = Object.keys(plan).length === Object.keys(own.plan).length && Object.keys(plan).every((id) => own.plan[id as TechId] === plan[id]);
  return { draft: same ? rest : [...rest, { power: me, order: 'research', plan }], cost };
}

/** Партия с новой целью и «Авто»; при «Авто» план наук в черновике — от бота. Изученная цель снимается. */
export function studied(party: Party, next: Study): Party {
  const known = science(seenOf(party), party.me).known;
  const goal = next.goal && !known.includes(next.goal) ? next.goal : null;
  const now = { ...party, study: { goal, auto: next.auto } };
  return next.auto ? { ...now, draft: autoPlan(now).draft } : now;
}
