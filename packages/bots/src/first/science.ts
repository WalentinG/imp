// Какие науки учить: начатое бот держит, свободные места занимает самыми дешёвыми доступными из своего списка.
import type { Game, Order, PowerId } from '@imp/rules';
import { MAX_PAYMENT, TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { placesOf, type ResearchPlan } from '@imp/rules/modules/technology';
import { overland, powersOf, homeOf, shelf, tec } from './parts.ts';

/** Казна, ниже которой бот не платит за науку, не покупает впрок и не открывает представительств. */
export const RESERVE = 1000;

/** Невоенные науки: военные стоят в таблице после них. */
const CIVIL = TECH_IDS.slice(0, TECH_IDS.indexOf('organisedRegiments'));
/** От дешёвых к дорогим; при равной цене раньше три военные, с которых начинается армия с пушками. */
const LAND: readonly TechId[] = [...(['organisedRegiments', 'horseArtillery', 'improvedIronWeapons'] as const), ...CIVIL].sort((a, b) => TECHS[a].price - TECHS[b].price);
/** Кому плыть, тому раньше всего шлюп. */
const SEA: readonly TechId[] = [...new Set<TechId>(['superiorHullDesign', 'navigation', ...LAND])];

/** Есть ли держава, до которой по суше не дойти: тогда нужен флот. */
export function seaward(game: Game, power: PowerId): boolean {
  const land = overland(game, power);
  return powersOf(game).some((p) => !land.has(homeOf(game, p)));
}

/** Вкладывает во все проекты, сколько можно, или ноль, когда казна мала. Приказа нет, если план прежний. */
export function study(game: Game, power: PowerId): Order[] {
  const { known, plan } = tec(game)[power]!;
  const paying = shelf(game, power).money > RESERVE;
  const begun = TECH_IDS.filter((id) => id in plan);
  const fresh = (seaward(game, power) ? SEA : LAND)
    .filter((id) => !known.includes(id) && !(id in plan) && TECHS[id].needs.every((need) => known.includes(need)))
    .slice(0, Math.max(0, placesOf(known) - begun.length));
  const next: ResearchPlan = { ...plan };
  for (const id of [...begun, ...fresh]) next[id] = paying ? (TECHS[id].price * MAX_PAYMENT) / 100 : 0;
  return fresh.length || begun.some((id) => next[id] !== plan[id]) ? [{ power, order: 'research', plan: next }] : [];
}
