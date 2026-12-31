// Чужой гарнизон на клетке: какие полки и в какой силе. Берётся из партии глазами игрока: закрытого там нет.
import type { Game, PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { REGIMENTS, type RegimentKind } from '@imp/rules/content';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { regimentHealth } from './forceHealth.ts';
import { strangerRow } from './foreignFleet.ts';
import { hiddenCells } from './unknown.ts';
import { word } from './words.ts';

export interface GuardKind {
  readonly kind: RegimentKind;
  readonly count: number;
  /** Средняя сила, %. */
  readonly strength: number;
}

/** Чужие полки, что стоят на этой клетке, по видам, новые виды первыми; нет их или не видно — пусто. */
export function foreignGuard(seen: Game, me: PowerId, x: number, y: number): GuardKind[] {
  const cell = cellAt(seen.board, x, y);
  const home = cell && seen.board.provinces.get(cell.province);
  if (!cell || !home || (home.town ?? home.cells[0]) !== cell.id || hiddenCells(seen, me).has(cell.id)) return [];
  const here = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner !== me && r.province === cell.province);
  const order = Object.keys(REGIMENTS) as RegimentKind[];
  return [...new Set(here.map((r) => r.kind))].sort((a, b) => order.indexOf(b) - order.indexOf(a)).map((kind) => {
    const same = here.filter((r) => r.kind === kind);
    return { kind, count: same.length, strength: Math.round(same.reduce((n, r) => n + regimentHealth(r).strength, 0) / same.length) };
  });
}

/** Раздел «Гарнизон» карточки чужого города. */
export const guardRows = (guard: readonly GuardKind[]): HTMLElement[] =>
  !guard.length ? [] : [
    el('div', { className: 'fsec' }, el('span', { textContent: 'Гарнизон' }), el('small', { textContent: String(guard.reduce((n, g) => n + g.count, 0)) })),
    ...guard.map(({ kind, count, strength }) => strangerRow(figure('regiments', kind, `arm:${REGIMENTS[kind].arm}`), word('regiment', kind), count, strength, 'сила')),
  ];
