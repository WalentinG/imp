// Приказы `sail` и `mission` (Щ18–Щ22): проверки.

import { OK, no, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { cellAt, coastTouches, portZone, type CellId } from '../../board/index.ts';
import { COURAGES, MISSION_KINDS } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { CIVILIANS, type CiviliansState } from '../civilians/api.ts';
import { DIPLOMACY, atWar, noWarWith, uncharted, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, capitalCells, ownerOf, rulerOf, type PoliticsState } from '../politics/api.ts';
import { NAVY, placeOf, type NavyState, type Place, type Ship } from './api.ts';
import { speedOf } from './battle.ts';
import { stepsBetween, zoneAt } from './route.ts';

type Fleet = readonly DeepReadonly<Ship>[];

/** Корабли приказа: те же отказы, что у `refit`. */
function named(order: Order, ctx: ReadCtx): Fleet | string {
  const { power, ships } = order;
  if (!Array.isArray(ships) || !ships.length) return 'нет кораблей';
  if (new Set(ships).size < ships.length) return 'корабль назван дважды';
  const own = ctx.read<NavyState>(NAVY).ships;
  const found = ships.map((id) => own.find((s) => s.id === id && s.owner === power));
  return found.every((s) => s) ? (found as Fleet) : 'нет такого корабля';
}

/** Все корабли в одном месте: дома или в одной зоне. */
const together = (ships: Fleet): Place | null => (new Set(ships.map(placeOf)).size === 1 ? placeOf(ships[0]!) : null);

const badCourage = ({ courage }: Order): boolean => courage !== undefined && !COURAGES.includes(courage as never);

/** { order: 'sail', ships: ['portugal-carrack-1'], to: [3, 1], courage: 'bold' } или to: 'home'. */
export function checkSail(order: Order, ctx: ReadCtx): Verdict {
  if (badCourage(order)) return no('нет такой смелости');
  const ships = named(order, ctx);
  if (typeof ships === 'string') return no(ships);
  const from = together(ships);
  if (from === null) return no('корабли не в одном месте');
  const to: Place | null = order.to === 'home' ? 'home' : zoneAt(ctx.board, order.to);
  if (to === null) return no('это не море');
  if (to === from) return no('корабли уже там');
  const steps = stepsBetween(ctx.board, ctx.read<PoliticsState>(POLITICS), order.power, from, to);
  return steps !== null && steps <= speedOf(ships) ? OK : no('не доплыть');
}

/** Порты держав: столицы и построенные порты. */
const isPort = (ctx: ReadCtx, cell: CellId): boolean => capitalCells(ctx.board, ctx.read<PoliticsState>(POLITICS)).includes(cell) || ctx.read<CiviliansState>(CIVILIANS).ports.includes(cell);

/** Блокада: порт державы-врага, который выходит в эту зону. */
function checkPort(order: Order, ctx: ReadCtx, zone: Place): Verdict {
  const at = Array.isArray(order.port) && order.port.length === 2 ? cellAt(ctx.board, order.port[0] as number, order.port[1] as number) : undefined;
  if (!at || !isPort(ctx, at.id)) return no('здесь нет порта');
  if (portZone(ctx.board, at.id) !== zone) return no('порт не у этой зоны');
  const owner = ownerOf(ctx.board, ctx.read<PoliticsState>(POLITICS), at.id);
  if (owner === null || owner === order.power || !ctx.settings.powers.includes(owner)) return no('порт не врага-державы');
  return atWar(ctx.read<DiplomacyState>(DIPLOMACY), order.power, owner) ? OK : no(`войны с ${owner} нет`);
}

/** Высадка: область, чей берег касается зоны; своя не годится, ничья годится. */
function checkShore(order: Order, ctx: ReadCtx, zone: number): Verdict {
  const to = order.to;
  if (typeof to !== 'number' || !ctx.board.provinces.has(to)) return no('нет такой области');
  if (uncharted(ctx, order.power, to)) return no('область не открыта'); // Й16
  if (!coastTouches(ctx.board, to, zone)) return no('берег не у этой зоны');
  const owner = ctx.read<PoliticsState>(POLITICS).owners[to] ?? null;
  if (rulerOf(ctx.read<PoliticsState>(POLITICS), to) === order.power) return no('область своя');
  const friend = noWarWith(ctx, order.power, to, owner);
  return friend ? no(`войны с ${friend} нет`) : OK;
}

/** { order: 'mission', ships, kind: 'patrol', courage: 'bold' }; блокада — ещё `port: [x, y]`, высадка — `to: область`. */
export function checkMission(order: Order, ctx: ReadCtx): Verdict {
  const { kind } = order;
  if (!MISSION_KINDS.includes(kind as never)) return no('нет такого задания');
  if (badCourage(order)) return no('нет такой смелости');
  const ships = named(order, ctx);
  if (typeof ships === 'string') return no(ships);
  if (ships.some((s) => s.at === undefined)) return no('корабль дома'); // Щ22
  const zone = together(ships);
  if (zone === null) return no('корабли не в одном месте');
  if (kind === 'blockade') return checkPort(order, ctx, zone);
  return kind === 'landing' ? checkShore(order, ctx, zone as number) : OK;
}
