// Наука: правила У1–У14 свода «Наука».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, type TechId } from '../src/content/index.ts';

test('таблица наук: 39 штук, предшественники существуют, кругов нет, ярусы как в разделе 4 свода', () => {
  assert.equal(TECH_IDS.length, 39);
  // Предшественник всегда ярусом ниже: значит, кругов нет.
  for (const id of TECH_IDS) for (const need of TECHS[id].needs) assert.ok(TECHS[need].tier < TECHS[id].tier, `${need} → ${id}`);
  const tiers: Record<number, TechId[]> = {
    1: ['landEnclosure', 'cropRotation', 'sawMill', 'mineEngineering', 'cottonWeaving', 'sugarRefining', 'cigarProduction', 'hatProduction', 'merchantCompanies'],
    2: ['seedDrill', 'animalHusbandry', 'sheepRanching', 'windSawMill', 'ironMining', 'copperTinMining', 'coalMining', 'apprenticeWorkers', 'tradeFairs', 'moneyLending', 'printingPress'],
    3: ['moldboardPlow', 'steamInMining', 'largeCopperTinMines', 'squareSetTimbering', 'trainedJourneymen', 'roadConstruction', 'university'],
    4: ['cattleBreeding', 'sheepBreeding', 'circularSaw', 'largeCoalMines', 'crucibleProcess', 'masterArtisans', 'industrialMachinery'],
    5: ['spinningJenny', 'efficientExtraction', 'banking', 'industrialFunding'],
    6: ['industrialIronMining'],
  };
  for (const [tier, ids] of Object.entries(tiers)) assert.deepEqual(TECH_IDS.filter((id) => TECHS[id].tier === Number(tier)), ids, `ярус ${tier}`);
});

test('У4: цена — $200 за ярус; ярус на 1 больше самого высокого из предшественников', () => {
  assert.deepEqual([TECHS.sawMill.tier, TECHS.sawMill.price], [1, 200]);
  assert.deepEqual([TECHS.cattleBreeding.tier, TECHS.cattleBreeding.price], [4, 800]); // животноводство — 2, университет — 3
  assert.deepEqual([TECHS.industrialIronMining.tier, TECHS.industrialIronMining.price], [6, 1200]);
  assert.equal(TECH_IDS.reduce((sum, id) => sum + TECHS[id].price, 0), 21_200);
});
