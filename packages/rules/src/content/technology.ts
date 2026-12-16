// Науки: предшественники, ярусы, цены, числа проектов и что наука открывает. Источник: «Свод правил — наука», разделы 1–5; «Железные дороги и города», раздел 3; «Дипломатия», раздел 3; «Армия и бой», разделы 3 и 7; «Флот», раздел 8; «Договоры», раздел 7.
// Проценты целые, чтобы деньги считались без дробей.

import type { GunKind, RegimentKind } from './army.ts';
import type { Bundle, Good } from './goods.ts';
import type { RecipeId, WorkerLevel } from './industry.ts';
import type { ShipKind } from './navy.ts';

interface Row {
  readonly needs: readonly string[];
  /** У12: на сколько процентов больше становится вклад деньгами [Н]. */
  readonly boost?: number;
  /** У13: сколько мест для проектов добавляет [М]. */
  readonly slots?: number;
  /** У15: до какого уровня строитель поднимает клетку с этим товаром [М]. */
  readonly levels?: Bundle;
  /** У17: рецепт, который открывает наука [М]. */
  readonly recipe?: RecipeId;
  /** У18: уровень рабочих, на который она разрешает учить [М]. */
  readonly training?: WorkerLevel;
  /** У19: уровень перевозки всех дорог державы [М]. */
  readonly roads?: number;
  /** Ж3: коды местности, где наука разрешает рельсы [М]; с ними открывается и путеец (Ж1). */
  readonly rails?: readonly string[];
  /** Ж8: разрешает улучшать города [М]. */
  readonly towns?: true;
  /** Г27: до какого уровня инженер поднимает форт [М]. */
  readonly fort?: number;
  /** У23: вид полка, который открывает наука [М]. */
  readonly regiment?: RegimentKind;
  /** У25: пушки во всех фортах державы [М]. */
  readonly guns?: GunKind;
  /** Щ49: вид корабля, который открывает наука [М]. */
  readonly ship?: ShipKind;
  /** Щ50: на сколько процентов больше улов кораблей; [М], число [Н]. */
  readonly catch?: number;
  /** А3: разрешает посольства [М]. */
  readonly embassies?: true;
  /** У27: объявить войну вдвое дешевле [М]. */
  readonly mildWars?: true;
  /** У29: разрешает звать в империю другие державы [М]. */
  readonly unions?: true;
  /** У20: на сколько разных товаров можно подать заявки [М]. */
  readonly bids?: number;
  /** У21: на сколько процентов среднего дохода больше предел долга [Н]. */
  readonly credit?: number;
  /** У22: на сколько пунктов меньше проценты [Н]. */
  readonly discount?: number;
}

/** Порядок — как в разделе 4 свода «Наука», потом военные — как в разделе 7 свода «Армия и бой», потом три науки договоров — раздел 7 свода «Договоры», потом корабельные — как в разделе 8 свода «Флот». */
const TABLE = {
  landEnclosure: { needs: [], levels: { grain: 2 } },
  seedDrill: { needs: ['landEnclosure'], levels: { grain: 3 } },
  moldboardPlow: { needs: ['seedDrill'], levels: { grain: 4 } },
  cropRotation: { needs: [], levels: { meat: 2 } },
  animalHusbandry: { needs: ['cropRotation'], levels: { meat: 3 } },
  cattleBreeding: { needs: ['animalHusbandry', 'university'], levels: { meat: 4 } },
  sheepRanching: { needs: ['cropRotation'], levels: { wool: 2 } },
  sheepBreeding: { needs: ['sheepRanching', 'university'], levels: { wool: 3 } },
  spinningJenny: { needs: ['sheepBreeding', 'industrialMachinery'], levels: { wool: 4 } },
  sawMill: { needs: [], levels: { timber: 2 } },
  windSawMill: { needs: ['sawMill'], levels: { timber: 3 } },
  circularSaw: { needs: ['windSawMill', 'university'], levels: { timber: 4 } },
  mineEngineering: { needs: [], fort: 2 },
  ironMining: { needs: ['mineEngineering'], levels: { iron: 2 } },
  steamInMining: { needs: ['ironMining'], levels: { iron: 3 } },
  industrialIronMining: { needs: ['industrialFunding', 'steamInMining'], levels: { iron: 4 } },
  copperTinMining: { needs: ['mineEngineering'], levels: { copper: 2, tin: 2 } },
  largeCopperTinMines: { needs: ['copperTinMining'], levels: { copper: 3, tin: 3 } },
  efficientExtraction: { needs: ['largeCoalMines', 'largeCopperTinMines'], levels: { copper: 4, tin: 4 } },
  coalMining: { needs: ['mineEngineering'], levels: { coal: 1 } },
  squareSetTimbering: { needs: ['coalMining'], levels: { coal: 2 } },
  largeCoalMines: { needs: ['squareSetTimbering', 'steamInMining'], levels: { coal: 3 } },
  crucibleProcess: { needs: ['squareSetTimbering', 'steamInMining'], recipe: 'steel' },
  cottonWeaving: { needs: [], recipe: 'clothCotton' },
  sugarRefining: { needs: [], recipe: 'sugar' },
  cigarProduction: { needs: [], recipe: 'cigars' },
  hatProduction: { needs: [], recipe: 'hats' },
  apprenticeWorkers: { needs: ['landEnclosure', 'sugarRefining'], training: 'apprentice' },
  trainedJourneymen: { needs: ['cigarProduction', 'printingPress'], training: 'journeyman' },
  masterArtisans: { needs: ['trainedJourneymen', 'university', 'hatProduction'], training: 'master' },
  roadConstruction: { needs: ['sawMill', 'landEnclosure', 'ironMining'], roads: 2 },
  merchantCompanies: { needs: [] },
  tradeFairs: { needs: ['merchantCompanies', 'sugarRefining'], bids: 6 },
  moneyLending: { needs: ['landEnclosure'], credit: 25, discount: 2 },
  banking: { needs: ['masterArtisans', 'tradeFairs'], credit: 25, discount: 2 },
  printingPress: { needs: ['sawMill'], boost: 25 },
  university: { needs: ['moneyLending', 'apprenticeWorkers', 'printingPress'], slots: 1 },
  industrialMachinery: { needs: ['trainedJourneymen', 'steamInMining', 'university'] },
  industrialFunding: { needs: ['industrialMachinery', 'crucibleProcess'], boost: 25 },
  diplomaticExpertise: { needs: [], embassies: true },
  nationalBureaucracy: { needs: ['printingPress', 'moneyLending', 'diplomaticExpertise'], towns: true },
  earlySteamEngine: { needs: ['roadConstruction', 'squareSetTimbering', 'steamInMining'], rails: ['.', 'g', 'p', 'r', 's', 'F'] },
  laterSteamEngine: { needs: ['earlySteamEngine', 'crucibleProcess'], rails: ['h', 'b', 'w'] },
  // Военные науки и две, которые за ними стоят.
  organisedRegiments: { needs: ['landEnclosure'], regiment: 'lancers' },
  improvedInfantryTactics: { needs: ['organisedRegiments', 'printingPress'], regiment: 'calivermen' },
  improvedIronWeapons: { needs: ['organisedRegiments', 'ironMining'], regiment: 'halberdiers' },
  weaponCraftsmanship: { needs: ['organisedRegiments', 'copperTinMining'], regiment: 'musketeers' },
  recruitSteppeHorsemen: { needs: ['cropRotation'], regiment: 'cossacks' },
  improvedCavalryTactics: { needs: ['printingPress', 'animalHusbandry'], regiment: 'harquebusiers' },
  horseArtillery: { needs: ['animalHusbandry', 'copperTinMining'], regiment: 'horseArtillery' },
  siegeEngineering: { needs: ['printingPress', 'copperTinMining'], regiment: 'royalArtillery' },
  earlyRifles: { needs: ['improvedInfantryTactics', 'crucibleProcess'], regiment: 'skirmishers' },
  bayonet: { needs: ['improvedIronWeapons', 'crucibleProcess'], regiment: 'regulars' },
  explosives: { needs: ['weaponCraftsmanship', 'industrialMachinery'], regiment: 'grenadiers' },
  hussars: { needs: ['improvedCavalryTactics', 'recruitSteppeHorsemen'], regiment: 'hussars' },
  improvedCavalryWeapons: { needs: ['industrialMachinery', 'crucibleProcess', 'improvedCavalryTactics'], regiment: 'cuirassiers' },
  artilleryTactics: { needs: ['crucibleProcess', 'university', 'horseArtillery'], regiment: 'lightArtillery' },
  modernForts: { needs: ['siegeEngineering', 'university'], fort: 3 },
  heavyArtillery: { needs: ['modernForts', 'crucibleProcess'], regiment: 'heavyArtillery' },
  heavyEmplacedArtillery: { needs: ['roadConstruction', 'nationalBureaucracy', 'siegeEngineering'], guns: 'heavy' },
  emplacedSiegeGuns: { needs: ['heavyArtillery', 'heavyEmplacedArtillery'], guns: 'siege' },
  modernMilitaryFunding: { needs: ['banking', 'modernForts'] },
  longRangeRifles: { needs: ['earlyRifles', 'crucibleProcess'], regiment: 'sharpshooters' },
  needleGun: { needs: ['industrialFunding', 'bayonet', 'earlyRifles'], regiment: 'rifleInfantry' },
  eliteTraining: { needs: ['modernMilitaryFunding', 'needleGun', 'explosives'], regiment: 'guards' },
  scouting: { needs: ['hussars', 'earlyRifles'], regiment: 'scouts' },
  repeatingCarbines: { needs: ['industrialFunding', 'improvedCavalryWeapons'], regiment: 'carbineers' },
  fieldArtillery: { needs: ['artilleryTactics', 'modernMilitaryFunding'], regiment: 'fieldArtillery' },
  highGradeSteel: { needs: ['heavyArtillery', 'industrialFunding', 'modernMilitaryFunding'], regiment: 'siegeArtillery' },
  dynamite: { needs: ['laterSteamEngine', 'banking', 'explosives'], rails: ['M'] },
  safetyLamp: { needs: ['largeCoalMines', 'dynamite'], levels: { coal: 4 } },
  // Науки договоров. «Национализм» ничего не открывает сам (У28): по мануалу он поднимает предел полков в бою, а предела у нас нет.
  propaganda: { needs: ['nationalBureaucracy', 'university'], mildWars: true },
  nationalism: { needs: ['propaganda', 'masterArtisans', 'modernForts'] },
  empireBuilding: { needs: ['nationalism', 'banking'], unions: true },
  // Корабельные науки. «Каперские компании» ничего не открывают сами: их польза — улов, часть 8в. «Речные пароходы» без «промысла мехов» (Новый Свет, этап 9).
  superiorHullDesign: { needs: [], ship: 'fluyte' },
  navigation: { needs: ['superiorHullDesign'], ship: 'sloop' },
  convoying: { needs: ['merchantCompanies'], ship: 'galleon' },
  improvedSailDesign: { needs: ['windSawMill', 'superiorHullDesign'], ship: 'trader' },
  largeHulls: { needs: ['windSawMill', 'navigation', 'convoying'], ship: 'indiaman' },
  privateeringCompanies: { needs: ['navigation', 'diplomaticExpertise'], catch: 50 },
  advancedHullDesign: { needs: ['university', 'improvedSailDesign', 'privateeringCompanies'], ship: 'frigate' },
  shipOfTheLine: { needs: ['largeHulls', 'largeCopperTinMines'], ship: 'shipOfTheLine' },
  clipperShips: { needs: ['circularSaw', 'advancedHullDesign'], ship: 'clipper' },
  paddlewheels: { needs: ['advancedHullDesign', 'earlySteamEngine'], ship: 'raider' },
  riverboats: { needs: ['earlySteamEngine'] },
  merchantSteamships: { needs: ['paddlewheels', 'riverboats'], ship: 'steamship' },
  advancedIronWorking: { needs: ['shipOfTheLine', 'industrialFunding', 'paddlewheels'], ship: 'ironclad' },
} as const satisfies Readonly<Record<string, Row>>;

export type TechId = keyof typeof TABLE;
export const TECH_IDS = Object.freeze(Object.keys(TABLE)) as readonly TechId[];
export const isTech = (name: string): name is TechId => (TECH_IDS as readonly string[]).includes(name);

export interface Tech {
  readonly needs: readonly TechId[];
  /** У4: 1 без предшественников, иначе на 1 больше самого высокого из них. */
  readonly tier: number;
  /** У4: цена в долларах. */
  readonly price: number;
  readonly boost: number;
  readonly slots: number;
  readonly levels: Bundle;
  readonly recipe?: RecipeId;
  readonly training?: WorkerLevel;
  readonly roads?: number;
  readonly rails?: readonly string[];
  readonly towns?: true;
  readonly fort?: number;
  readonly regiment?: RegimentKind;
  readonly guns?: GunKind;
  readonly ship?: ShipKind;
  readonly catch?: number;
  readonly embassies?: true;
  readonly mildWars?: true;
  readonly unions?: true;
  readonly bids?: number;
  readonly credit: number;
  readonly discount: number;
}

/** У4: долларов за ярус [Н]. */
const TIER_PRICE = 200;

// Здесь же tsc проверяет, что все предшественники есть в таблице.
const ROWS: Readonly<Record<TechId, Row & { readonly needs: readonly TechId[] }>> = TABLE;
const tierOf = (id: TechId): number => 1 + Math.max(0, ...ROWS[id].needs.map(tierOf));

export const TECHS = Object.freeze(
  Object.fromEntries(
    TECH_IDS.map((id) => {
      const { needs, boost = 0, slots = 0, levels = {}, credit = 0, discount = 0, ...opens } = ROWS[id];
      const tier = tierOf(id);
      return [id, Object.freeze({ ...opens, needs, tier, price: TIER_PRICE * tier, boost, slots, levels: Object.freeze(levels), credit, discount })];
    }),
  ),
) as Readonly<Record<TechId, Tech>>;

/** У2: проектов одновременно [М]. */
export const PROJECTS = 3;
/** У5: сколько процентов цены можно вложить в проект за ход [Н]. */
export const MAX_PAYMENT = 20;
/** У9: сколько процентов цены за ход даёт каждая держава, которая науку уже знает [Н]. */
export const FOREIGN_KNOWLEDGE = 1;

/** У15, У16: предел уровня без наук — 1, а уголь не строится вовсе [М]. */
export const levelWithoutScience = (good: Good): number => (good === 'coal' ? 0 : 1);
