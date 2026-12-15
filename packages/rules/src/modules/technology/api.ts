// Что другие модули видят у technology: что держава знает и что изучает.

import type { PowerId } from '../../core/index.ts';
import type { TechId } from '../../content/index.ts';

export const TECHNOLOGY = 'technology';

/** Наука → сколько долларов вкладывать за ход; ноль — проект ждёт чужих знаний (У3). */
export type ResearchPlan = Partial<Record<TechId, number>>;

export interface Science {
  /** У11: открытые науки, в порядке открытия. */
  known: TechId[];
  /** У3: план держится, пока его не сменят. */
  plan: ResearchPlan;
  /** Накопленный вклад по проектам плана; чего нет — ноль. */
  saved: Partial<Record<TechId, number>>;
}
export type TechnologyState = Record<PowerId, Science>;
