// «Начало», земля страны по карте мира: клетки по видам местности, остров ли, соседи по суше. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import { newWorld } from '@imp/rules/modules/politics';
import { SHARES, TILT, type Code } from '@imp/worlds';
import { politics } from './party.ts';

export interface Land {
  /** Области в Старом Свете. */
  readonly provinces: number;
  /** Клетки страны по видам местности, от самого частого вида. */
  readonly kinds: readonly { readonly code: string; readonly cells: number }[];
  readonly cells: number;
  /** Соседи по суше; пусто — остров. */
  readonly neighbors: readonly string[];
  /** Ь18: чего у державы много и чего мало. */
  readonly much: Code | null;
  readonly little: Code | null;
}

export function landOf(game: Game, id: PowerId): Land {
  const { owners } = politics(game);
  const far = newWorld(game.state.settings);
  const { cells } = game.board;
  const ownerAt = (cell: number): string | null => {
    const { province, terrain } = cells[cell]!;
    return province && !terrain?.water && !far.has(province) ? (owners[province] ?? null) : null;
  };
  const mine = cells.filter((c) => ownerAt(c.id) === id);
  const count = new Map<string, number>();
  const near = new Set<string>();
  for (const cell of mine) {
    count.set(cell.terrain!.code, (count.get(cell.terrain!.code) ?? 0) + 1);
    for (const n of cell.neighbors) {
      const who = ownerAt(n);
      if (who && who !== id) near.add(who);
    }
  }
  // Порядок свода Ь17 держит равные доли на месте.
  const order = Object.keys(SHARES);
  const kinds = [...count].map(([code, n]) => ({ code, cells: n })).sort((a, b) => b.cells - a.cells || order.indexOf(a.code) - order.indexOf(b.code));
  const provinces = new Set(mine.map((c) => c.province)).size;
  return { provinces, kinds, cells: mine.length, neighbors: [...near], much: TILT[id]?.much ?? null, little: TILT[id]?.little ?? null };
}

/** «много леса», «мало пашни»: местность в родительном падеже. */
export const OF: Readonly<Record<string, string>> = {
  '.': 'равнин', g: 'пашни', p: 'пастбищ', h: 'плодородных холмов', r: 'конных выгонов', s: 'кустарника',
  F: 'леса', b: 'голых холмов', M: 'гор', w: 'болот',
};
