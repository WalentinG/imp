// Что другие модули видят у technology: что держава знает и изучает и что ей открыто (У15–У22, Ж1, Ж3, Ж8, Г27, У23, У25, А3, Щ49, У27, У29, Й49).
// Имён наук здесь и в других модулях нет: что даёт наука, записано в её строке таблицы.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { BATTLE_LIMIT, CARRY, GUNS, MAX_BIDS, START_FORT, TECHS, TECH_IDS, levelWithoutScience, type Good, type GunKind, type RecipeId, type RegimentKind, type ShipKind, type Tech, type TechId, type WorkerLevel } from '../../content/index.ts';

/** Места (У2, У13), цена для отставшего (У30) и числа проекта (У8, У9, У12, У31). */
export { placesOf, priceOf, projectOf, type Project, type TechPrice } from './progress.ts';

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
  /** У30: ход, на котором держава открыла науку; чего здесь нет — известно с начала партии. */
  since?: Partial<Record<TechId, number>>;
}
export type TechnologyState = Record<PowerId, Science>;

/** Данные события technology/advanced: проект не закончен, но вклад был. */
export interface Advanced {
  readonly power: PowerId;
  readonly tech: TechId;
  /** Сколько долларов списал склад (У31). */
  readonly paid: number;
  /** Вклад хода: деньги с прибавкой У12 и чужие знания У9. */
  readonly gain: number;
  /** Накоплено после хода. */
  readonly saved: number;
}

/** Данные события technology/learned. */
export interface Learned {
  readonly power: PowerId;
  readonly tech: TechId;
}

type State = DeepReadonly<TechnologyState>;
const learned = (state: State, power: PowerId): Tech[] => state[power]!.known.map((id) => TECHS[id]);

/** У15, У16: до какого уровня строитель державы поднимает клетку с этим товаром; предел местности — отдельно. */
export const levelCap = (state: State, power: PowerId, good: Good): number =>
  Math.max(levelWithoutScience(good), ...learned(state, power).map((tech) => tech.levels[good] ?? 0));

/** У17: открыт ли рецепт; тот, которого нет ни у одной науки, открыт всегда. */
export const recipeOpen = (state: State, power: PowerId, recipe: RecipeId): boolean =>
  !TECH_IDS.some((id) => TECHS[id].recipe === recipe) || learned(state, power).some((tech) => tech.recipe === recipe);

/** У18: можно ли учить рабочих на этот уровень. */
export const trainingOpen = (state: State, power: PowerId, level: WorkerLevel): boolean => learned(state, power).some((tech) => tech.training === level);

/** У19: уровень перевозки дорог державы, старых и новых. */
export const roadLevel = (state: State, power: PowerId): number => Math.max(CARRY.road, ...learned(state, power).map((tech) => tech.roads ?? 0));

/** Ж3: коды местности, по которой держава кладёт рельсы; пусто — путейца ещё не открыли (Ж1). */
export const railTerrain = (state: State, power: PowerId): string[] => learned(state, power).flatMap((tech) => tech.rails ?? []);

/** Ж8: можно ли улучшать города. */
export const townsOpen = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.towns);

/** Г27: до какого уровня держава поднимает форт. */
export const fortCap = (state: State, power: PowerId): number => Math.max(START_FORT, ...learned(state, power).map((tech) => tech.fort ?? 0));

/** У23: открыт ли вид полка; тот, которого нет ни у одной науки, открыт всегда. */
export const regimentOpen = (state: State, power: PowerId, kind: RegimentKind): boolean =>
  !TECH_IDS.some((id) => TECHS[id].regiment === kind) || learned(state, power).some((tech) => tech.regiment === kind);

/** Щ49: открыт ли вид корабля; каракка открыта сразу — у неё науки нет. */
export const shipOpen = (state: State, power: PowerId, kind: ShipKind): boolean =>
  !TECH_IDS.some((id) => TECHS[id].ship === kind) || learned(state, power).some((tech) => tech.ship === kind);

/** Щ50: улов кораблей державы в процентах обычного (Щ36). */
export const catchPercent = (state: State, power: PowerId): number => learned(state, power).reduce((sum, tech) => sum + (tech.catch ?? 0), 100);

/** У25: какие пушки стоят в фортах владельца области; у малой страны и в ничьей области (null) — королевские. */
export function gunsOf(state: State, owner: string | null): GunKind {
  const open = owner !== null && state[owner] ? learned(state, owner).map((tech) => tech.guns) : [];
  return (Object.keys(GUNS) as GunKind[]).filter((kind) => open.includes(kind)).at(-1) ?? 'royal';
}

/** А3: можно ли открывать посольства. */
export const embassiesOpen = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.embassies);

/** Ч29: вдвое ли дешевле атаки. */
export const cheapAttacks = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.cheapAttacks);

/** Ч47: сколько полков стороны бьётся в одном бою; у малой страны, племени и ничьей области (null) наук нет. */
export const battleLimit = (state: State, owner: string | null): number => Math.max(BATTLE_LIMIT, ...(owner !== null && state[owner] ? learned(state, owner) : []).map((tech) => tech.battleLimit ?? 0));

/** У27: вдвое ли меньше цена объявления войны. */
export const mildWars = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.mildWars);

/** У29: можно ли звать в империю другие державы. */
export const unionsOpen = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.unions);

/** Науки без открытых в этот ход: сводка идёт после фазы `research`, а новая наука действует со следующего хода. */
export const scienceAtStart = (state: State, events: readonly GameEvent[]): State => {
  const fresh = events.filter((e) => e.type === 'technology/learned').map((e) => e.data as Learned);
  return Object.fromEntries(Object.entries(state).map(([power, own]) => [power, { ...own, known: own.known.filter((id) => !fresh.some((l) => l.power === power && l.tech === id)) }]));
};

/** Й20, Й49: можно ли нанимать купцов. */
export const merchantsOpen = (state: State, power: PowerId): boolean => learned(state, power).some((tech) => tech.merchants);

/** У20: на сколько разных товаров держава подаёт заявки за ход. */
export const bidLimit = (state: State, power: PowerId): number => Math.max(MAX_BIDS, ...learned(state, power).map((tech) => tech.bids ?? 0));

/** У21: предел долга в процентах среднего дохода. */
export const creditPercent = (state: State, power: PowerId): number => learned(state, power).reduce((sum, tech) => sum + tech.credit, 100);

/** У22: на сколько пунктов проценты меньше ставки державы. */
export const rateDiscount = (state: State, power: PowerId): number => learned(state, power).reduce((sum, tech) => sum + tech.discount, 0);
