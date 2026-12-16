// Ь48: горы закрывают границу самых дешёвых держав с державами-соседями. Горы берутся у этих же двух стран: клетки меняются местами, доли Ь17–Ь19 прежние.
import { WALL_TERRAIN } from '@imp/rules/content';
import { priceOf, ranked, type Draft, type Nation } from './draft.ts';
import { NEIGHBORS, type CellId } from './field.ts';
import type { Report } from './price.ts';

const WALL = 'M';
type Pair = readonly [CellId, CellId];

const open = ({ codes }: Draft, id: CellId): boolean => codes.has(id) && !WALL_TERRAIN.includes(codes.get(id)!);

/** Ь47: через какие пары клеток войска ходят из `a` в `b`. */
const gates = (draft: Draft, a: Nation, b: Nation): Pair[] =>
  [...a.cells].filter((id) => open(draft, id)).flatMap((id) => NEIGHBORS[id]!.filter((n) => b.cells.has(n) && open(draft, n)).map((n): Pair => [id, n]));

/** Ь48: страна закрыта целиком — войскам в неё не войти ни по суше, ни с моря. */
export const sealed = (draft: Draft, { cells }: Nation): boolean =>
  ![...cells].some((id) => open(draft, id) && NEIGHBORS[id]!.some((n) => !draft.codes.has(n) || (!cells.has(n) && open(draft, n))));

/**
 * Какие клетки сделать горами, чтобы закрыть все пары; null — клеток или гор не хватает.
 * Граница — цепочка: у крайней пары один конец больше никого не держит, поэтому гора встаёт на другой — так их нужно меньше всего.
 */
function cover(draft: Draft, pairs: readonly Pair[], a: Nation, b: Nation, spare: ReadonlyMap<Nation, readonly CellId[]>): CellId[] | null {
  const chosen: CellId[] = [];
  const owner = (id: CellId): Nation => (a.cells.has(id) ? a : b);
  const left = (id: CellId): number => (draft.fixed.has(id) ? 0 : spare.get(owner(id))!.length - chosen.filter((c) => owner(c) === owner(id)).length);
  for (let rest = pairs; rest.length;) {
    const closes = (id: CellId): number => rest.filter((pair) => pair.includes(id)).length;
    const pair = rest.find((p) => p.some((id) => closes(id) === 1)) ?? rest[0]!;
    // Закрывают поровну — гору ставит тот, у кого их больше.
    const [id] = pair.filter(left).sort((x, y) => closes(y) - closes(x) || left(y) - left(x));
    if (id === undefined) return null;
    chosen.push(id);
    rest = rest.filter((p) => !p.includes(id));
  }
  return chosen;
}

/** Черновик, где граница `a` и `b` закрыта; null — закрыть нельзя или кто-то остаётся закрыт целиком. */
function close(draft: Draft, walls: ReadonlySet<CellId>, a: Nation, b: Nation): { draft: Draft; walls: Set<CellId> } | null {
  const pairs = gates(draft, a, b);
  // Гора на самой этой границе уже работает: её не двигаем.
  const standing = [...a.cells].filter((id) => NEIGHBORS[id]!.some((n) => b.cells.has(n))).flatMap((id) => [id, ...NEIGHBORS[id]!.filter((n) => b.cells.has(n))])
    .filter((id) => draft.codes.get(id) === WALL);
  const used = new Set([...walls, ...standing]);
  const spare = new Map([a, b].map((nation) => [nation, [...nation.cells].filter((id) => draft.codes.get(id) === WALL && !draft.fixed.has(id) && !used.has(id))]));
  const chosen = cover(draft, pairs, a, b, spare);
  if (!chosen) return null;
  const codes = new Map(draft.codes);
  for (const id of chosen) {
    const from = spare.get(a.cells.has(id) ? a : b)!.shift()!;
    codes.set(from, codes.get(id)!).set(id, WALL);
    used.add(id);
  }
  const next = { ...draft, codes };
  return draft.nations.some((nation) => sealed(next, nation)) ? null : { draft: next, walls: used };
}

export interface Walled {
  readonly draft: Draft;
  readonly report: Report;
  /** Горы, на которых держатся закрытые границы: дальше они не меняются. */
  readonly walls: ReadonlySet<CellId>;
}

/** Закрывает границы самой дешёвой державы, пока от этого падает разброс. */
export function raiseWalls(start: Draft): Walled {
  let now: Walled = { draft: start, report: priceOf(start), walls: new Set() };
  for (;;) {
    const weakest = now.draft.nations.find(({ name }) => name === ranked(now.report)[0])!;
    const options = now.draft.nations.filter((n) => n.power && n !== weakest && gates(now.draft, weakest, n).length)
      .flatMap((rival) => close(now.draft, now.walls, weakest, rival) ?? [])
      .map((made): Walled => ({ ...made, report: priceOf(made.draft) }))
      .filter(({ report }) => report.spread < now.report.spread);
    if (!options.length) return now;
    now = options.reduce((x, y) => (y.report.spread < x.report.spread ? y : x));
  }
}
