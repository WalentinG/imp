// Науки: предшественники, ярусы, цены и числа проектов. Источник: «Свод правил — наука», разделы 1–4.
// Проценты целые, чтобы деньги считались без дробей.

interface Row {
  readonly needs: readonly string[];
  /** У12: на сколько процентов больше становится вклад деньгами [Н]. */
  readonly boost?: number;
  /** У13: сколько мест для проектов добавляет [М]. */
  readonly slots?: number;
}

/** Порядок — как в разделе 4 свода. */
const TABLE = {
  landEnclosure: { needs: [] },
  seedDrill: { needs: ['landEnclosure'] },
  moldboardPlow: { needs: ['seedDrill'] },
  cropRotation: { needs: [] },
  animalHusbandry: { needs: ['cropRotation'] },
  cattleBreeding: { needs: ['animalHusbandry', 'university'] },
  sheepRanching: { needs: ['cropRotation'] },
  sheepBreeding: { needs: ['sheepRanching', 'university'] },
  spinningJenny: { needs: ['sheepBreeding', 'industrialMachinery'] },
  sawMill: { needs: [] },
  windSawMill: { needs: ['sawMill'] },
  circularSaw: { needs: ['windSawMill', 'university'] },
  mineEngineering: { needs: [] },
  ironMining: { needs: ['mineEngineering'] },
  steamInMining: { needs: ['ironMining'] },
  industrialIronMining: { needs: ['industrialFunding', 'steamInMining'] },
  copperTinMining: { needs: ['mineEngineering'] },
  largeCopperTinMines: { needs: ['copperTinMining'] },
  efficientExtraction: { needs: ['largeCoalMines', 'largeCopperTinMines'] },
  coalMining: { needs: ['mineEngineering'] },
  squareSetTimbering: { needs: ['coalMining'] },
  largeCoalMines: { needs: ['squareSetTimbering', 'steamInMining'] },
  crucibleProcess: { needs: ['squareSetTimbering', 'steamInMining'] },
  cottonWeaving: { needs: [] },
  sugarRefining: { needs: [] },
  cigarProduction: { needs: [] },
  hatProduction: { needs: [] },
  apprenticeWorkers: { needs: ['landEnclosure', 'sugarRefining'] },
  trainedJourneymen: { needs: ['cigarProduction', 'printingPress'] },
  masterArtisans: { needs: ['trainedJourneymen', 'university', 'hatProduction'] },
  roadConstruction: { needs: ['sawMill', 'landEnclosure', 'ironMining'] },
  merchantCompanies: { needs: [] },
  tradeFairs: { needs: ['merchantCompanies', 'sugarRefining'] },
  moneyLending: { needs: ['landEnclosure'] },
  banking: { needs: ['masterArtisans', 'tradeFairs'] },
  printingPress: { needs: ['sawMill'], boost: 25 },
  university: { needs: ['moneyLending', 'apprenticeWorkers', 'printingPress'], slots: 1 },
  industrialMachinery: { needs: ['trainedJourneymen', 'steamInMining', 'university'] },
  industrialFunding: { needs: ['industrialMachinery', 'crucibleProcess'], boost: 25 },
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
}

/** У4: долларов за ярус [Н]. */
const TIER_PRICE = 200;

// Здесь же tsc проверяет, что все предшественники есть в таблице.
const ROWS: Readonly<Record<TechId, Row & { readonly needs: readonly TechId[] }>> = TABLE;
const tierOf = (id: TechId): number => 1 + Math.max(0, ...ROWS[id].needs.map(tierOf));

export const TECHS = Object.freeze(
  Object.fromEntries(
    TECH_IDS.map((id) => {
      const { needs, boost = 0, slots = 0 } = ROWS[id];
      const tier = tierOf(id);
      return [id, Object.freeze({ needs, tier, price: TIER_PRICE * tier, boost, slots })];
    }),
  ),
) as Readonly<Record<TechId, Tech>>;

/** У2: проектов одновременно [М]. */
export const PROJECTS = 3;
/** У5: сколько процентов цены можно вложить в проект за ход [Н]. */
export const MAX_PAYMENT = 20;
/** У9: сколько процентов цены за ход даёт каждая держава, которая науку уже знает [Н]. */
export const FOREIGN_KNOWLEDGE = 1;
