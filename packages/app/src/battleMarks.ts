// Бои хода на карте: область, где игрок бился, обведена и залита — красным, если напали на него, золотым, если напал он;
// посреди области — скрещённые сабли в круге, у красных — флаг напавшего; стрела — откуда пришла армия, морем — пунктир. Держатся весь ход после боя. Касание города открывает лист боя (`cellCard.ts`).
import type { Battle } from '@imp/rules/modules/army';
import { borders } from '@imp/rules/board';
import { FLAGS } from './countryParts.ts';
import { around, type Point } from './forceOrders.ts';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import { provinceCell } from './places.ts';
import { hiddenCells } from './unknown.ts';
import { myBattles } from './battleView.ts';

export interface BattleSpot {
  /** Открытые клетки суши области. */
  readonly cells: readonly Point[];
  /** Клетка города: касание открывает бой. */
  readonly at: Point;
  /** Где знак: клетка ближе всех к середине области, кроме города — фигуры и имя города он не закрывает. */
  readonly sign: Point;
  /** Напали на игрока — красным; напал он — золотым. */
  readonly hit: boolean;
  /** Нападение удалось. */
  readonly won: boolean;
  readonly battle: Battle;
  /** Города областей, откуда пришла армия; `sea` — плыла морем. Закрытых нет. */
  readonly from: readonly (Point & { readonly sea: boolean })[];
}

/** Флаг врага на карте в координатах знака; своего рисунка у флага нет — ничего. */
export const foeFlag = (foe: string, x: number, y: number): string =>
  (FLAGS as readonly string[]).includes(foe) ? `<g transform="translate(${x} ${y})"><rect x="-1.500" y="-1.500" width="21" height="15" rx="2" fill="#fff8e4" stroke="#1d140a"/><image href="art/flags/${foe}.svg" width="18" height="12" preserveAspectRatio="none"/></g>` : '';

/** Бои хода с игроком; область без открытой клетки не показывается. */
export function battleSpots(party: Party): BattleSpot[] {
  const seen = seenOf(party);
  const hidden = hiddenCells(seen, party.me);
  return myBattles(party).flatMap((battle) => {
    const province = seen.board.provinces.get(battle.province);
    const at = provinceCell(seen, party.me, battle.province);
    if (!province || !at) return [];
    const cells = province.cells.filter((id) => !hidden.has(id) && !seen.board.cells[id]!.terrain?.water).map((id) => ({ x: seen.board.cells[id]!.x, y: seen.board.cells[id]!.y }));
    const [mx, my] = [cells.reduce((n, c) => n + c.x, 0) / (cells.length || 1), cells.reduce((n, c) => n + c.y, 0) / (cells.length || 1)];
    const others = cells.filter((c) => c.x !== at.x || c.y !== at.y);
    const sign = others.reduce<Point>((best, c) => (Math.hypot(c.x - mx, c.y - my) < Math.hypot(best.x - mx, best.y - my) ? c : best), others[0] ?? at);
    // В записях до 22.12.2026 поля `from` нет.
    const from = ((battle.from as Battle['from'] | undefined) ?? []).flatMap((id) => {
      const town = provinceCell(seen, party.me, id);
      return town ? [{ ...town, sea: !borders(seen.board, id, battle.province) }] : [];
    });
    return [{ cells, at, sign, hit: battle.defender === party.me, won: battle.won, battle, from }];
  });
}

/** Бой у этой клетки города: сперва тот, где напали на игрока. */
export const battleAt = (spots: readonly BattleSpot[], x: number, y: number): BattleSpot | undefined => spots.find((s) => (s.at.x === x && s.at.y === y) || (s.sign.x === x && s.sign.y === y));

/** Скрещённые сабли в круге: красный круг — напали на вас, золотой — вы напали; у проигранного — чёрная кайма. */
export function swords(hit: boolean, bad: boolean): string {
  const blade = (flip: number): string =>
    `<g transform="scale(${flip} 1)"><path d="M-7.5 -7.5L5 5" stroke="#fff8e4" stroke-width="2.6" stroke-linecap="round"/><path d="M3 7.5L7.5 3M5.5 5.5L8.5 8.5" stroke="#fff8e4" stroke-width="2.2" stroke-linecap="round"/></g>`;
  return `<circle r="13" fill="${hit ? '#b0281c' : '#c98a1f'}" stroke="${bad ? '#1d140a' : '#fff8e4'}" stroke-width="2"/>${blade(1)}${blade(-1)}`;
}

/** Стрела от города нападавших к саблям: толстая, с лёгким изгибом; морем — пунктиром. */
function arrow([ax, ay]: Pair, [bx, by]: Pair, k: number, color: string, sea: boolean): string {
  const far = Math.hypot(bx - ax, by - ay);
  if (far < 34 * k) return '';
  const [mx, my] = [(ax + bx) / 2 - (by - ay) * 0.14, (ay + by) / 2 + (bx - ax) * 0.14];
  // Остриё — у края круга с саблями, по касательной к изгибу.
  const turn = Math.hypot(bx - mx, by - my);
  const [ux, uy] = [(bx - mx) / turn, (by - my) / turn];
  const [tx, ty] = [bx - ux * 17 * k, by - uy * 17 * k];
  const [nx, ny] = [tx - ux * 13 * k, ty - uy * 13 * k];
  const line = (stroke: string, width: number): string => `<path d="M${ax} ${ay}Q${mx} ${my} ${nx} ${ny}" fill="none" stroke="${stroke}" stroke-width="${width * k}"${sea ? ` stroke-dasharray="${9 * k} ${6 * k}"` : ' stroke-linecap="round"'}/>`;
  const head = `<path d="M${tx} ${ty}L${nx - uy * 9 * k} ${ny + ux * 9 * k}L${nx + uy * 9 * k} ${ny - ux * 9 * k}Z" fill="${color}" stroke="#fff8e4" stroke-width="${1.6 * k}" stroke-linejoin="round"/>`;
  return `<g class="app-raid">${line('#fff8e4', 8)}${line(color, 5)}${head}</g>`;
}
type Pair = readonly [number, number];

/** Слой боёв в координатах клетки `s`: контур области и знак. `outline` и `glow` — от карты; `left` — левый край клетки. */
export function drawBattles(spots: readonly BattleSpot[], s: number, outline: (cells: readonly Point[]) => string, glow: (path: string, color: string) => string, left: (x: number, y: number) => number, round = 0): string {
  const k = s / 40;
  return spots.map(({ cells, sign: at, hit, won, battle, from }) => {
    const color = hit ? '#e0392a' : '#f2b233';
    // Плохо для игрока: на него напали и взяли, или он напал и не взял.
    const bad = hit === won;
    const [cx, cy] = [left(at.x, at.y) + s / 2, (at.y + 0.5) * s];
    const raids = from.map((p) => arrow([left(around(p.x, at.x, round), p.y) + s / 2, (p.y + 0.5) * s], [cx, cy], k, hit ? '#c22d1f' : '#c98a1f', p.sea)).join('');
    return `${glow(outline(cells), color)}${raids}<g class="app-battle${hit ? ' hit' : ''}" transform="translate(${cx} ${cy}) scale(${k})"><circle class="ring" r="13" fill="none" stroke="${color}" stroke-width="3"/>${swords(hit, bad)}${hit ? foeFlag(battle.attacker, 6, -20) : ''}</g>`;
  }).join('');
}
