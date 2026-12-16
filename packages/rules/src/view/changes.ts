// `changes` контракта: разница двух снимков. Отдельного учёта изменений в модулях нет,
// поэтому снимок и накопленные изменения не могут разойтись.

import type { PowerId } from '../core/index.ts';
import type { Ore, UnitKind } from '../content/index.ts';
import { EMPTY_BOARD, canonical, type BoardView, type FleetView, type RoadView, type TownView, type UnitView, type WorkView } from './board.ts';

export type Change =
  /** `hide` бывает только в списке от пустой карты: открытое не закрывается (Й6). */
  | { op: 'reveal' | 'hide'; x: number; y: number }
  | { op: 'owner'; province: number; owner: PowerId | null }
  | { op: 'colony'; tribe: string; owner: PowerId | null }
  | { op: 'lot'; x: number; y: number; owner: PowerId | null }
  | { op: 'level'; x: number; y: number; level: number }
  | { op: 'town'; x: number; y: number; town: TownView | null }
  | { op: 'road' | 'rail'; x: number; y: number; u: number; v: number; on: boolean }
  | { op: 'port'; x: number; y: number; on: boolean }
  | { op: 'fort'; x: number; y: number; on: boolean; level: number }
  | { op: 'army'; x: number; y: number; owner: string; size: number }
  | { op: 'fleet'; x: number; y: number; owner: string; size: number }
  | { op: 'deposit'; x: number; y: number; kind: Ore | null }
  | { op: 'unit'; x: number; y: number; owner: PowerId; kind: UnitKind | null }
  | { op: 'work'; x: number; y: number; kind: WorkView['kind']; turnsLeft: number };

const at = (key: string): { x: number; y: number } => {
  const [x, y] = key.split(',').map(Number);
  return { x: x!, y: y! };
};
const cellKey = (item: { x: number; y: number }): string => `${item.x},${item.y}`;
const index = <T extends { x: number; y: number }>(list: readonly T[]): Record<string, T> => Object.fromEntries(list.map((item) => [cellKey(item), item]));
const ownerKey = (item: { x: number; y: number; owner: string }): string => `${item.x},${item.y},${item.owner}`;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Для каждого ключа, значение которого изменилось: было → стало (undefined — нет). Сначала пропавшие, потом новые. */
function* changed<T>(before: Record<string, T>, after: Record<string, T>): Generator<[string, T | undefined, T | undefined]> {
  for (const key of Object.keys(before)) if (!(key in after)) yield [key, before[key], undefined];
  for (const key of Object.keys(after)) if (!same(before[key], after[key])) yield [key, before[key], after[key]];
}

/** Изменения, которые превращают снимок `before` в `after`. before = null — партия с пустой карты. */
export function boardChanges(before: BoardView | null, after: BoardView): Change[] {
  const a = before ?? EMPTY_BOARD;
  const b = after;
  const out: Change[] = [];
  const cells = (board: BoardView): Record<string, true> => Object.fromEntries(board.hidden.map((key) => [key, true]));
  for (const [key, , now] of changed(cells(a), cells(b))) out.push({ op: now ? 'hide' : 'reveal', ...at(key) });
  for (const [province, , owner] of changed(a.owners, b.owners)) out.push({ op: 'owner', province: Number(province), owner: owner ?? null });
  for (const [tribe, , owner] of changed(a.colonies, b.colonies)) out.push({ op: 'colony', tribe, owner: owner ?? null });
  for (const [key, , lot] of changed(index(a.lots), index(b.lots))) out.push({ op: 'lot', ...at(key), owner: lot?.owner ?? null });
  for (const [key, , level] of changed(a.levels, b.levels)) out.push({ op: 'level', ...at(key), level: level ?? 0 });
  for (const [key, , town] of changed(index(a.towns), index(b.towns))) out.push({ op: 'town', ...at(key), town: town ?? null });
  const sections = (list: readonly RoadView[]) => Object.fromEntries(list.map((r) => [r.join(), r]));
  for (const [op, field] of [['road', 'roads'], ['rail', 'rails']] as const)
    for (const [, was, now] of changed(sections(a[field]), sections(b[field]))) {
      const [x, y, u, v] = (now ?? was)!;
      out.push({ op, x, y, u, v, on: !!now });
    }
  for (const [key, , port] of changed(index(a.ports), index(b.ports))) out.push({ op: 'port', ...at(key), on: !!port });
  for (const [key, , fort] of changed(index(a.forts), index(b.forts))) out.push({ op: 'fort', ...at(key), on: !!fort, level: fort?.level ?? 0 });
  for (const [key, was, army] of changed(index(a.armies), index(b.armies))) out.push({ op: 'army', ...at(key), owner: (army ?? was)!.owner, size: army?.size ?? 0 });
  const fleets = (list: readonly FleetView[]) => Object.fromEntries(list.map((f) => [ownerKey(f), f]));
  for (const [, was, fleet] of changed(fleets(a.fleets), fleets(b.fleets))) out.push({ op: 'fleet', x: (fleet ?? was)!.x, y: (fleet ?? was)!.y, owner: (fleet ?? was)!.owner, size: fleet?.size ?? 0 });
  for (const [key, , kind] of changed(a.deposits, b.deposits)) out.push({ op: 'deposit', ...at(key), kind: kind ?? null });
  const units = (list: readonly UnitView[]) => Object.fromEntries(list.map((u) => [ownerKey(u), u]));
  for (const [, was, unit] of changed(units(a.units), units(b.units))) out.push({ op: 'unit', x: (unit ?? was)!.x, y: (unit ?? was)!.y, owner: (unit ?? was)!.owner, kind: unit?.kind ?? null });
  for (const [key, was, work] of changed(index(a.works), index(b.works)))
    out.push({ op: 'work', ...at(key), kind: (work ?? was)!.kind, turnsLeft: work?.turnsLeft ?? 0 });
  return out;
}

/** Применяет изменения к снимку — то же, что мир делает своими вызовами. Неизвестная операция пропускается. */
export function applyChanges(board: BoardView | null, changes: readonly Change[]): BoardView {
  const next = structuredClone(board ?? EMPTY_BOARD) as BoardView;
  const put = <T extends { x: number; y: number }>(list: T[], x: number, y: number, item: T | null): T[] => [
    ...list.filter((it) => it.x !== x || it.y !== y),
    ...(item ? [item] : []),
  ];
  for (const c of changes) {
    const key = 'x' in c ? `${c.x},${c.y}` : '';
    if (c.op === 'reveal' || c.op === 'hide') next.hidden = [...next.hidden.filter((k) => k !== key), ...(c.op === 'hide' ? [key] : [])];
    else if (c.op === 'owner') c.owner === null ? delete next.owners[c.province] : (next.owners[c.province] = c.owner);
    else if (c.op === 'colony') c.owner === null ? delete next.colonies[c.tribe] : (next.colonies[c.tribe] = c.owner);
    else if (c.op === 'lot') next.lots = put(next.lots, c.x, c.y, c.owner === null ? null : { x: c.x, y: c.y, owner: c.owner });
    else if (c.op === 'level') c.level === 0 ? delete next.levels[key] : (next.levels[key] = c.level);
    else if (c.op === 'town') next.towns = put(next.towns, c.x, c.y, c.town);
    else if (c.op === 'road' || c.op === 'rail') {
      const field = c.op === 'road' ? 'roads' : 'rails';
      next[field] = next[field].filter((r) => r.join() !== [c.x, c.y, c.u, c.v].join() && r.join() !== [c.u, c.v, c.x, c.y].join());
      if (c.on) next[field].push([c.x, c.y, c.u, c.v]);
    } else if (c.op === 'port') next.ports = put(next.ports, c.x, c.y, c.on ? { x: c.x, y: c.y } : null);
    else if (c.op === 'fort') next.forts = put(next.forts, c.x, c.y, c.on ? { x: c.x, y: c.y, level: c.level } : null);
    else if (c.op === 'army') next.armies = put(next.armies, c.x, c.y, c.size > 0 ? { x: c.x, y: c.y, owner: c.owner, size: c.size } : null);
    else if (c.op === 'fleet') next.fleets = [...next.fleets.filter((f) => ownerKey(f) !== `${c.x},${c.y},${c.owner}`), ...(c.size > 0 ? [{ x: c.x, y: c.y, owner: c.owner, size: c.size }] : [])];
    else if (c.op === 'deposit') c.kind === null ? delete next.deposits[key] : (next.deposits[key] = c.kind);
    else if (c.op === 'unit') next.units = [...next.units.filter((u) => ownerKey(u) !== ownerKey(c)), ...(c.kind ? [{ x: c.x, y: c.y, owner: c.owner, kind: c.kind }] : [])];
    else if (c.op === 'work') next.works = put(next.works, c.x, c.y, c.turnsLeft > 0 ? { x: c.x, y: c.y, kind: c.kind, turnsLeft: c.turnsLeft } : null);
  }
  return canonical(next);
}
