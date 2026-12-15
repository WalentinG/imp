// Как боты в тестах выбирают науки: начатое держат, свободные места занимают самыми дешёвыми доступными.
import { MAX_PAYMENT, TECHS, TECH_IDS } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import type { ResearchPlan } from '../src/modules/technology/api.ts';
import { placesOf } from '../src/modules/technology/progress.ts';
import { bot } from './bot.ts';
import { research, sci, shelf } from './helpers.ts';

/** Вкладывает во все проекты, сколько можно, или ноль. Приказа нет, если план прежний. */
export function study(game: Game, power: PowerId, paying: boolean): Order[] {
  const { known, plan } = sci(game, power);
  const begun = TECH_IDS.filter((id) => id in plan);
  const fresh = TECH_IDS.filter((id) => !known.includes(id) && !(id in plan) && TECHS[id].needs.every((need) => known.includes(need)))
    .sort((a, b) => TECHS[a].price - TECHS[b].price)
    .slice(0, placesOf(known) - begun.length);
  const next: ResearchPlan = { ...plan };
  for (const id of [...begun, ...fresh]) next[id] = paying ? (TECHS[id].price * MAX_PAYMENT) / 100 : 0;
  return fresh.length || begun.some((id) => next[id] !== plan[id]) ? [research(next, power)] : [];
}

/** Казна, при которой учёный бот перестаёт платить за науку; проекты при этом держит. */
const RESERVE = 1000;

/** Учёный бот: приказы прежнего бота и наука, пока в казне больше $1000. */
export const scholarBot = (game: Game, power: PowerId): Order[] => [...bot(game, power), ...study(game, power, shelf(game, power).money > RESERVE)];
