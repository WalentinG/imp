// Чужой флот, которого коснулись: чей, где стоит, какие корабли, их корпус и огонь. Берётся из партии глазами игрока: чужих заданий, кроме высадки, там нет (Щ53).
import { shipCell, type Game, type PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { SHIPS, type ShipKind } from '@imp/rules/content';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { holdsText } from './forceCard.ts';
import { shipHealth } from './forceHealth.ts';
import type { Point } from './forceOrders.ts';
import { hpBar } from './forceTiles.ts';
import { provinceName } from './places.ts';
import { flagImg } from './signView.ts';
import { hiddenCells } from './unknown.ts';
import { powerName, word } from './words.ts';

/** Клетка флота и чей он. */
export interface Stranger extends Point {
  readonly owner: PowerId;
}

export interface ForeignFleet {
  readonly owner: PowerId;
  readonly war: boolean;
  readonly port: boolean;
  /** Сумма огня и трюмов — те же числа, что в письме о высадке. */
  readonly fire: number;
  readonly holds: number;
  /** По видам, сильные первыми; `hull` — средняя целость корпуса, %. */
  readonly kinds: readonly { readonly kind: ShipKind; readonly count: number; readonly hull: number }[];
  /** Область, у которой флот держит высадку. */
  readonly landing: string | null;
}

/** Что игрок знает о чужом флоте на клетке; флота нет или клетка закрыта — `null`. */
export function foreignFleet(seen: Game, me: PowerId, { x, y, owner }: Stranger): ForeignFleet | null {
  const cell = cellAt(seen.board, x, y);
  if (!cell || owner === me || hiddenCells(seen, me).has(cell.id)) return null;
  const berth = shipCell(seen, me);
  const home = capitalOf(seen.state.modules[POLITICS] as PoliticsState, owner);
  const ships = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === owner && (berth(s) ?? home) === cell.id) as Ship[];
  if (!ships.length) return null;
  const sum = (list: readonly Ship[], pick: (s: Ship) => number): number => list.reduce((n, s) => n + pick(s), 0);
  const kinds = [...new Set(ships.map((s) => s.kind))].sort((a, b) => SHIPS[b].fire - SHIPS[a].fire).map((kind) => {
    const same = ships.filter((s) => s.kind === kind);
    return { kind, count: same.length, hull: Math.round(sum(same, (s) => shipHealth(s).strength) / same.length) };
  });
  const target = ships.find((s) => s.mission?.kind === 'landing')?.mission?.to;
  return {
    owner, kinds,
    war: (seen.state.modules[DIPLOMACY] as DiplomacyState).wars.some(([a, b]) => (a === me && b === owner) || (b === me && a === owner)),
    port: ships.every((s) => s.at === undefined),
    fire: sum(ships, (s) => SHIPS[s.kind].fire),
    holds: sum(ships, (s) => SHIPS[s.kind].holds),
    landing: target === undefined ? null : provinceName(seen, me, target),
  };
}

/** Шапка: флаг, держава, где флот и воюет ли она с игроком. */
export const fleetHead = (f: ForeignFleet): HTMLElement =>
  el('div', { className: 'about foefleet' }, flagImg(f.owner), el('div', {}, el('h3', { textContent: `Флот: ${powerName(f.owner)}` }),
    el('p', { className: 'where', textContent: [f.port ? 'в порту' : 'в море', f.war ? 'война' : ''].filter(Boolean).join(' · ') })));

/** Строка на вид: рисунок, имя, полоска целости, сколько их. */
export const strangerRow = (art: HTMLElement, name: string, count: number, strength: number, says: string): HTMLElement =>
  el('div', { className: 'foerow' }, art, el('span', { title: `${says} ${strength}%` }, el('b', { textContent: titled(name) }), hpBar(strength)), el('b', { textContent: `×${count}` }));

/** Корабли строкой на вид, под ними — огонь и трюмы всего флота. */
export const fleetRows = (f: ForeignFleet): HTMLElement[] => [
  ...f.kinds.map(({ kind, count, hull }) => strangerRow(figure('ships', kind, `ship:${SHIPS[kind].class}`), word('ship', kind), count, hull, 'корпус')),
  el('p', { className: 'foesum', textContent: `Огонь ${f.fire} · ${holdsText(f.holds)}` }),
  ...(f.landing ? [el('p', { className: 'foesum', textContent: `Готовит высадку: ${f.landing}` })] : []),
];
