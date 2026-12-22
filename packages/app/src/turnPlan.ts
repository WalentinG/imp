// Что сделает «Закончить ход»: приказы черновика и планы, которые движок помнит, разделами — с ценой в деньгах и товарах.
// Для листа «Конец хода» (`turnSheet.ts`); решает всё равно движок, здесь прикидка по нынешним ценам. DOM нет.
import type { Game, Order } from '@imp/rules';
import { MISSIONS, MISSION_COST, RECIPES, REGIMENTS, SHIPS, UNIT_COST, WORKERS, type Mission, type RecipeId, type RegimentKind, type ShipKind, type WorkerLevel } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { autoPlan } from './autoStudy.ts';
import { regimentTarget, upgradeCost } from './bookRows.ts';
import { aidPlanOf } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import { lessonsOf, planOf } from './economyOrders.ts';
import { shelfOf } from './economyNeeds.ts';
import { titled } from './economyParts.ts';
import { orderText } from './orderWords.ts';
import type { Party } from './party.ts';
import { orderSign } from './reportSigns.ts';
import { studyBill } from './researchOrders.ts';
import { techPrice } from './scienceSum.ts';
import type { TechPrice } from '@imp/rules/modules/technology';
import { trade, tradePlanOf } from './tradeOrders.ts';
import { tally, total, type Coin } from './turnMoney.ts';
import { PARTS, orderPart, type Section } from './turnParts.ts';
import { plannedFreight, type Freight } from './freight.ts';
import { haulPlan } from './holdSplit.ts';
import { plannedRiches, type RichesSum } from './riches.ts';
import { civilians } from './cellInfo.ts';
import { signOf as workSign } from './tapActions.ts';
import { describe, orderCell, specOf } from './unitOrders.ts';
import { powerName, word } from './words.ts';

/** Товары, рабочие и деньги: чего сколько. */
export type Stuff = Readonly<Record<string, number | undefined>>;

export interface PlanRow {
  readonly sign: string;
  readonly text: string;
  /** Что уйдёт со склада: товары и деньги. */
  readonly cost: Stuff;
  /** Что появится: изделия мастерских, выручка продажи. */
  readonly gain?: Stuff;
  /** Статья денег (`ITEMS` в `turnMoney.ts`). */
  readonly item: string;
  /** Клетка работы на карте: строка ведёт туда. */
  readonly cell?: { readonly x: number; readonly y: number };
  /** Значок работы отряда (`mapSigns.ts`) поверх его фигуры. */
  readonly work?: string;
}
export interface PlanPart {
  readonly id: Section;
  readonly title: string;
  readonly sign: string;
  readonly rows: readonly PlanRow[];
}
export interface TurnPlan {
  readonly parts: readonly PlanPart[];
  readonly spent: readonly Coin[];
  readonly got: readonly Coin[];
  readonly now: number;
  /** Что останется в казне; `about` — с рынком сумма прикидочная. */
  readonly after: number;
  readonly about: boolean;
  /** Товары со склада и изделия, всё вместе. */
  readonly goods: Stuff;
  readonly made: Stuff;
  /** Перевозка хода: груз по портам и что пропадёт. */
  readonly freight: Freight;
  /** Богатства, что приедут этим ходом, и деньги за них; нет — null. Их деньги — статья `riches` в `got`. */
  readonly riches: RichesSum | null;
}

const times = (cost: Stuff, n: number): Stuff => Object.fromEntries(Object.entries(cost).map(([good, k]) => [good, (k ?? 0) * n]));
const add = (a: Stuff, b: Stuff): Stuff => {
  const out: Record<string, number> = { ...a } as Record<string, number>;
  for (const [good, n] of Object.entries(b)) out[good] = (out[good] ?? 0) + (n ?? 0);
  return out;
};
const goodsOnly = (b: Stuff): Stuff => Object.fromEntries(Object.entries(b).filter(([good, n]) => good !== 'money' && n));

const HIRES: Readonly<Record<string, string>> = { recruit: 'industry', train: 'industry', hire: 'civilians', enlist: 'army', build: 'navy' };
const FORCES = new Set(['march', 'attack', 'sail', 'mission', 'upgrade', 'refit', 'disband', 'sleep']);

/** Цена приказа найма, войск или дипломатии; остальное — без цены. */
function costOf(seen: Game, o: Order): Stuff {
  if (o.order === 'recruit') return times(WORKERS.peasant.cost, Number(o.count));
  if (o.order === 'hire') return UNIT_COST;
  if (o.order === 'enlist') return times({ ...REGIMENTS[o.kind as RegimentKind].cost, peasant: 1 }, Number(o.count));
  if (o.order === 'build') return times({ ...SHIPS[o.kind as ShipKind].cost, peasant: 1 }, Number(o.count));
  if ((MISSIONS as readonly string[]).includes(o.order)) return MISSION_COST[o.order as Mission];
  if (o.order === 'refit' && Array.isArray(o.ships)) return times(SHIPS[o.kind as ShipKind].cost, o.ships.length);
  if (o.order === 'upgrade' && Array.isArray(o.regiments)) {
    const kinds = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => (o.regiments as string[]).includes(r.id));
    return kinds.reduce<Stuff>((sum, r) => add(sum, upgradeCost(regimentTarget(seen, o.power, r.kind))), {});
  }
  return {};
}

export function turnPlan(party: Party): TurnPlan {
  const { me } = party;
  const draft = party.study.auto ? autoPlan(party).draft : party.draft;
  const seen = seenOf(party);
  const row = (o: Order, item: string): PlanRow => {
    const cell = o.unit ? orderCell(seen, o) : undefined;
    const unit = typeof o.unit === 'string' ? civilians(seen).units.find((u) => u.id === o.unit) : undefined;
    const text = unit ? `${titled(word('unit', unit.kind))}: ${describe(seen, o)}` : titled(orderText(seen, o));
    return { sign: orderSign(seen, o) ?? 'work', text, cost: o.unit ? (specOf(seen, o)?.cost ?? {}) : costOf(seen, o), item, ...(cell ? { cell } : {}), ...(unit ? { work: workSign(seen, unit, o) } : {}) };
  };
  const own = draft.filter((o) => o.power === me && o.order !== 'wake');

  const making = (Object.entries(planOf(seen, draft, me)) as [RecipeId, number][]).filter(([, n]) => n > 0)
    .map(([id, n]): PlanRow => ({ sign: `fig:goods/${RECIPES[id].output}`, text: `${titled(word('recipe', id))} × ${n}`, cost: times(RECIPES[id].input, n), gain: { [RECIPES[id].output]: n }, item: 'industry' }));
  const lessons = (Object.entries(lessonsOf(draft, me)) as [WorkerLevel, number][]).filter(([, n]) => n > 0)
    .map(([level, n]): PlanRow => ({ sign: `fig:workers/${level}`, text: `Обучить: ${word('worker', level)} × ${n}`, cost: times(WORKERS[level].cost, n), item: 'industry' }));
  const hires = own.filter((o) => HIRES[o.order] && o.order !== 'train').map((o) => [o, row(o, HIRES[o.order]!)] as const);
  const hiring = [...lessons, ...hires.filter(([o]) => orderPart(o) === 'production').map(([, r]) => r)];
  const troops = hires.filter(([o]) => orderPart(o) === 'forces').map(([, r]) => r);
  const works = own.filter((o) => typeof o.unit === 'string').map((o) => row(o, 'civilians'));
  const cheap = ({ price, full, less }: TechPrice): string => (less ? ` · цена ${price} вместо ${full}, −${less}%` : '');
  const science = studyBill(seen, draft, me).filter(([, money]) => money > 0)
    .map(([tech, money]): PlanRow => ({ sign: `tech:${tech}`, text: `${titled(word('tech', tech))}${cheap(techPrice(seen, me, tech))}`, cost: { money }, item: 'technology' }));
  const prices = trade(seen).prices as Readonly<Record<string, number>>;
  const { bids, offers } = tradePlanOf(seen, draft, me);
  const market = [
    ...Object.entries(bids).filter(([, n]) => n > 0).map(([good, n]): PlanRow => ({ sign: good, text: `Купить: ${word('good', good)} до ${n}`, cost: { money: n * (prices[good] ?? 0) }, gain: { [good]: n }, item: 'trade' })),
    ...Object.entries(offers).filter(([, n]) => n > 0).map(([good, n]): PlanRow => ({ sign: good, text: `Продать: ${word('good', good)} × ${n}`, cost: { [good]: n }, gain: { money: n * (prices[good] ?? 0) }, item: 'sales' })),
  ];
  const aid = Object.entries(aidPlanOf(seen, draft, me)).filter(([, sum]) => sum > 0)
    .map(([minor, sum]): PlanRow => ({ sign: `flag:${minor}`, text: `Помощь: ${powerName(minor)}`, cost: { money: sum }, item: 'diplomacy' }));
  const countries = [...own.filter((o) => ['consulate', 'embassy', 'join', 'pact', 'war', 'peace', 'ally', 'leave'].includes(o.order)).map((o) => row(o, 'diplomacy')), ...aid];
  const forces = own.filter((o) => FORCES.has(o.order) && typeof o.unit !== 'string').map((o) => row(o, o.order === 'upgrade' ? 'army' : 'navy'));

  const rows: Readonly<Record<Section, readonly PlanRow[]>> = {
    production: [...making, ...hiring], works, market, science, forces: [...troops, ...forces], countries, haul: [], riches: [],
  };
  const parts: PlanPart[] = PARTS.filter((p) => p.id !== 'summary' && rows[p.id as Section].length)
    .map((p) => ({ id: p.id as Section, title: p.title, sign: p.sign, rows: rows[p.id as Section] }));
  const all = parts.flatMap((part) => part.rows);
  const spent = tally(all.map((r) => [r.item, r.cost.money ?? 0] as const));
  const freight = plannedFreight(seen, me, haulPlan(seen, party.draft, me));
  const riches = plannedRiches(freight);
  const got = tally([...all.map((r) => [r.item, r.gain?.money ?? 0] as const), ['riches', riches?.money ?? 0] as const]);
  const now = shelfOf(seen, me).money;
  return {
    parts, spent, got, now,
    after: now - total(spent) + total(got),
    about: market.length > 0,
    goods: goodsOnly(all.reduce<Stuff>((sum, r) => add(sum, r.cost), {})),
    made: goodsOnly(all.reduce<Stuff>((sum, r) => add(sum, r.gain ?? {}), {})),
    freight,
    riches,
  };
}
