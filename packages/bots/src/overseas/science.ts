// Науки по списку желаний: начатое бот держит, свободные места занимает первыми доступными; остальное — от дешёвых к дорогим.
import type { Game, Order, PowerId } from '@imp/rules';
import { MAX_PAYMENT, TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { placesOf, type ResearchPlan } from '@imp/rules/modules/technology';
import { tec } from '../first/parts.ts';
import { RESERVE, accepted, money } from './common.ts';

const payment = (id: TechId): number => (TECHS[id].price * MAX_PAYMENT) / 100;

/** Наука и всё, что ей предшествует и ещё не известно. */
function chain(known: readonly TechId[], id: TechId): TechId[] {
  return known.includes(id) ? [] : [...TECHS[id].needs.flatMap((need) => chain(known, need)), id];
}

export function study(game: Game, power: PowerId, wish: readonly TechId[]): Order[] {
  const { known, plan } = tec(game)[power]!;
  const begun = TECH_IDS.filter((id) => id in plan);
  // Закрытую науку (нет предшественника, товар Нового Света не найден) проверка не пустит даже с нулём.
  const open = (id: TechId): boolean => !known.includes(id) && !begun.includes(id) && accepted(game, { power, order: 'research', plan: { [id]: 0 } });
  const rest = [...TECH_IDS].sort((a, b) => TECHS[a].price - TECHS[b].price);
  const room = placesOf(known) - begun.length;
  const fresh = room > 0 ? [...new Set([...wish.flatMap((id) => chain(known, id)), ...rest])].filter(open).slice(0, room) : [];
  const next: ResearchPlan = {};
  let purse = money(game, power) - RESERVE / 2;
  for (const id of [...begun, ...fresh]) {
    next[id] = purse >= payment(id) ? payment(id) : 0;
    purse -= next[id]!;
  }
  return fresh.length || begun.some((id) => next[id] !== plan[id]) ? [{ power, order: 'research', plan: next }] : [];
}
