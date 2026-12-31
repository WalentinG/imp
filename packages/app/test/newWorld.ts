// Партия на карте с Новым Светом `packages/rules/test/newWorld.ts`: генератор миров племён пока не даёт.
import assert from 'node:assert/strict';
import type { Order } from '@imp/rules';
import { cellAt, seaZones, type Cell } from '@imp/rules/board';
import type { Discovered, Unit } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import type { Shelf } from '@imp/rules/modules/stock';
import type { Science } from '@imp/rules/modules/technology';
import { newWorld } from '../../rules/test/newWorld.ts';
import { NO_STUDY } from '../src/autoStudy.ts';
import { civilians } from '../src/cellInfo.ts';
import { check, seenOf } from '../src/draft.ts';
import { sail, sailReach } from '../src/forceOrders.ts';
import { endTurn, type Party } from '../src/party.ts';
import { hiddenCells } from '../src/unknown.ts';

export const ME = 'portugal';
export const TRIBE = 'inca';
/** Столица инков: стоит у берега, её видно с моря. */
export const CAPITAL = { x: 40, y: 5 };

/** Португалия с полным складом и двумя науками: посольства и купцы. */
export function start(): Party {
  const game = newWorld();
  const { stock, technology } = game.state.modules as unknown as { stock: Record<string, Shelf>; technology: Record<string, Science> };
  const modules = {
    ...game.state.modules,
    stock: { ...stock, [ME]: { ...stock[ME]!, grain: 900, meat: 300, fish: 100, cloth: 60, paper: 20, castIron: 20, horses: 20, bronze: 20, money: 90_000 } },
    technology: { ...technology, [ME]: { ...technology[ME]!, known: ['diplomaticExpertise', 'merchantCompanies'] } },
  };
  return { game: { ...game, state: { ...game.state, modules } }, me: ME, world: 0, events: [], draft: [], resting: [], asleep: [], rhythm: [], told: {}, study: NO_STUDY, resigned: false, history: [] };
}

export const turn = (party: Party, ...draft: Order[]): Party => endTurn({ ...party, draft });
export const said = (party: Party, order: Order): string => {
  const verdict = check(seenOf(party), order);
  return verdict.ok ? '' : verdict.reason;
};
export const unitOf = (party: Party, kind: string): Unit => civilians(seenOf(party)).units.find((u) => u.power === ME && u.kind === kind)!;
export const isHidden = (party: Party, cell: Cell): boolean => hiddenCells(seenOf(party), ME).has(cell.id);
export const cell = (party: Party, { x, y }: { x: number; y: number }): Cell => cellAt(party.game.board, x, y)!;
export const ships = (party: Party): Ship[] => (seenOf(party).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === ME);

/** Корабли выходят в закрытые воды у инков. Соседние зоны (Й7) закрыты обратно: тестам нужно и знакомое племя, и незнакомое. */
export function landfall(party: Party): Party {
  const { zoneOf } = seaZones(party.game.board);
  const fleet = ships(party);
  const unknown = sailReach(seenOf(party), ME, fleet).open.filter((at) => isHidden(party, cell(party, at)));
  assert.ok(unknown.length > 0, 'неоткрытые воды есть среди целей');
  const coast = zoneOf.get(cell(party, { x: CAPITAL.x, y: CAPITAL.y + 1 }).id);
  const { game, events, ...rest } = turn(party, sail(ME, fleet.map((s) => s.id), unknown.find((at) => zoneOf.get(cell(party, at).id) === coast)!));
  const land = civilians(game);
  const { cells } = game.board;
  const near = (id: number): boolean => zoneOf.get(id) === coast || (!zoneOf.has(id) && cells[id]!.neighbors.some((n) => zoneOf.get(n) === coast));
  const seen = { ...land.seen, [ME]: land.seen[ME]!.filter(near) };
  const told = events.map((e) => (e.type === 'civilians/discovered' && (e.data as Discovered).power === ME ? { ...e, data: { power: ME, cells: (e.data as Discovered).cells.filter(near) } } : e));
  return { ...rest, events: told, game: { ...game, state: { ...game.state, modules: { ...game.state.modules, civilians: { ...land, seen } } } } };
}
