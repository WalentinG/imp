// Что умеет выбранный отряд: список работ с ценой, сроком и клетками, где каждая ждёт. DOM здесь нет, рисует `serviceList.ts`.
import type { Game, Order } from '@imp/rules';
import { cellAt, type Cell } from '@imp/rules/board';
import { DEPOSITS, LEVEL_WORK, NEW_WORLD_DEPOSITS, RAIL_WORK, TOWN_WORK, roadWork, type Good } from '@imp/rules/content';
import { levelOf, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, ownerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { civilians } from './cellInfo.ts';
import { offerAt } from './lots.ts';
import { plain } from './orderWords.ts';
import { choices, specOf, workAt } from './unitOrders.ts';
import { word } from './words.ts';

export interface Service {
  readonly key: string;
  /** Иконка листа или `sign:` — значок, который стоит на карте. */
  readonly sign: string;
  readonly label: string;
  readonly cost: Readonly<Partial<Record<string, number>>>;
  /** Срок в ходах; у дороги зависит от местности. */
  readonly turns: readonly [least: number, most: number] | null;
  /** Клетки, где это можно начать сейчас. */
  readonly works: readonly Order[];
  /** Что здесь можно найти. */
  readonly finds: readonly string[];
  /** Делается на своей клетке: касание строки и есть приказ. */
  readonly here: Order | null;
  /** Почему нельзя. */
  readonly why: string | null;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const base: Omit<Service, 'key' | 'sign' | 'label'> = { cost: {}, turns: null, works: [], finds: [], here: null, why: null };
const cellOf = (seen: Game, order: Order): Cell => cellAt(seen.board, Number(order.x), Number(order.y))!;

/** Что даёт клетка: товар или разведанная руда. */
export const goodAt = (seen: Game, unit: Unit, cell: Cell): Good | null =>
  ((cell.terrain?.needsSurvey ? civilians(seen).surveys[unit.power]?.[cell.id] : cell.terrain?.resource) as Good | null | undefined) ?? null;

/** Строитель: по строке на товар и уровень. Чего сейчас нельзя нигде — бледно и с причиной. */
function building(seen: Game, unit: Unit, works: readonly Order[]): Service[] {
  const land = civilians(seen);
  const open = new Map<string, Order[]>();
  const shut = new Map<string, string>();
  const keyOf = (cell: Cell): string => `${goodAt(seen, unit, cell)}:${levelOf(land, cell.id) + 1}`;
  for (const order of works.filter((o) => o.order === 'improve')) open.set(keyOf(cellOf(seen, order)), [...(open.get(keyOf(cellOf(seen, order))) ?? []), order]);
  for (const cell of seen.board.cells) {
    if (!cell.terrain || !goodAt(seen, unit, cell) || levelOf(land, cell.id) >= cell.terrain.maxLevel || ownerOf(seen.board, seen.state.modules[POLITICS] as PoliticsState, cell.id) !== unit.power) continue;
    const key = keyOf(cell);
    if (open.has(key) || shut.has(key)) continue;
    const { verdict } = workAt(seen, unit, cell.x, cell.y);
    if (!verdict.ok && /наука|материал/.test(verdict.reason)) shut.set(key, plain(verdict.reason));
  }
  const row = (key: string, more: Partial<Service>): Service => {
    const [good, level] = key.split(':') as [string, string];
    const spec = LEVEL_WORK[Number(level)]!;
    return { ...base, key, sign: good, label: `${word('good', good)} ${ROMAN[Number(level)]}`, cost: spec.cost, turns: [spec.turns, spec.turns], ...more };
  };
  const towns = works.filter((o) => o.order === 'town');
  return [
    ...[...open].map(([key, list]) => row(key, { works: list })),
    ...(towns.length ? [{ ...base, key: 'town', sign: 'town', label: 'город', cost: TOWN_WORK.cost, turns: [TOWN_WORK.turns, TOWN_WORK.turns] as const, works: towns }] : []),
    ...[...shut].map(([key, why]) => row(key, { why })),
  ];
}

/** Путь по соседним клеткам: дорога или рельсы. */
function paving(seen: Game, unit: Unit, works: readonly Order[], kind: 'road' | 'rail'): Service {
  const from = seen.board.cells[unit.cell]!;
  const turns = works.map((o) => (kind === 'rail' ? RAIL_WORK : roadWork(from.code, cellOf(seen, o).code)).turns);
  const near = from.neighbors.map((id) => seen.board.cells[id]!).filter((c) => c.terrain && !c.terrain.water);
  const refusal = works.length ? null : near.map((c) => workAt(seen, unit, c.x, c.y).verdict).find((v) => !v.ok);
  const spec = kind === 'rail' ? RAIL_WORK : roadWork(from.code, from.code);
  return { ...base, key: kind, sign: `sign:${kind}`, label: kind === 'rail' ? 'рельсы' : 'дорога', cost: spec.cost, turns: turns.length ? [Math.min(...turns), Math.max(...turns)] : [spec.turns, spec.turns], works, why: refusal && !refusal.ok ? plain(refusal.reason) : null };
}

/** Что инженер ставит на своей клетке. */
const placing = (seen: Game, unit: Unit): Service[] =>
  choices(seen, unit).map(({ label, order, verdict }) => {
    const spec = specOf(seen, order);
    return { ...base, key: order.order, sign: order.order, label: label.toLowerCase(), cost: spec?.cost ?? {}, turns: spec && [spec.turns, spec.turns], here: verdict.ok ? order : null, why: verdict.ok ? null : plain(verdict.reason) };
  });

const LANDS: readonly (readonly [code: string, label: string])[] = [['M', 'горы'], ['b', 'холмы'], ['w', 'болота'], ['d', 'пустыня']];

/** Исследователь: где ещё не искали и что там бывает. */
function searching(seen: Game, works: readonly Order[]): Service[] {
  const lands = LANDS.map(([code, label]) => {
    const list = works.filter((o) => o.order === 'prospect' && cellOf(seen, o).code === code);
    const finds = (DEPOSITS[code] ?? NEW_WORLD_DEPOSITS[code])?.kinds.map(([ore]) => ore) ?? [];
    return { ...base, key: code, sign: `terrain:${code}`, label, works: list, finds, why: list.length ? null : 'всё разведано' };
  }).filter((s) => s.works.length || s.key !== 'd');
  const edge = works.filter((o) => o.order === 'move');
  return edge.length ? [...lands, { ...base, key: 'edge', sign: 'Карта', label: 'новые земли', works: edge }] : lands;
}

/** Купец: что продают и почём. */
function buying(seen: Game, unit: Unit, works: readonly Order[]): Service[] {
  const rows = new Map<string, Service>();
  for (const order of works) {
    const offer = offerAt(seen, unit.power, cellOf(seen, order));
    if (offer) rows.set(offer.good, { ...base, key: offer.good, sign: offer.good, label: word('good', offer.good), cost: { money: offer.price }, works: [...(rows.get(offer.good)?.works ?? []), order] });
  }
  return [...rows.values()];
}

/** `works` — ответ `targets`: где отряду есть работа касанием. */
export function services(seen: Game, unit: Unit, works: readonly Order[]): Service[] {
  switch (unit.kind) {
    case 'builder': return building(seen, unit, works);
    case 'engineer': return [paving(seen, unit, works, 'road'), ...placing(seen, unit)];
    case 'railBuilder': return [paving(seen, unit, works, 'rail')];
    case 'explorer': return searching(seen, works);
    case 'merchant': return buying(seen, unit, works);
    default: return [];
  }
}

/** Значок работы на карте — тот же, что в списке: у строителя и купца товар клетки. */
export function signOf(seen: Game, unit: Unit, order: Order): string {
  if (order.order !== 'improve' && order.order !== 'buy') return order.order;
  return goodAt(seen, unit, cellOf(seen, order)) ?? order.order;
}
