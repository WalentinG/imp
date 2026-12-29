// Открытие Нового Света (Й6–Й9, Й50): конец фазы гражданских, после всех переходов. Видно новое со следующего хода.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { seaZones, type CellId } from '../../board/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import type { Battle } from '../army/api.ts';
import { NAVY, type NavyState } from '../navy/api.ts';
import { POLITICS, newWorld, rulerOf, type PoliticsState } from '../politics/api.ts';
import type { CiviliansState, Discovered } from './api.ts';
import { hiddenFrom, newShores } from './hidden.ts';

/** Корабли и старатели открывают земли своей державе, область любой державы и её колония открыты всем целиком; старатель разведывает клетку, на которой стоит. Меняет `state`. */
export function explore(state: CiviliansState, { board, settings, read, events: before }: PhaseCtx<CiviliansState>): GameEvent[] {
  const lands = newWorld(settings);
  if (!lands.size) return [];
  const events: GameEvent[] = [];
  const shores = newShores(board, settings);
  const politics = read<PoliticsState>(POLITICS);
  const { ships } = read<NavyState>(NAVY);
  // Й50: область, которую держава захватила или получила, открыта всем державам.
  const held = [...lands].filter((p) => settings.powers.includes(rulerOf(politics, p) ?? '')).flatMap((p) => board.provinces.get(p)!.cells);
  const around = (cells: readonly CellId[]): CellId[] => [...cells, ...cells.flatMap((id) => board.cells[id]!.neighbors)];

  const open = (power: PowerId, cells: readonly CellId[]): void => {
    const hidden = hiddenFrom(board, settings, state, power);
    const fresh = [...new Set(cells)].filter((id) => hidden.has(id)).sort((a, b) => a - b);
    if (!fresh.length) return;
    state.seen[power] = [...state.seen[power]!, ...fresh].sort((a, b) => a - b);
    events.push({ type: 'civilians/discovered', data: { power, cells: fresh } satisfies Discovered });
  };

  for (const power of settings.powers) {
    // Й7: корабль — свою зону, соседние с ней и сушу рядом с ними; дальше соседних не видит.
    const { cells, zoneOf, near } = seaZones(board);
    const zones = new Set(ships.flatMap((s) => (s.owner === power && s.at !== undefined ? [s.at, ...near[s.at - 1]!] : [])).filter((zone) => shores.has(zone)));
    const sighted = [...zones].flatMap((zone) => around(cells[zone - 1]!).filter((id) => zoneOf.get(id) === zone || !board.cells[id]!.terrain!.water));
    const scouts = state.units.filter((u) => u.power === power && u.kind === 'explorer' && lands.has(board.cells[u.cell]!.province)).map((u) => u.cell);
    // Й50: кто бился за область, видит её город, а с ним и гарнизон.
    const fought = before.filter((e) => e.type === 'army/battle' && (e.data as Battle).attacker === power).flatMap((e) => board.provinces.get((e.data as Battle).province)!.town ?? []).filter((c) => lands.has(board.cells[c]!.province));
    open(power, [...sighted, ...around(scouts), ...held, ...fought]); // Й8
    // Й9: разведка клетки в Новом Свете — без приказа, в тот же ход.
    for (const cell of scouts) {
      if (!board.cells[cell]!.terrain!.needsSurvey || state.surveys[power]![cell] !== undefined) continue;
      const found = state.deposits[cell] ?? null;
      state.surveys[power]![cell] = found;
      events.push({ type: 'civilians/surveyed', data: { power, cell, found } });
    }
  }
  return events;
}
