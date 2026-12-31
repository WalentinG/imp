// Сколько ещё можно: остаток склада, труда и рабочих после всех приказов черновика. `check` смотрит приказ отдельно, а склад один на всех. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { GOODS, RECIPES, REGIMENTS, SHIPS, UNIT_COST, WORKERS, WORKER_LEVELS, RECIPE_IDS, type Bundle, type Good, type RecipeId, type RegimentKind, type ShipKind, type WorkerLevel } from '@imp/rules/content';
import { available } from '@imp/rules/modules/stock';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { check, type Draft } from './draft.ts';
import { labor, peasantsAsked, shelfOf, spending } from './economyNeeds.ts';
import { countOf, industry, lessonsOf, orderWith, withCount, type Line } from './economyOrders.ts';

/** Что тратят на «Хозяйстве»: сырьё и товары рецептов, цены найма. Еде и богатствам на его складе не место. */
export const USED: ReadonlySet<string> = new Set(
  [...Object.values(RECIPES).flatMap(({ input, output }) => [...Object.keys(input), output]), ...[...Object.values(REGIMENTS), ...Object.values(SHIPS)].flatMap(({ cost }) => Object.keys(cost))]);

/** Склад после приказов: что есть или просят, и сырьё открытых мастерских даже при нуле — видно, чего нет; меньше нуля — не хватает. Деньги показывает верх экрана. */
export function stockLeft(seen: Game, draft: Draft, me: PowerId): [Good, number][] {
  const [shelf, asked] = [shelfOf(seen, me), spending(seen, draft, me)];
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const raw = new Set(RECIPE_IDS.filter((id) => recipeOpen(science, me, id)).flatMap((id) => Object.keys(RECIPES[id].input)));
  return GOODS.filter((good) => USED.has(good) && (shelf[good] > 0 || asked[good] || raw.has(good))).map((good) => [good, shelf[good] - (asked[good] ?? 0)]);
}

/** Цена одного: товары, у полка и корабля ещё крестьянин. */
export function priceOf({ order, of }: Line): Readonly<Record<string, number>> {
  if (order === 'produce') return RECIPES[of as RecipeId].input;
  if (order === 'recruit') return WORKERS.peasant.cost;
  if (order === 'train') return WORKERS[of as WorkerLevel].cost;
  if (order === 'hire') return UNIT_COST;
  return { peasant: 1, ...(order === 'enlist' ? REGIMENTS[of as RegimentKind] : SHIPS[of as ShipKind]).cost };
}

/** Сколько товара или рабочих уровня осталось свободными; деньги — вместе с кредитом. */
export function leftOf(seen: Game, draft: Draft, me: PowerId, code: string): number {
  const level = WORKER_LEVELS.indexOf(code as WorkerLevel);
  if (level < 0) return available(shelfOf(seen, me), code as Good) - (spending(seen, draft, me)[code as Good] ?? 0);
  const learning = lessonsOf(draft, me)[WORKER_LEVELS[level + 1] ?? ''] ?? 0;
  return industry(seen).workers[me]![code as WorkerLevel].total - learning - (level ? 0 : peasantsAsked(draft, me));
}

/** Кого можно забрать в полк, на корабль или учиться, не остановив завод: остались и без них плану хватает труда. */
export function idleOf(seen: Game, draft: Draft, me: PowerId, level: WorkerLevel): number {
  let n = Math.max(0, leftOf(seen, draft, me, level));
  const enough = (): boolean => { const work = labor(seen, draft, me, { [level]: n }); return work.asked <= work.have; };
  while (n > 0 && !enough()) n--;
  return n;
}

/** Из кого учат на этот уровень. */
export const pupilOf = (of: string): WorkerLevel => WORKER_LEVELS[WORKER_LEVELS.indexOf(of as WorkerLevel) - 1]!;

/** Можно ли поставить в строку найма или обучения число `n`: согласен `check`, хватает на все приказы вместе, и человека не забирают с занятого завода. */
export function fits(seen: Game, draft: Draft, me: PowerId, line: Line, n: number): boolean {
  const next = withCount(seen, draft, me, line, n);
  const codes = [...Object.keys(priceOf(line)), ...(line.order === 'train' ? [pupilOf(line.of)] : [])];
  if (codes.some((code) => (WORKER_LEVELS as readonly string[]).includes(code))) {
    const work = labor(seen, next, me);
    if (work.asked > work.have) return false;
  }
  return check(seen, orderWith(seen, draft, me, line, n)).ok && codes.every((code) => leftOf(seen, next, me, code) >= 0);
}

/** Шкала рецепта: `top` — сколько вышло бы из всего сырья, `can` — сколько можно поставить сейчас, при остальном плане; `by` — что держит выше `can`: труд или сырьё, которое взяли другие приказы. */
export function reach(seen: Game, draft: Draft, me: PowerId, id: RecipeId): { top: number; can: number; by: 'labor' | 'goods' } {
  const n = countOf(seen, draft, me, { order: 'produce', of: id });
  const work = labor(seen, draft, me);
  const least = (left: (good: Good) => number, hands: number): number =>
    Math.min(Math.floor(hands / RECIPES[id].labor), ...(Object.entries(RECIPES[id].input as Bundle) as [Good, number][]).map(([good, need]) => Math.floor(left(good) / need)));
  const top = least((good) => shelfOf(seen, me)[good], Infinity);
  const hands = Math.floor((work.have - work.asked) / RECIPES[id].labor);
  const room = least((good) => leftOf(seen, draft, me, good), work.have - work.asked);
  const by = hands <= least((good) => leftOf(seen, draft, me, good), Infinity) ? 'labor' : 'goods';
  // План больше склада (старая запись) — можно только убавлять, а лишнее у соседей снимет `withMade`.
  return { top, can: room < 0 ? Math.min(n, top, Math.floor(work.have / RECIPES[id].labor)) : n + room, by };
}

/** Чего и сколько не хватает на первую штуку рецепта после всех приказов хода; рецепт уже в плане или сырья довольно — пусто. */
export function missing(seen: Game, draft: Draft, me: PowerId, id: RecipeId): Bundle {
  if (countOf(seen, draft, me, { order: 'produce', of: id })) return {};
  return Object.fromEntries(Object.entries(RECIPES[id].input).map(([good, need]) => [good, need - Math.max(0, leftOf(seen, draft, me, good))] as const).filter(([, n]) => n > 0));
}

/** Х1: план производства движок помнит с прошлого хода, а склад и труд к новому ходу другие. Лишнее снимается с последних рецептов, пока план не влезет: шкала не уходит в минус. */
export function fitted(seen: Game, draft: Draft, me: PowerId): Draft {
  let next = draft;
  for (;;) {
    const work = labor(seen, next, me);
    const over = [...RECIPE_IDS].reverse().find((id) => countOf(seen, next, me, { order: 'produce', of: id }) > 0 &&
      (work.asked > work.have || Object.keys(RECIPES[id].input).some((good) => leftOf(seen, next, me, good) < 0)));
    if (!over) return next;
    const line: Line = { order: 'produce', of: over };
    next = withCount(seen, next, me, line, countOf(seen, next, me, line) - 1);
  }
}

/** Черновик, где рецепту поставлено `n`. Движок отклоняет план целиком, поэтому лишнее у остальных рецептов снимается, с последнего. */
export function withMade(seen: Game, draft: Draft, me: PowerId, id: RecipeId, n: number): Draft {
  let next = withCount(seen, draft, me, { order: 'produce', of: id }, n);
  const others = (Object.keys(RECIPES) as RecipeId[]).filter((other) => other !== id).reverse();
  const plan = (): boolean => check(seen, orderWith(seen, next, me, { order: 'produce', of: id }, n)).ok;
  while (!plan()) {
    const work = labor(seen, next, me);
    const extra = others.find((other) => countOf(seen, next, me, { order: 'produce', of: other }) > 0 && (work.asked > work.have || Object.keys(RECIPES[other].input).some((good) => leftOf(seen, next, me, good) < 0)));
    if (!extra) break;
    const line: Line = { order: 'produce', of: extra };
    next = withCount(seen, next, me, line, countOf(seen, next, me, line) - 1);
  }
  return next;
}
