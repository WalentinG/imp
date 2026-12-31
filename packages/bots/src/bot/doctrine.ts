// Наука под стратегию (Ъ156): у каждого плана партии — своя короткая цепочка целей: рост, первое оружие, главный удар, поздняя игра. Имён стран здесь нет (Ъ8).
import { TECHS, type TechId } from '@imp/rules/content';

/** Цепочка плана: четыре ступени, внутри ступени цели равны. Предшественников не пишут: бот учит их сам. */
export type Doctrine = readonly (readonly TechId[])[];

/** Насколько нужна цель первой, второй, третьей и четвёртой ступени. */
export const STEP_WORTH: readonly number[] = [18, 14, 10, 6];

export const DOCTRINES = {
  /** Натиск: алебардщики и пушка против форта, потом пехота со сталью. */
  rush: [['improvedIronWeapons', 'roadConstruction'], ['siegeEngineering', 'weaponCraftsmanship'], ['bayonet', 'printingPress'], ['heavyArtillery', 'explosives', 'needleGun']],
  /** Хищник: пушки и мушкеты на малые страны, сталь на держав. */
  hunter: [['roadConstruction', 'siegeEngineering'], ['weaponCraftsmanship', 'printingPress'], ['university', 'heavyArtillery'], ['artilleryTactics', 'bayonet', 'explosives']],
  /** Морской душитель: шлюп и галеон, каперство, потом фрегат и большие трюмы. */
  choker: [['navigation', 'convoying'], ['privateeringCompanies', 'roadConstruction'], ['advancedHullDesign', 'largeHulls'], ['siegeEngineering', 'bayonet', 'modernMilitaryFunding']],
  /** Колонизатор: купцы и товары Нового Света, обученные рабочие, трюмы. */
  settler: [['merchantCompanies', 'apprenticeWorkers'], ['roadConstruction', 'preciousStones', 'preciousMetals', 'cigarProduction'], ['trainedJourneymen', 'cottonWeaving', 'largeHulls', 'tradeFairs'], ['masterArtisans', 'metalsExtraction', 'largeStones', 'weaponCraftsmanship']],
  /** Собиратель: посольства, печать, чиновники, потом присоединение держав. */
  suitor: [['diplomaticExpertise', 'printingPress'], ['moneyLending', 'roadConstruction'], ['propaganda', 'apprenticeWorkers'], ['university', 'empireBuilding', 'improvedIronWeapons']],
  /** Тихий рывок: хозяйство и университет, потом разом лучшие полки. */
  sprint: [['printingPress', 'roadConstruction'], ['university', 'apprenticeWorkers'], ['bayonet', 'heavyArtillery'], ['artilleryTactics', 'explosives', 'needleGun']],
  /** Без плана: понемногу всего, как играл бот версии 2. */
  plain: [['roadConstruction', 'landEnclosure', 'mineEngineering'], ['siegeEngineering', 'printingPress'], ['horseArtillery', 'bayonet', 'weaponCraftsmanship'], ['artilleryTactics', 'explosives', 'diplomaticExpertise', 'empireBuilding']],
} as const satisfies Record<string, Doctrine>;
export type DoctrineName = keyof typeof DOCTRINES;

/** Цели цепочки и вес каждой. */
export const goalsOf = (name: DoctrineName): (readonly [TechId, number])[] => DOCTRINES[name].flatMap((step, i) => step.map((id) => [id, STEP_WORTH[i]!] as const));

/** Такая наука стоит денег и небогатому: быстрее идут остальные, растёт труд, больше полков в бою. */
export const KEEN = 3;

/** Чего стоит наука любому, у кого ей найдётся дело: по тому, что она открывает (строка таблицы наук). Ступень плана не мельче этого. */
export function plainWorth(id: TechId): number {
  const t = TECHS[id];
  if (t.boost || t.slots) return 3;
  if (t.training || t.battleLimit) return 4;
  if (t.cheapAttacks || t.recipe || t.roads) return 2;
  return 1;
}
