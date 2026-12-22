// Работы отряда строкой для его панели: что нужно и сколько есть, срок, хватает ли, что закрыто наукой; исследователю — где искать руду. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { DEPOSITS, NEW_WORLD_DEPOSITS, NO_PORT_TERRAIN, TERRAIN, roadWork, type Good } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { newWorld } from '@imp/rules/modules/politics';
import { check, type Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { SHORT, ownWay, type Price, type Source } from './shortage.ts';
import { techThat } from './techText.ts';
import { aimed } from './unitOrders.ts';

/** Товар работы: сколько нужно и сколько есть после приказов хода. */
export interface Need {
  readonly good: Good;
  readonly need: number;
  readonly have: number;
}

/** Чего не хватит и кто даст; `coming` — черновик уже даёт. */
export interface Gap {
  readonly good: Good;
  readonly lack: number;
  readonly source: Source | null;
  readonly coming: boolean;
  /** Можно купить на «Рынке» — сказать словами. */
  readonly market?: boolean;
}

export interface Job {
  readonly price: Price;
  readonly needs: readonly Need[];
  /** Срок в ходах; у дороги — по лёгкой местности, трудная — в `note`. */
  readonly turns: number;
  /** ok — хватает; short — не хватает; off — закрыто наукой. */
  readonly state: 'ok' | 'short' | 'off';
  readonly gaps: readonly Gap[];
  /** Какая наука откроет — для `off`. */
  readonly tech: string | null;
  /** Где можно: срок дороги по местности, берег порта. */
  readonly note: string;
}

const short = (name: string): string => name.split(' ').pop()!;
const join = (names: readonly string[]): string => [...new Set(names.map(short))].join(', ');

/** Г20: «по холмам, болоту — 2, в горы — 3»: где дорога дольше одного хода, по сроку. */
export function roadNote(): string {
  const land = Object.values(TERRAIN).filter((t) => !t.water);
  const by = new Map<number, string[]>();
  for (const t of land) {
    const n = roadWork(t.code, t.code).turns;
    if (n > 1) by.set(n, [...(by.get(n) ?? []), t.name]);
  }
  return [...by.entries()].sort(([a], [b]) => a - b).map(([n, names]) => `${join(names)} — ${n}`).join(' · ');
}

/** Г21: порт ставят на берегу, но не на этой местности. */
export const portNote = (): string => `на берегу, не: ${join(NO_PORT_TERRAIN.map((code) => TERRAIN[code]!.name))}`;

/** Какая наука открывает закрытую работу (Г27, Ж8). */
function techFor(price: Price): string | null {
  if (!price.off) return null;
  if (price.sign === 'fort') {
    const level = ['', 'I', 'II', 'III', 'IV'].indexOf(price.label);
    return techThat((t) => (t.fort ?? 0) >= level);
  }
  if (price.sign === 'town') return techThat((t) => !!t.towns);
  return null;
}

/** Г11–Г26: строка на каждую работу отряда из `pricesOf`. */
export function jobsOf(seen: Game, draft: Draft, me: PowerId, prices: readonly Price[]): Job[] {
  return prices.map((price) => {
    const needs = (Object.entries(price.cost) as [Good, number][]).filter(([good]) => good !== ('money' as Good))
      .map(([good, need]) => ({ good, need, have: leftOf(seen, draft, me, good) }));
    const gaps = price.off ? [] : needs.filter((n) => n.have < n.need).map((n) => ({ good: n.good, lack: n.need - n.have, ...ownWay(seen, draft, me, n.good) }));
    const state = price.off ? 'off' : gaps.length ? 'short' : 'ok';
    const note = price.sign === 'road' ? roadNote() : price.sign === 'port' ? portNote() : '';
    return { price, needs, turns: price.turns, state, gaps, tech: techFor(price), note };
  });
}

/** К5, К6, Й4: где исследователь найдёт руду — вид местности, сколько таких клеток ещё не разведано, что там бывает и как часто. */
export interface Search {
  readonly code: string;
  readonly left: number;
  readonly ores: readonly Good[];
  /** Месторождение в одной клетке из стольких. */
  readonly oneIn: number;
}

/** Порядок строк, как в оригинале: горы, холмы, болото, пустыня. */
const SEARCHED = ['M', 'b', 'w', 'd'] as const;

/** Клетки, куда исследователя пошлют разведать, — по Старому и Новому Свету: руды там разные. Местность без таких клеток остаётся в списке с нулём. */
export function searchOf(seen: Game, unit: Unit): Search[] {
  const far = newWorld(seen.state.settings);
  const left = new Map<string, number>();
  for (const cell of seen.board.cells)
    if (cell.terrain?.needsSurvey && check(seen, aimed(unit, 'prospect', cell.x, cell.y)).ok) {
      const key = `${cell.code}${far.has(cell.province)}`;
      left.set(key, (left.get(key) ?? 0) + 1);
    }
  return SEARCHED.map((code) => {
    const [old, fresh] = [left.get(`${code}false`) ?? 0, left.get(`${code}true`) ?? 0];
    const tables = old + fresh ? [old && DEPOSITS, fresh && NEW_WORLD_DEPOSITS].filter((d) => !!d) : [DEPOSITS, NEW_WORLD_DEPOSITS];
    const rows = tables.flatMap((d) => d[code] ?? []);
    return { code, left: old + fresh, ores: [...new Set(rows.flatMap(({ kinds }) => kinds.map(([ore]) => ore as Good)))], oneIn: Math.round(1 / Math.max(...rows.map(({ chance }) => chance))) };
  });
}

/** Сколько клеток с каждым товаром строитель может поднять сейчас (материалы не в счёт), а купец — купить; большие первыми. */
export function fieldsOf(seen: Game, unit: Unit): { good: Good; n: number }[] {
  const order = unit.kind === 'builder' ? 'improve' : unit.kind === 'merchant' ? 'buy' : null;
  if (!order) return [];
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const count = new Map<Good, number>();
  for (const cell of seen.board.cells) {
    if (!cell.terrain || cell.terrain.water) continue;
    const good = (cell.terrain.needsSurvey ? land.surveys[unit.power]?.[cell.id] : cell.terrain.resource) as Good | null | undefined;
    if (!good) continue;
    const verdict = check(seen, aimed(unit, order, cell.x, cell.y));
    if (verdict.ok || verdict.reason === SHORT) count.set(good, (count.get(good) ?? 0) + 1);
  }
  return [...count].map(([good, n]) => ({ good, n })).sort((a, b) => b.n - a.n);
}
