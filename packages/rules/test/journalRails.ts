// Партия путейца: дорога до Порту, лес вокруг неё, улучшение города, рельсы. Печать: npm run journal:rails.
import { pathToFileURL } from 'node:url';
import type { Game, Order } from '../src/index.ts';
import { BUILDER, ENGINEER, RAILMAN, cmd, research, rolling, solo } from './helpers.ts';
import { playScript } from './journal.ts';

const BUILDER2 = 'portugal-builder-2';
const BUILDER3 = 'portugal-builder-3';
const hire = (kind: string): Order => ({ power: 'portugal', order: 'hire', kind });
const improve = [BUILDER, BUILDER2, BUILDER3].map((id) => cmd('improve', id));

/** Приказы по ходам. Лес: (4,2), (4,1) и (5,2); город — Порту (5,1). */
export const SCRIPT: Readonly<Record<number, Order[]>> = {
  1: [cmd('move', ENGINEER, 4, 3), cmd('move', BUILDER, 4, 2), hire('builder'), hire('builder'), hire('railBuilder')],
  2: [cmd('road', ENGINEER, 5, 2), cmd('improve', BUILDER), cmd('move', BUILDER2, 4, 1), cmd('move', BUILDER3, 5, 2)], // инженер встаёт к строителю на (5,2) (Г20а)
  3: [cmd('move', ENGINEER, 4, 3), cmd('improve', BUILDER2), cmd('improve', BUILDER3)], // назад по готовой дороге
  4: [cmd('road', ENGINEER, 4, 4)],
  5: [cmd('move', ENGINEER, 5, 1)],
  6: [cmd('road', ENGINEER, 5, 2)],
  7: [cmd('move', ENGINEER, 4, 4), cmd('move', BUILDER3, 5, 1)],
  8: [cmd('town', BUILDER3)],
  10: [research({ roadConstruction: 60 })], // до неё дороги простые
  11: [cmd('move', BUILDER3, 5, 2)],
  12: improve, // лес 2
  14: improve, // лес 3
  17: improve, // лес 4
  21: [cmd('move', RAILMAN, 4, 3), cmd('move', BUILDER3, 5, 3)], // освобождает путейцу (5,2)
  22: [cmd('rail', RAILMAN, 5, 2)], // одного среднего участка хватает на весь лес
  23: [cmd('rail', RAILMAN, 5, 1)],
  24: [cmd('move', RAILMAN, 4, 3)],
  25: [cmd('rail', RAILMAN, 4, 4)],
};
export const TURNS = 28;

/** Всё нужное известно с начала, кроме «строительства дорог»: его открывают в партии, чтобы показать простую дорогу. */
export const railGame = (): Game =>
  rolling(solo({
    technology: { known: ['sawMill', 'windSawMill', 'circularSaw', 'landEnclosure', 'ironMining', 'nationalBureaucracy', 'earlySteamEngine'] },
    stock: { start: { lumber: 101, castIron: 98, steel: 3, paper: 9, grain: 8, money: 2100 } },
  }), 6);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(playScript(railGame(), 1, TURNS, SCRIPT).text);
