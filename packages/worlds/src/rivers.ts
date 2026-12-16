// Ь13: реки — от гор к морю кратчайшим путём, не через города. Способ — randomInput пакета atlas.
import { NEIGHBORS, distances, type CellId, type Cells } from './field.ts';
import { shuffled, type Random } from './random.ts';

export const MOST = 9;
/** Река не короче стольких клеток суши. */
export const SHORTEST = 4;
/** Истоки не ближе стольких шагов друг к другу. */
const APART = 7;

/** Реки по клеткам: первая — гора, последняя — море. `dry` — клетки, где горе не место. */
export function makeRivers(random: Random, land: Cells, towns: Cells, dry: Cells): CellId[][] {
  const down = new Map<CellId, CellId>();
  const depth = new Map<CellId, number>();
  let wave = shuffled(random, [...land].filter((id) => !towns.has(id)));
  for (let step = 1, open = new Set(wave); open.size; step++) {
    wave = [...open].filter((id) => NEIGHBORS[id]!.some((n) => (step === 1 ? !land.has(n) : depth.get(n) === step - 1)));
    if (!wave.length) break;
    for (const id of wave) {
      down.set(id, shuffled(random, NEIGHBORS[id]!).find((n) => (step === 1 ? !land.has(n) : depth.get(n) === step - 1))!);
      open.delete(id);
    }
    for (const id of wave) depth.set(id, step);
  }
  const rivers: CellId[][] = [];
  const near = new Set<CellId>();
  // От самых дальних от моря: тогда ни одна река не идёт через чужой исток.
  for (const source of [...depth.keys()].sort((a, b) => depth.get(b)! - depth.get(a)!)) {
    if (rivers.length === MOST || depth.get(source)! < SHORTEST) break;
    if (near.has(source) || dry.has(source) || rivers.some((river) => river.includes(source))) continue;
    const river = [source];
    while (land.has(river.at(-1)!)) river.push(down.get(river.at(-1)!)!);
    rivers.push(river);
    for (const [id, steps] of distances(land, source)) if (steps < APART) near.add(id);
  }
  return rivers;
}
