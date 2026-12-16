// Карта части 7ж: держава с тремя областями, за ней малая страна с двумя, и так шесть раз в ряд, с сухими границами
// («Свод правил — договоры», раздел 12). Всего 30 областей, для победы нужно 16; «дипломатический опыт» известен всем.
import { createGame, type Game, type Grid } from '../src/index.ts';
import { SELLERS, isthmuses } from './border.ts';
import { PORTUGAL } from './helpers.ts';
import { SIX, rowOf, type Copy } from './six.ts';
import { BUYERS, LANDS, landCopy, threeFrom } from './twelve.ts';

/** Области державы i — 5i + 1 (север), 5i + 2 (восток), 5i + 3 (столица); страны i — 5i + 4 (восток), 5i + 5 (остальное со столицей). */
const first = (i: number): number => 5 * i + 1;
/** Страна: восток с Алексом и всё остальное с Лиссабоном, город севера не нужен. */
const minorCopy = (one: Grid, from: number): Copy => ({ province: (old) => from + (old === 3 ? 0 : 1), towns: one.towns!.filter((t) => t.province !== 2) });

export const neighboursGrid = (one: Grid = PORTUGAL): Grid =>
  isthmuses(rowOf(one, SIX.flatMap((_, i) => [landCopy(one, first(i)), minorCopy(one, first(i) + 3)])), one, (copy) => first(Math.floor(copy / 2)) + (copy % 2 ? 3 : 1));

export const neighbours = (seed = 1): Game =>
  createGame(neighboursGrid(), {
    powers: SIX,
    modules: {
      politics: {
        powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: threeFrom(first(i)) }])),
        minors: Object.fromEntries(LANDS.map((m, i) => [m, { provinces: [first(i) + 3, first(i) + 4] }])),
      },
      trade: { minors: [...SELLERS, ...BUYERS] },
      technology: { known: ['diplomaticExpertise'] },
    },
  }, seed);
