// Откуда сырьё и еда: со своих клеток, поднятых строителем и связанных дорогой со столицей или портом (П5–П7, Г11). DOM нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import { ORES, type Bundle, type Good } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { links, type Link } from '@imp/rules/modules/transport';

const landOf = (seen: Game): CiviliansState => seen.state.modules[CIVILIANS] as CiviliansState;

/** Свои клетки и их связь со столицей и портами. */
function waysOf(seen: Game, me: PowerId): Map<number, Link> {
  const m = seen.state.modules;
  return links(seen.board, m[POLITICS] as PoliticsState, landOf(seen), m[TECHNOLOGY] as TechnologyState, me);
}

/** Своя клетка, чей товар не доедет: к ней нет дороги ни от столицы, ни от порта. */
export const roadless = (seen: Game, me: PowerId): Set<number> =>
  new Set([...waysOf(seen, me)].filter(([, way]) => way.land === 0 && way.water === 0).map(([id]) => id));

export type Worker = 'builder' | 'engineer' | 'explorer';

/** Кто на карте сделает следующий шаг к товару: строитель поднимет связанную клетку, инженер проведёт к ней дорогу, руду сперва найдёт исследователь; `null` — со своих клеток его не взять. */
export function workerFor(seen: Game, me: PowerId, good: Good): Worker | null {
  const land = landOf(seen);
  const ways = waysOf(seen, me);
  const cells = [...ways.keys()].map((id) => ({ id, terrain: seen.board.cells[id]!.terrain }));
  const giving = cells.filter(({ id, terrain }) => (terrain?.needsSurvey ? land.surveys[me]?.[id] : terrain?.resource) === good);
  if (giving.some(({ id }) => ways.get(id)!.land > 0 || ways.get(id)!.water > 0)) return 'builder';
  if (giving.length) return 'engineer';
  const unsearched = cells.some(({ id, terrain }) => terrain?.needsSurvey && land.surveys[me]?.[id] === undefined);
  return unsearched && (ORES as readonly string[]).includes(good) ? 'explorer' : null;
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
