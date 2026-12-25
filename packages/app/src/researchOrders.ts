// Приказ `research` в черновике: план науки целиком, один на державу. DOM здесь нет.
// Без приказа действует план, который помнит движок (У3); план, равный ему, приказа не требует.
import { nextYear, type Game, type Order, type PowerId, type Verdict } from '@imp/rules';
import { MAX_PAYMENT, TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { TECHNOLOGY, type ResearchPlan, type Science, type TechnologyState } from '@imp/rules/modules/technology';
import { check, type Draft } from './draft.ts';
import { projectOf } from './scienceSum.ts';

type Table = Readonly<Record<string, number>>;

export const science = (seen: Game, me: PowerId): Science => (seen.state.modules[TECHNOLOGY] as TechnologyState)[me]!;

/** Год хода `turn`. */
export const yearOf = (seen: Game, turn: number): number => Array.from({ length: turn - 1 }).reduce<number>(nextYear, seen.state.settings.startYear);

const given = (draft: Draft, me: PowerId): Order | undefined => draft.find((o) => o.power === me && o.order === 'research');
/** Ноль в плане науки значим, поэтому сравниваются и сами ключи. */
const same = (a: Table, b: Table): boolean => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((key) => a[key] === b[key]);

/** Вклады старого сохранения бывают больше предела У5 — урезаются, иначе движок не примет новый приказ. */
const capped = (plan: ResearchPlan): ResearchPlan => Object.fromEntries((Object.entries(plan) as [TechId, number][]).map(([id, money]) => [id, Math.min(money, mostOf(id))]));

/** План науки на этот ход: из черновика, а без приказа — тот, что помнит движок. */
export const researchPlanOf = (seen: Game, draft: Draft, me: PowerId): ResearchPlan => capped((given(draft, me)?.plan ?? science(seen, me).plan) as ResearchPlan);

/** Сколько спишут за каждый проект плана: не больше, чем нужно для верного открытия (У31). */
export const studyBill = (seen: Game, draft: Draft, me: PowerId): [TechId, number][] =>
  (Object.entries(researchPlanOf(seen, draft, me)) as [TechId, number][]).map(([id, money]) => [id, projectOf(seen, me, id, money).pay]);
export const studyCost = (seen: Game, draft: Draft, me: PowerId): number => studyBill(seen, draft, me).reduce((sum, [, n]) => sum + n, 0);

/** Шаг вклада и самый большой вклад за ход: сороковая и десятая часть полной цены (У5). */
export const stepOf = (tech: TechId): number => TECHS[tech].price / 40;
export const mostOf = (tech: TechId): number => (TECHS[tech].price * MAX_PAYMENT) / 100;

/** Приказ, каким он станет: `money` — вклад за ход, `null` — проект снят. Ноль — проект ждёт чужих знаний. */
export function researchWith(seen: Game, draft: Draft, me: PowerId, tech: TechId, money: number | null): Order {
  const { [tech]: _, ...rest } = researchPlanOf(seen, draft, me);
  return { power: me, order: 'research', plan: money === null ? rest : { ...rest, [tech]: money } };
}

/** Черновик с новым планом: прежний приказ `research` уходит. */
export function withResearch(seen: Game, draft: Draft, me: PowerId, tech: TechId, money: number | null): Draft {
  const rest = draft.filter((o) => !(o.power === me && o.order === 'research'));
  const next = researchWith(seen, draft, me, tech, money);
  return same(next.plan as Table, science(seen, me).plan as Table) ? rest : [...rest, next];
}

export const checkResearch = (seen: Game, draft: Draft, me: PowerId, tech: TechId, money: number): Verdict => check(seen, researchWith(seen, draft, me, tech, money));

/** С каким вкладом начать проект: самый большой, на который хватает денег, шагами вниз до нуля; `reason` — почему нельзя вовсе. */
export function startOf(seen: Game, draft: Draft, me: PowerId, tech: TechId): { money: number } | { reason: string } {
  for (let money = mostOf(tech); money >= 0; money -= stepOf(tech)) if (checkResearch(seen, draft, me, tech, money).ok) return { money };
  const verdict = checkResearch(seen, draft, me, tech, 0);
  return verdict.ok ? { money: 0 } : { reason: verdict.reason };
}

/** Науки, которые можно изучать уже сейчас: проверка плана из одной этой науки. Наук из плана здесь нет. */
export function openTechs(seen: Game, draft: Draft, me: PowerId): TechId[] {
  const plan = researchPlanOf(seen, draft, me);
  return TECH_IDS.filter((id) => !(id in plan) && check(seen, { power: me, order: 'research', plan: { [id]: 0 } }).ok);
}
