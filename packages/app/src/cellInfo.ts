// Что карточка говорит о клетке: вид земли, уровень, чья область, кто стоит, что строится. DOM здесь нет.
import { viewFor, type Game, type PowerId } from '@imp/rules';
import { cellAt, type CellId } from '@imp/rules/board';
import { hostOf, POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { links } from '@imp/rules/modules/transport';
import type { Draft } from './draft.ts';
import { draftBoard, draftMarks, type Mark } from './draftMarks.ts';
import type { Point } from './forceOrders.ts';
import { landingForce, landings } from './landings.ts';
import { offerAt } from './lots.ts';
import { oreName, powerName, unitName, workName } from './names.ts';
import { provinceName } from './places.ts';
import { townName, word } from './words.ts';
import { forecast } from './haul.ts';
import { yieldAt, type Yield } from './cellYield.ts';
import { carryOf, growthOf, type Carry, type Growth } from './cellGrowth.ts';

export interface CellInfo {
  /** Строки карточки сверху вниз. */
  readonly lines: readonly string[];
  /** Свои отряды на клетке: им можно отдать приказ. */
  readonly units: readonly Unit[];
  /** Что даёт клетка и куда это идёт: карточка рисует иконками. */
  readonly gives: Yield | null;
  /** Область и страна: «Бристоль · Англия». */
  readonly where: string | null;
  /** Что клетка даёт сейчас и на следующем уровне, кто и за сколько поднимет. */
  readonly growth: Growth | null;
  /** Своя клетка: чем её товар едет на склад. */
  readonly carry: Carry | null;
  /** Строки карточки без области и перевозки: их карточка рисует сама. */
  readonly notes: readonly string[];
  /** Свой город на клетке: карточка рисует его шапкой с фортом и портом; иначе `null`. */
  readonly home: { readonly capital: boolean; readonly name: string; readonly province: number; readonly fort: number; readonly port: boolean } | null;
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
  const none = { units: [], gives: null, where: null, growth: null, carry: null, home: null };
  if (!cell?.terrain) return { ...none, lines: ['Здесь ничего нет.'], notes: [] };
  if (view.hidden.includes(key)) return { ...none, lines: ['Не открыто'], notes: [] };
  const land = civilians(seen);
  const { terrain } = cell;
  const at = <T extends { x: number; y: number }>(list: readonly T[]): T[] => list.filter((item) => item.x === x && item.y === y);

  const same = (p: { x: number; y: number }): boolean => p.x === x && p.y === y;
  const town = at(view.towns)[0];
  const survey = land.surveys[me]?.[cell.id];
  const gives = yieldAt(seen, me, cell, view.levels[key] ?? 0);
  // Товар, уровень и руда — иконками в карточке (`gives`); словом — только пустое месторождение.
  const ore = terrain.needsSurvey && survey === null ? 'месторождения нет' : null;
  const fort = at(view.forts)[0];
  const first = [
    town ? `${town.type === 'capital' ? 'столица' : 'город'} ${townName(town.name)}` : null,
    terrain.name,
    terrain.maxLevel && !gives ? `уровень ${view.levels[key] ?? 0} из ${terrain.maxLevel}` : null,
    ore,
    at(view.ports).length ? 'порт' : null,
    fort ? `форт ${fort.level}` : null,
  ];

  const owner = view.owners[cell.province];
  const host = owner && hostOf(seen.state.modules[POLITICS] as PoliticsState, owner);
  const whose = !cell.province ? null : `область ${provinceName(seen, me, cell.province)} — ${owner ? powerName(owner) : 'ничья'}${host && host !== owner ? `, колония: ${powerName(host)}` : ''}`;
  const where = !cell.province ? null : `${provinceName(seen, me, cell.province)} · ${owner ? powerName(owner) : 'ничья'}${host && host !== owner ? `, колония: ${powerName(host)}` : ''}`;
  const carrying = owner === me && !town && (terrain.maxLevel || terrain.resource);
  const carry = carrying ? carryLine(seen, me, cell.id, view.levels[key] ?? 0) : null;
  const growth = town ? null : growthOf(seen, me, cell, owner);
  const lot = at(view.lots)[0];
  const offer = offerAt(seen, me, cell);
  const sale = lot ? `землю купила держава: ${powerName(lot.owner)}` : offer ? `земля продаётся за ${offer.price}, даёт ${oreName(offer.good)}` : null;

  const ordered = (item: object): string => ('ordered' in item ? ', по приказу' : '');
  const troops = at(view.armies).map((a) => `полков: ${a.size} (${powerName(a.owner)}${ordered(a)})`);
  const others = [
    ...at(view.units).map((u) => `${unitName(u.kind)} (${powerName(u.owner)}${ordered(u)})`),
    ...at(view.fleets).map((f) => `кораблей: ${f.size} (${powerName(f.owner)}${ordered(f)})`),
  ];
  // Чужих полков в `notes` нет: их карточка рисует составом (`foreignGuard.ts`).
  const strangers = [...at(view.units), ...at(view.fleets)].some((t) => t.owner !== me);
  const ships = shipsOut(seen, me, cell.id);
  const works = land.works.filter((w) => w.cell === cell.id || w.to === cell.id).map((w) => `${workName(w.kind)}, осталось ходов: ${w.turnsLeft}`);

  const join = (parts: readonly (string | null)[]): string => parts.filter(Boolean).join(' · ');
  // Чужая высадка: у кораблей и у города, к которому они пришли.
  const landed = landings({ game, me }).filter((l) => same(l.at) || (l.town && same(l.town))).map((l) => `десант: ${l.name} — ${landingForce(l)}`);
  const rest = [...landed, ...(ships ? [ships] : []), ...(sale ? [sale] : []), ...(works.length ? [`строится: ${works.join('; ')}`] : [])];
  return {
    lines: [join(first), join([whose, `стоит: ${[...troops, ...others].join(', ') || 'никого'}`]), ...(carry ? [carry] : []), ...rest],
    units: land.units.filter((u) => u.power === me && same(placeOf(seen, marks, u))),
    gives,
    where,
    growth,
    carry: carrying ? carryOf(seen, me, cell, growth ? growth.now : null) : null,
    home: town && owner === me ? { capital: town.type === 'capital', name: townName(town.name), province: cell.province, fort: fort?.level ?? 0, port: at(view.ports).length > 0 } : null,
    // Свои на клетке видны фигурами; чужие — словами.
    notes: [join(first), ...(strangers ? [`стоит: ${others.join(', ')}`] : []), ...rest],
  };
}

/** Свой порт: что он отгрузит в столицу в этот ход (прогноз перевозки); нечего — null. */
export function shipsOut(seen: Game, me: PowerId, id: CellId): string | null {
  const load = forecast(seen, me).ports.find((p) => p.port === id);
  return load ? `отгрузит в этот ход: ${Object.entries(load.goods).map(([good, n]) => `${word('good', good)} ${n}`).join(', ')}` : null;
}

/** П5, П6: чем товар своей клетки едет на склад и сколько доедет. Уровни 0, 1, 2, 4; по воде — через порт. */
export function carryLine(seen: Game, me: PowerId, id: CellId, level: number): string {
  const m = seen.state.modules;
  const way = links(seen.board, m[POLITICS] as PoliticsState, civilians(seen), m[TECHNOLOGY] as TechnologyState, me).get(id);
  const best = Math.max(way?.land ?? 0, way?.water ?? 0);
  if (!best) return 'перевозка: нет пути — товар не доедет';
  const by = (way!.water > way!.land ? 'через порт' : 'по суше');
  return `перевозка ${best} из 4, ${by}${level > best ? ` · доедет не больше ${best} из ${level}` : ''}`;
}
