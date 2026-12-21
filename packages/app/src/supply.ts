// Откуда сырьё и еда: со своих клеток, поднятых строителем и связанных дорогой со столицей или портом (П5–П7, Г11). DOM нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { ORES, type Bundle, type Good } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { links, type Link } from '@imp/rules/modules/transport';

const landOf = (seen: Game): CiviliansState => seen.state.modules[CIVILIANS] as CiviliansState;

/** Свои клетки и их связь со столицей и портами. */
function waysOf(seen: Game, me: PowerId, land: CiviliansState = landOf(seen)): Map<number, Link> {
  const m = seen.state.modules;
  return links(seen.board, m[POLITICS] as PoliticsState, land, m[TECHNOLOGY] as TechnologyState, me);
}

const tied = (way: Link): boolean => way.land > 0 || way.water > 0;
/** Товар своей клетки: ресурс земли или найденная руда. */
const goodOf = (seen: Game, me: PowerId, id: CellId): Good | null =>
  ((seen.board.cells[id]!.terrain?.needsSurvey ? landOf(seen).surveys[me]?.[id] : seen.board.cells[id]!.terrain?.resource) as Good | null | undefined) ?? null;

/** Своя клетка, чей товар не доедет: к ней нет дороги ни от столицы, ни от порта. */
export const roadless = (seen: Game, me: PowerId): Set<number> =>
  new Set([...waysOf(seen, me)].filter(([, way]) => !tied(way)).map(([id]) => id));

export type Worker = 'builder' | 'engineer' | 'explorer';

/** Кто на карте сделает следующий шаг к товару: строитель поднимет связанную клетку, инженер проведёт к ней дорогу, руду сперва найдёт исследователь; `null` — со своих клеток его не взять. */
export function workerFor(seen: Game, me: PowerId, good: Good): Worker | null {
  const ways = waysOf(seen, me);
  const giving = [...ways].filter(([id]) => goodOf(seen, me, id) === good);
  if (giving.some(([, way]) => tied(way))) return 'builder';
  if (giving.length) return 'engineer';
  const { surveys } = landOf(seen);
  const unsearched = [...ways.keys()].some((id) => seen.board.cells[id]!.terrain?.needsSurvey && surveys[me]?.[id] === undefined);
  return unsearched && (ORES as readonly string[]).includes(good) ? 'explorer' : null;
}

/**
 * П5, Г20: ради чего инженеру класть участок дороги от `from` к каждой из клеток `tos`. Свяжет клетки с товаром — их товары;
 * пока какого-то товара не возит ни одна клетка, считаются только такие товары.
 * Сразу ничего — товар ближней несвязанной клетки у того шага, что ведёт к ней короче всех. Нет ответа — шаг ничего не даёт.
 */
export function roadAims(seen: Game, me: PowerId, from: CellId, tos: readonly CellId[]): Map<CellId, Good[]> {
  const land = landOf(seen);
  const ways = waysOf(seen, me);
  const giving = [...ways].filter(([id]) => goodOf(seen, me, id));
  const has = new Set(giving.filter(([, way]) => tied(way)).map(([id]) => goodOf(seen, me, id)));
  const loose = giving.filter(([, way]) => !tied(way)).map(([id]) => id);
  // Сперва товары, которых ещё не возит ни одна клетка.
  const fresh = loose.filter((id) => !has.has(goodOf(seen, me, id)));
  const goals = fresh.length ? fresh : loose;
  const aims = new Map<CellId, Good[]>();
  if (!goals.length) return aims;
  for (const to of tos) {
    const after = waysOf(seen, me, { ...land, roads: [...land.roads, [from, to]] });
    const goods = [...new Set(goals.filter((id) => tied(after.get(id)!)).map((id) => goodOf(seen, me, id)!))];
    if (goods.length) aims.set(to, goods);
  }
  if (aims.size) return aims;
  // Дорога связывает клетку, когда доходит до неё или до соседней: шаги до этого — по своей суше.
  const { cells } = seen.board;
  const dry = (id: CellId): boolean => ways.has(id) && !cells[id]!.terrain?.water;
  const near = new Map<CellId, { d: number; good: Good }>();
  let wave: CellId[] = [];
  for (const id of goals)
    for (const n of [id, ...cells[id]!.neighbors])
      if (dry(n) && !near.has(n)) near.set(n, { d: 0, good: goodOf(seen, me, id)! }), wave.push(n);
  while (wave.length) {
    const next: CellId[] = [];
    for (const id of wave)
      for (const n of cells[id]!.neighbors)
        if (dry(n) && !near.has(n)) near.set(n, { d: near.get(id)!.d + 1, good: near.get(id)!.good }), next.push(n);
    wave = next;
  }
  const best = Math.min(...tos.map((to) => near.get(to)?.d ?? Infinity));
  if (best >= (near.get(from)?.d ?? Infinity)) return aims;
  for (const to of tos) if (near.get(to)?.d === best) aims.set(to, [near.get(to)!.good]);
  return aims;
}

/** Что привезли за прошлый ход: по суше и трюмами (событие `transport/shipped`). */
export function arrived(events: readonly GameEvent[], me: PowerId): Partial<Record<Good, number>> {
  const sum: Partial<Record<Good, number>> = {};
  for (const { type, data } of events) {
    if (type !== 'transport/shipped' || (data as { power: string }).power !== me) continue;
    const { byLand, byWater } = data as { byLand: Bundle; byWater: Bundle };
    for (const [good, n] of [...Object.entries(byLand), ...Object.entries(byWater)]) sum[good as Good] = (sum[good as Good] ?? 0) + (n ?? 0);
  }
  return sum;
}
