// Ь54, Ь55: местность Нового Света — у городов главный товар племени, остальное пятнами по долям.
import { NEIGHBORS, distances, type CellId } from './field.ts';
import { TRIBES } from './names.ts';
import { shuffled, type Random } from './random.ts';
import { apportion } from './shares.ts';
import { gather } from './terrain.ts';
import type { Tribe } from './tribes.ts';

/** Ь55: доли прочей земли в процентах. */
export const WILD = { u: 10, t: 10, c: 10, i: 10, M: 15, b: 15, F: 12, d: 8, w: 5, s: 5 } as const;
/** Тундра растёт только как главный товар, равнина — только под городами. */
export type Wild = keyof typeof WILD | 'n' | '.';
const KINDS = Object.keys(WILD) as (keyof typeof WILD)[];
/** Ь54: столько клеток главного товара в области. */
export const MAIN = 4;

export function layWild(random: Random, tribes: readonly Tribe[]): Map<CellId, Wild> {
  const codes = new Map<CellId, Wild>();
  const land = new Set(tribes.flatMap(({ cells }) => [...cells]));
  const inland = (id: CellId): number => Number(NEIGHBORS[id]!.every((n) => land.has(n)));
  for (const { name, parts } of tribes) for (const { town, cells } of parts) {
    codes.set(town, '.');
    const near = [...distances(cells, town)].filter(([id]) => id !== town).sort(([a, x], [b, y]) => x - y || inland(a) - inland(b) || a - b);
    for (const [id] of near.slice(0, MAIN)) codes.set(id, TRIBES[name].main);
  }
  const free = [...land].filter((id) => !codes.has(id));
  const counts = apportion(KINDS.map((kind) => WILD[kind]), free.length);
  const bag = shuffled(random, KINDS.flatMap((kind, i) => Array.from({ length: counts[i]! }, () => kind)));
  free.forEach((id, i) => codes.set(id, bag[i]!));
  gather(random, free, codes);
  return codes;
}
