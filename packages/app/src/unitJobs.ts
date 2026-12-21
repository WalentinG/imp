// Работы отряда строкой для его панели: что нужно и сколько есть, срок, хватает ли, что закрыто наукой; исследователю — где искать руду. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { DEPOSITS, NEW_WORLD_DEPOSITS, NO_PORT_TERRAIN, TERRAIN, roadWork, type Good } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { newWorld } from '@imp/rules/modules/politics';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { ownWay, type Price, type Source } from './shortage.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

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

/** К5, К6, Й4: где исследователь найдёт руду — местность, что там бывает, и как часто. */
export interface Search {
  readonly where: string;
  readonly ores: readonly Good[];
  /** Месторождение в одной клетке из стольких. */
  readonly oneIn: number;
}

export function searchOf(seen: Game, unit: Unit): Search[] {
  const cell = seen.board.cells[unit.cell]!;
  const table = newWorld(seen.state.settings).has(cell.province) ? NEW_WORLD_DEPOSITS : DEPOSITS;
  const by = new Map<string, { codes: string[]; ores: Good[]; oneIn: number }>();
  for (const [code, { chance, kinds }] of Object.entries(table)) {
    const ores = kinds.map(([ore]) => ore as Good);
    const key = `${ores.join()}|${chance}`;
    const row = by.get(key) ?? { codes: [], ores, oneIn: Math.round(1 / chance) };
    row.codes.push(code);
    by.set(key, row);
  }
  return [...by.values()].map(({ codes, ores, oneIn }) => ({ where: codes.map((c) => word('terrain', c)).join(', '), ores, oneIn }));
}
