// Что карточка говорит о клетке: вид земли, уровень, чья область, кто стоит, что строится. DOM здесь нет.
import { viewFor, type Game, type PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { hostOf, POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import type { Draft } from './draft.ts';
import { draftBoard, draftMarks, type Mark } from './draftMarks.ts';
import type { Point } from './forceOrders.ts';
import { offerAt } from './lots.ts';
import { oreName, powerName, unitName, workName } from './names.ts';
import { provinceName } from './places.ts';
import { townName } from './words.ts';

export interface CellInfo {
  /** Строки карточки сверху вниз. */
  readonly lines: readonly string[];
  /** Свои отряды на клетке: им можно отдать приказ. */
  readonly units: readonly Unit[];
}

/** Где отряд на карте: с приказом — на новом месте. */
export const placeOf = (seen: Game, marks: readonly Mark[], unit: Unit): Point => marks.find((m) => m.key === 'unit' && m.names[0] === unit.id)?.to ?? seen.board.cells[unit.cell]!;

export const civilians = (seen: Game): CiviliansState => seen.state.modules[CIVILIANS] as CiviliansState;

/** `seen` — партия глазами игрока (`seenOf`), `game` — она же целиком: из неё берётся только снимок `viewFor`. Кто где стоит — с приказами черновика, как на карте. */
export function cellInfo(game: Game, seen: Game, me: PowerId, x: number, y: number, draft: Draft = []): CellInfo {
  const cell = cellAt(seen.board, x, y);
  const marks = draftMarks(seen, me, draft);
  const view = draftBoard(viewFor(game, me), seen, me, marks);
  const key = `${x},${y}`;
  if (!cell?.terrain) return { lines: ['Здесь ничего нет.'], units: [] };
  if (view.hidden.includes(key)) return { lines: [`Не открыто · (${x}, ${y})`], units: [] };
  const land = civilians(seen);
  const { terrain } = cell;
  const at = <T extends { x: number; y: number }>(list: readonly T[]): T[] => list.filter((item) => item.x === x && item.y === y);

  const same = (p: { x: number; y: number }): boolean => p.x === x && p.y === y;
  const town = at(view.towns)[0];
  const survey = land.surveys[me]?.[cell.id];
  const ore = !terrain.needsSurvey ? null : survey === undefined ? 'руда не разведана' : survey === null ? 'месторождения нет' : `месторождение: ${oreName(survey)}`;
  const fort = at(view.forts)[0];
  const first = [
    town ? `${town.type === 'capital' ? 'столица' : 'город'} ${townName(town.name)}` : null,
    terrain.name,
    terrain.maxLevel ? `уровень ${view.levels[key] ?? 0} из ${terrain.maxLevel}` : null,
    ore,
    at(view.ports).length ? 'порт' : null,
    fort ? `форт ${fort.level}` : null,
  ];

  const owner = view.owners[cell.province];
  const host = owner && hostOf(seen.state.modules[POLITICS] as PoliticsState, owner);
  const whose = !cell.province ? null : `область ${provinceName(seen, me, cell.province)} — ${owner ? powerName(owner) : 'ничья'}${host && host !== owner ? `, колония: ${powerName(host)}` : ''}`;
  const lot = at(view.lots)[0];
  const offer = offerAt(seen, me, cell);
  const sale = lot ? `землю купила держава: ${powerName(lot.owner)}` : offer ? `земля продаётся за ${offer.price}, даёт ${oreName(offer.good)}` : null;

  const ordered = (item: object): string => ('ordered' in item ? ', по приказу' : '');
  const stand = [
    ...at(view.units).map((u) => `${unitName(u.kind)} (${powerName(u.owner)}${ordered(u)})`),
    ...at(view.armies).map((a) => `полков: ${a.size} (${powerName(a.owner)}${ordered(a)})`),
    ...at(view.fleets).map((f) => `кораблей: ${f.size} (${powerName(f.owner)}${ordered(f)})`),
  ];
  const works = land.works.filter((w) => w.cell === cell.id || w.to === cell.id).map((w) => `${workName(w.kind)}, осталось ходов: ${w.turnsLeft}`);

  const join = (parts: readonly (string | null)[]): string => parts.filter(Boolean).join(' · ');
  return {
    lines: [join([...first, `(${x}, ${y})`]), join([whose, `стоит: ${stand.join(', ') || 'никого'}`]), ...(sale ? [sale] : []), ...(works.length ? [`строится: ${works.join('; ')}`] : [])],
    units: land.units.filter((u) => u.power === me && same(placeOf(seen, marks, u))),
  };
}
