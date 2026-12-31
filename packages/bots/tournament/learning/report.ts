// Итог мерки «учёба» таблицами Markdown.
import type { PowerId } from '@imp/rules';
import { TECH_IDS, type TechId } from '@imp/rules/content';
import type { Plan } from '../../src/index.ts';
import { table } from '../report.ts';
import { mean, median } from '../resist/count.ts';
import { apart } from './count.ts';

/** Учёба одной державы за партию. */
export interface Pupil {
  readonly world: number;
  readonly power: PowerId;
  readonly plan: Plan;
  /** Последний ход, на котором она играла. */
  readonly last: number;
  readonly won: boolean;
  /** Наука → ход открытия; что известно со старта, сюда не входит. */
  readonly since: Readonly<Partial<Record<TechId, number>>>;
  readonly wasted: readonly TechId[];
}

/** К этим ходам сравнивают наборы. */
const AT = [60, 100] as const;
const PLAN_NAMES: Readonly<Record<Plan, string>> = { rush: 'натиск', hunter: 'хищник', choker: 'душитель', settler: 'колонизатор', suitor: 'собиратель', sprint: 'тихий рывок' };
const num = (n: number): string => (Number.isNaN(n) ? '—' : n.toFixed(1).replace('.', ','));
const by = (p: Pupil, turn: number): TechId[] => TECH_IDS.filter((id) => (p.since[id] ?? Infinity) <= turn);

/** Среднее по парам держав, живых к этому ходу: насколько различаются наборы у разных планов и у одного. */
function spread(all: readonly Pupil[], turn: number, same: boolean): number {
  const alive = all.filter((p) => p.last >= turn);
  return 100 * mean(alive.flatMap((a, i) => alive.slice(i + 1).filter((b) => (a.plan === b.plan) === same).map((b) => apart(by(a, turn), by(b, turn)))));
}

export function learningReport(all: readonly Pupil[]): string {
  const plans = (Object.keys(PLAN_NAMES) as Plan[]).filter((plan) => all.some((p) => p.plan === plan));
  const of = (plan: Plan): Pupil[] => all.filter((p) => p.plan === plan);
  // Наука в строке, если к сотому ходу её знает хоть треть держав какого-нибудь плана.
  const common = TECH_IDS.filter((id) => plans.some((plan) => of(plan).filter((p) => by(p, 100).includes(id)).length * 3 >= of(plan).length));
  // В скольких партиях открыта к сотому ходу и медиана хода открытия среди них.
  const cell = (plan: Plan, id: TechId): string => {
    const turns = of(plan).flatMap((p) => (by(p, 100).includes(id) ? [p.since[id]!] : []));
    return turns.length ? `${median(turns)} (${turns.length})` : '';
  };
  const lost = new Map<TechId, number>();
  for (const id of all.flatMap((p) => p.wasted)) lost.set(id, (lost.get(id) ?? 0) + 1);
  return [
    `Держав ${all.length}`,
    table(['План', 'Держав', 'Побед', ...AT.map((t) => `Наук к ${t}`), 'Впустую на державу'], plans.map((plan) => `| ${[PLAN_NAMES[plan], of(plan).length, of(plan).filter((p) => p.won).length, ...AT.map((t) => num(mean(of(plan).filter((p) => p.last >= t).map((p) => by(p, t).length)))), num(mean(of(plan).map((p) => p.wasted.length)))].join(' | ')} |`)),
    table(['Наборы наук различаются, %', ...AT.map((t) => `к ходу ${t}`)], [['у разных планов', false], ['у одного плана', true]].map(([name, same]) => `| ${[name, ...AT.map((t) => num(spread(all, t, same as boolean)))].join(' | ')} |`)),
    `Впустую на державу ${num(mean(all.map((p) => p.wasted.length)))}: ${[...lost].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`).join(', ')}`,
    table(['Наука: ход, медиана (держав) к 100-му', ...plans.map((plan) => PLAN_NAMES[plan])], common.map((id) => `| ${[id, ...plans.map((plan) => cell(plan, id))].join(' | ')} |`)),
  ].join('\n\n');
}
