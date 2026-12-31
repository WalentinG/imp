// Чужая высадка на карте: у берега якорь с флагом хозяина кораблей; к своей области игрока в военном режиме — ещё и красная стрела пунктиром: оттуда нападут в конце хода.
import { flagOf } from './battleMarks.ts';
import { arrow } from './moveArrows.ts';
import { around, type Point } from './forceOrders.ts';
import type { Landing } from './landings.ts';
import { ANCHOR, flagpole } from './mapThings.ts';

/** Слой в координатах клетки `s`; `left` — левый край клетки; `raids` — рисовать ли стрелу, якорь есть всегда. */
export function drawLandings(landings: readonly Landing[], s: number, left: (x: number, y: number) => number, round = 0, raids = true): string {
  const k = s / 40;
  return landings.map(({ foe, mine, at, town }) => {
    const [x, y] = [left(at.x, at.y) + s / 2, (at.y + 0.5) * s];
    const raid = raids && mine && town ? arrow([x, y], [left(around(town.x, at.x, round), town.y) + s / 2, (town.y + 0.5) * s], k, '#c22d1f', true) : '';
    return `${raid}<g class="app-landing${mine ? ' hit' : ''}" transform="translate(${x} ${y + 10 * k}) scale(${0.8 * k})">${ANCHOR}${flagpole(flagOf(foe), 9, 1)}</g>`;
  }).join('');
}

/** Свои корабли на высадке: якорь у берега, видно сразу после приказа. */
export const drawMoored = (spots: readonly Point[], s: number, left: (x: number, y: number) => number): string =>
  spots.map(({ x, y }) => `<g class="app-landing own" transform="translate(${left(x, y) + s / 2} ${(y + 0.5) * s + s / 4}) scale(${s / 50})">${ANCHOR}</g>`).join('');
