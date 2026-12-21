// «Склад за ход» на листе «Конец хода»: что уйдёт и что придёт по приказам — было → станет — и что привезёт перевозка. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { GOODS } from '@imp/rules/content';
import { shelfOf } from './economyNeeds.ts';
import type { PlanRow, Stuff, TurnPlan } from './turnPlan.ts';

/** Товар или рабочие: на сколько меняется склад (у рабочих склада нет — только число), было и станет, за что и сколько. */
export interface Flow {
  readonly code: string;
  /** Итог: меньше нуля — уйдёт. */
  readonly net: number;
  readonly was?: number;
  readonly will?: number;
  /** За что и сколько: «мастерские −2», «покупка +1». */
  readonly why: readonly string[];
  /** Рынок: сделки может не быть. */
  readonly about: boolean;
}

export interface StockFlow {
  readonly out: readonly Flow[];
  readonly in: readonly Flow[];
  /** И уйдёт, и придёт поровну: склад тот же. */
  readonly through: readonly Flow[];
  /** Что привезёт перевозка с клеток: по суше и через порты. */
  readonly haul: Stuff;
}

/** За что строка берёт или даёт товар. */
export function whyOf({ item, sign, cell }: PlanRow): string {
  if (item === 'trade') return 'покупка';
  if (item === 'sales') return 'продажа';
  if (item === 'industry') return sign.startsWith('fig:workers') ? 'обучение' : 'мастерские';
  if (item === 'civilians') return cell ? 'работы' : 'найм';
  return { army: 'полки', navy: 'корабли', diplomacy: 'страны' }[item] ?? item;
}

const isGood = (code: string): boolean => (GOODS as readonly string[]).includes(code);

export function stockFlow(seen: Game, me: PowerId, plan: TurnPlan): StockFlow {
  const shelf = shelfOf(seen, me) as unknown as Readonly<Record<string, number>>;
  const rows = plan.parts.flatMap((p) => p.rows);
  const sums = new Map<string, { net: number; why: Map<string, number>; about: boolean }>();
  for (const row of rows)
    for (const [sign, stuff] of [[-1, row.cost], [1, row.gain ?? {}]] as const)
      for (const [code, n] of Object.entries(stuff)) {
        if (code === 'money' || !n) continue;
        const at = sums.get(code) ?? { net: 0, why: new Map<string, number>(), about: false };
        const why = whyOf(row);
        at.why.set(why, (at.why.get(why) ?? 0) + sign * n);
        sums.set(code, { net: at.net + sign * n, why: at.why, about: at.about || row.item === 'trade' || row.item === 'sales' });
      }
  const flows = [...sums].map(([code, { net, why, about }]): Flow => ({
    code, net, about,
    why: [...why].filter(([, n]) => n).map(([w, n]) => `${w} ${n > 0 ? '+' : '−'}${Math.abs(n)}`),
    ...(isGood(code) ? { was: shelf[code] ?? 0, will: (shelf[code] ?? 0) + net } : {}),
  }));
  const haul: Record<string, number> = {};
  for (const goods of [plan.freight.land, ...plan.freight.ports.map((p) => p.goods)])
    for (const [good, n] of Object.entries(goods)) if (n) haul[good] = (haul[good] ?? 0) + n;
  return { out: flows.filter((f) => f.net < 0), in: flows.filter((f) => f.net > 0), through: flows.filter((f) => !f.net), haul };
}
