// Подпись клетки под курсором: что это за земля, а мельче — что она даёт и какой уровень. Город подписан самой картой, море — нет.
import type { Game, PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { yieldAt } from './cellYield.ts';
import { word } from './words.ts';

interface Board {
  readonly hidden: readonly string[];
  readonly towns: readonly { readonly x: number; readonly y: number }[];
  readonly levels: Readonly<Record<string, number>>;
}

export interface Label {
  readonly name: string;
  readonly more: string;
}

/** `seen` — из `seenOf`, `board` — снимок на карте. Нечего подписать — `null`. */
export function cellLabel(seen: Game, me: PowerId, { hidden, towns, levels }: Board, x: number, y: number): Label | null {
  const cell = cellAt(seen.board, x, y);
  const key = `${x},${y}`;
  if (!cell?.terrain || cell.terrain.water || hidden.includes(key) || towns.some((t) => t.x === x && t.y === y)) return null;
  const { terrain } = cell;
  const gives = yieldAt(seen, me, cell, levels[key] ?? 0);
  const good = gives?.good ? word('good', gives.good) : gives ? 'не разведано' : terrain.needsSurvey ? 'пусто' : '';
  const more = [good === terrain.name ? '' : good, gives?.level ? `уровень ${gives.level}` : ''].filter(Boolean).join(' · ');
  return { name: terrain.name[0]!.toUpperCase() + terrain.name.slice(1), more };
}

/** Строка SVG под клеткой; `s` — сторона клетки в рисунке, `px` — на экране: буквы одного размера при любом масштабе. */
export function drawLabel({ name, more }: Label, { x, y }: { readonly x: number; readonly y: number }, s: number, px: number): string {
  const one = s / px;
  const [left, top] = [(x + (y & 1) / 2 + 0.5) * s, (y + 1) * s];
  const line = (text: string, size: number, down: number): string => `<text x="${left}" y="${+(top + down * one).toFixed(2)}" font-size="${+(size * one).toFixed(2)}" stroke-width="${+(2.6 * one).toFixed(2)}">${text}</text>`;
  return `<g class="app-label">${line(name, 14, 14)}${more ? line(more, 13, 28) : ''}</g>`;
}
