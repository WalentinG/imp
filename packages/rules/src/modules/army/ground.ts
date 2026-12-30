// Где идёт бой (Ч44, Ч45): земля области и высадка с моря. Тем же считают бот и экран.

import { borders, type Board, type ProvinceId } from '../../board/index.ts';
import { GROUND_OF, type Ground } from '../../content/index.ts';
import type { Field } from './pieces.ts';

const known = new WeakMap<Board, Map<ProvinceId, Ground>>();

/** Ч44: преобладающая местность области; поровну — открытая, потом лес, холмы, горы, болото. */
export function groundOf(board: Board, province: ProvinceId): Ground {
  const seen = known.get(board) ?? new Map<ProvinceId, Ground>();
  known.set(board, seen);
  if (!seen.has(province)) {
    const count: Record<Ground, number> = { open: 0, forest: 0, hills: 0, mountains: 0, swamp: 0 };
    for (const id of board.provinces.get(province)?.cells ?? []) {
      const { terrain } = board.cells[id]!;
      if (terrain && !terrain.water) count[GROUND_OF[terrain.code] ?? 'open']++;
    }
    seen.set(province, (Object.keys(count) as Ground[]).reduce((best, g) => (count[g] > count[best] ? g : best)));
  }
  return seen.get(province)!;
}

/** Бой за область `to` для армии, чьи полки стоят в этих областях: с моря — если по суше не граничит ни одна (Ч45). */
export const fieldOf = (board: Board, to: ProvinceId, attackers: readonly { readonly province: ProvinceId }[]): Field => {
  const ground = groundOf(board, to);
  const landing = attackers.length > 0 && attackers.every((r) => !borders(board, r.province, to));
  return { ...(ground !== 'open' && { ground }), ...(landing && { landing }) };
};
