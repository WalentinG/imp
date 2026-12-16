// Приказы хозяйства в черновике: `produce`, `recruit`, `train`, `hire`, `enlist`, `build`. DOM здесь нет.
// Правило замены: план, приём и обучение — по одному приказу на державу (движок берёт первый);
// полк и корабль — один приказ на вид; отряд — столько приказов `hire`, сколько отрядов.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { INDUSTRY, type IndustryState, type Plan } from '@imp/rules/modules/industry';
import { check, type Draft } from './draft.ts';

export type EconomyOrder = 'produce' | 'recruit' | 'train' | 'hire' | 'enlist' | 'build';
/** Строка экрана: приказ и то, чего он касается — рецепт, уровень рабочего или вид; у `recruit` пусто. */
export interface Line {
  readonly order: EconomyOrder;
  readonly of: string;
}
type Table = Readonly<Record<string, number>>;

export const industry = (seen: Game): IndustryState => seen.state.modules[INDUSTRY] as IndustryState;

const mine = (draft: Draft, me: PowerId, order: string): Order[] => draft.filter((o) => o.power === me && o.order === order);
const table = (order: Order | undefined): Table => (order?.plan ?? {}) as Table;
/** Таблица с новым числом; нули в ней не держим. */
const set = (from: Table, of: string, n: number): Table => Object.fromEntries(Object.entries({ ...from, [of]: n }).filter(([, count]) => count > 0));
const same = (a: Table, b: Table): boolean => Object.keys({ ...a, ...b }).every((key) => (a[key] ?? 0) === (b[key] ?? 0));

/** План производства на этот ход: из черновика, а без приказа — тот, что помнит движок (Р7). */
export const planOf = (seen: Game, draft: Draft, me: PowerId): Plan => (mine(draft, me, 'produce')[0]?.plan ?? industry(seen).plans[me] ?? {}) as Plan;
/** Кого учат по черновику: уровень → сколько. */
export const lessonsOf = (draft: Draft, me: PowerId): Table => table(mine(draft, me, 'train')[0]);

/** Сколько по черновику: выпускать, принять, обучить, нанять. */
export function countOf(seen: Game, draft: Draft, me: PowerId, { order, of }: Line): number {
  if (order === 'produce') return (planOf(seen, draft, me) as Table)[of] ?? 0;
  if (order === 'train') return lessonsOf(draft, me)[of] ?? 0;
  if (order === 'recruit') return (mine(draft, me, order)[0]?.count as number | undefined) ?? 0;
  const kind = mine(draft, me, order).filter((o) => o.kind === of);
  return order === 'hire' ? kind.length : ((kind[0]?.count as number | undefined) ?? 0);
}

/** Приказ, каким он станет с числом `n`: его и проверяет `check`. У `hire` это один отряд. */
export function orderWith(seen: Game, draft: Draft, me: PowerId, { order, of }: Line, n: number): Order {
  if (order === 'produce') return { power: me, order, plan: set(planOf(seen, draft, me) as Table, of, n) };
  if (order === 'train') return { power: me, order, plan: set(lessonsOf(draft, me), of, n) };
  if (order === 'recruit') return { power: me, order, count: n };
  return order === 'hire' ? { power: me, order, kind: of } : { power: me, order, kind: of, count: n };
}

/** Черновик с новым числом в строке: прежний приказ строки уходит, ноль — приказа нет. План, равный плану движка, приказа не требует. */
export function withCount(seen: Game, draft: Draft, me: PowerId, line: Line, n: number): Draft {
  const { order, of } = line;
  const whole = order === 'produce' || order === 'train' || order === 'recruit';
  const rest = draft.filter((o) => !(o.power === me && o.order === order && (whole || o.kind === of)));
  const next = orderWith(seen, draft, me, line, n);
  if (order === 'produce') return same(table(next), (industry(seen).plans[me] ?? {}) as Table) ? rest : [...rest, next];
  if (order === 'train') return Object.keys(table(next)).length ? [...rest, next] : rest;
  return [...rest, ...Array.from({ length: order === 'hire' ? n : Math.min(n, 1) }, () => next)];
}

/** Можно ли прибавить к строке ещё одного и почему нет: ответ `check` на приказ с числом на один больше. */
export const more = (seen: Game, draft: Draft, me: PowerId, line: Line): Verdict => check(seen, orderWith(seen, draft, me, line, countOf(seen, draft, me, line) + 1));
