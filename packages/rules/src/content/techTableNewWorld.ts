// Двадцать наук Нового Света: уровни его клеток (Й48). Источник: «Свод правил — новый свет», раздел 8; порядок — оттуда же. На карте без Нового Света этих наук нет (Й47).

import type { TechRow } from './techRow.ts';

export const NEW_WORLD_TABLE = {
  cottonPlanting: { needs: [], found: ['cotton'], levels: { cotton: 2 } },
  largeCotton: { needs: ['cottonPlanting'], levels: { cotton: 3 } },
  cottonGin: { needs: ['largeCotton', 'trainedJourneymen'], levels: { cotton: 4 } },
  sugarPlanting: { needs: [], found: ['sugarCane'], levels: { sugarCane: 2 } },
  largeSugar: { needs: ['sugarPlanting'], levels: { sugarCane: 3 } },
  sugarIndustry: { needs: ['largeSugar'], levels: { sugarCane: 4 } },
  tobaccoPlanting: { needs: [], found: ['tobacco'], levels: { tobacco: 2 } },
  largeTobacco: { needs: ['tobaccoPlanting', 'seedDrill'], levels: { tobacco: 3 } },
  tobaccoIndustry: { needs: ['largeTobacco', 'earlySteamEngine'], levels: { tobacco: 4 } },
  furTrapping: { needs: [], found: ['furs'], levels: { furs: 2 } }, // меха 3 — «речные пароходы» (Й49)
  excessiveTrapping: { needs: ['laterSteamEngine', 'riverboats'], levels: { furs: 4 } },
  improvedSeaRoutes: { needs: [], found: ['spices'], levels: { spices: 2 } },
  largeSpices: { needs: ['seedDrill', 'improvedSeaRoutes'], levels: { spices: 3 } },
  foodPreservation: { needs: ['largeSpices'], levels: { spices: 4 } },
  preciousMetals: { needs: ['mineEngineering'], found: ['silver', 'gold'], levels: { silver: 2, gold: 2 } },
  metalsExtraction: { needs: ['preciousMetals', 'university'], levels: { silver: 3, gold: 3 } },
  amalgamation: { needs: ['metalsExtraction', 'dynamite'], levels: { silver: 4, gold: 4 } },
  preciousStones: { needs: [], found: ['gems', 'diamonds'], levels: { gems: 2, diamonds: 2 } },
  largeStones: { needs: ['preciousStones', 'university'], levels: { gems: 3, diamonds: 3 } },
  geologicalProspecting: { needs: ['largeStones', 'dynamite'], levels: { gems: 4, diamonds: 4 } },
} as const satisfies Readonly<Record<string, TechRow>>;
