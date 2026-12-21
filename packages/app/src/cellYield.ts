// Что даёт клетка и куда это идёт дальше — для иконок в карточке клетки: те же знаки, что на складе, в «Хозяйстве» и на рынке. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { DEPOSITS, FOODS, NEW_WORLD_DEPOSITS, RECIPES, REGIMENTS } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { civilians } from './cellInfo.ts';
import { word } from './words.ts';

/** Знак: имя иконки из `icons.ts`; `worker:<вид>` — картинка рабочего. */
export interface Use {
  readonly sign: string;
  readonly name: string;
  /** Куда ведёт касание: вкладка и место на ней (`data-good`); нет — значок только подсказывает. */
  readonly go?: Goal;
}

export interface Goal {
  readonly where: 'make' | 'buy';
  readonly good: string;
}

export interface Yield {
  /** Товар клетки; руда ещё не разведана — `null`. */
  readonly good: string | null;
  readonly level: number;
  readonly max: number;
  /** Не разведано: что тут может найтись. */
  readonly maybe: readonly string[];
  /** Куда товар идёт: что из него делают, кого кормит, кого снаряжает; ничего — продать. */
  readonly uses: readonly Use[];
}

/** Куда идёт товар. Порядок: изделия, еда, войска; без них — рынок. */
export function usesOf(good: string): Use[] {
  const made = [...new Set(Object.values(RECIPES).filter((r) => good in r.input).map((r) => r.output))].map((g) => ({ sign: g, name: word('good', g), go: { where: 'make' as const, good: g } }));
  const food = (FOODS as readonly string[]).includes(good) ? [{ sign: 'worker:peasant', name: 'еда рабочим', go: { where: 'make' as const, good: 'food' } }] : [];
  const arms = [...new Set(Object.values(REGIMENTS).filter((r) => good in r.cost).map((r) => r.arm))].map((arm) => ({ sign: `arm:${arm}`, name: 'войска' }));
  const all = [...made, ...food, ...arms.slice(0, 2)];
  return all.length ? all : [{ sign: 'money', name: 'продать на рынке', go: { where: 'buy' as const, good } }];
}

/** Что даёт клетка; ничего (равнина, вода, разведали — пусто) — `null`. */
export function yieldAt(seen: Game, me: PowerId, cell: Cell, level: number): Yield | null {
  const { terrain } = cell;
  if (!terrain || terrain.water || !terrain.resource || !terrain.maxLevel) return null;
  const base = { level, max: terrain.maxLevel };
  if (!terrain.needsSurvey) return { ...base, good: terrain.resource, maybe: [], uses: usesOf(terrain.resource) };
  const found = civilians(seen).surveys[me]?.[cell.id];
  if (found === null) return null;
  if (found) return { ...base, good: found, maybe: [], uses: usesOf(found) };
  const table = (newWorld(seen.state.settings).has(cell.province) ? NEW_WORLD_DEPOSITS : DEPOSITS)[cell.code];
  return { ...base, good: null, maybe: (table?.kinds ?? []).map(([ore]) => ore), uses: [] };
}
