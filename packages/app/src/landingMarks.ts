// Высадка на карте: от носа корабля идёт канат к брошенному якорю, у чужого рядом флаг хозяина. К своей области игрока в военном режиме — ещё и красная стрела пунктиром: оттуда нападут в конце хода.
import type { Chosen, Foot } from './atlas.ts';
import { flagOf } from './battleMarks.ts';
import { arrow } from './moveArrows.ts';
import { around } from './forceOrders.ts';
import type { Landing } from './landings.ts';
import { ANCHOR, cable, flagpole } from './mapThings.ts';

type Left = (x: number, y: number) => number;
type FootOf = (at: Chosen) => Foot | null;

/** Якорь у носа корабля; издали и у невидимого корабля носа нет — тогда посреди клетки и без каната. */
function dropped(ship: Chosen, s: number, left: Left, footOf: FootOf, name: string, flag = ''): string {
  const k = s / 40;
  const { bow, drop } = footOf(ship) ?? {};
  const [x, y] = drop ? [drop.x * s, drop.y * s] : [left(ship.x, ship.y) + s / 2, (ship.y + 0.5) * s];
  return `<g class="app-landing${name}">${bow && drop ? cable([bow.x * s, bow.y * s], [x, y], k) : ''}<g transform="translate(${x} ${y}) scale(${k})">${ANCHOR}${flag}</g></g>`;
}

/** Слой в координатах клетки `s`; `left` — левый край клетки; `raids` — рисовать ли стрелу, якорь есть всегда. */
export function drawLandings(landings: readonly Landing[], s: number, left: Left, footOf: FootOf, round = 0, raids = true): string {
  return landings.map(({ foe, mine, at, town }) => {
    const raid = raids && mine && town ? arrow([left(at.x, at.y) + s / 2, (at.y + 0.5) * s], [left(around(town.x, at.x, round), town.y) + s / 2, (town.y + 0.5) * s], s / 40, '#c22d1f', true) : '';
    return raid + dropped({ ...at, owner: foe, kind: 'fleet' }, s, left, footOf, mine ? ' hit' : '', flagpole(flagOf(foe), 13, 12));
  }).join('');
}

/** Свои корабли на высадке: видно сразу после приказа. */
export const drawMoored = (ships: readonly Chosen[], s: number, left: Left, footOf: FootOf): string => ships.map((ship) => dropped(ship, s, left, footOf, ' own')).join('');
