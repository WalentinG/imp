// Мини-карта: клетка — точка краски владельца, своя страна ярче; рамка — видимая часть большой карты; на карте по кругу у края она видна с двух сторон. Касание переносит туда.
// Показана только открытая суша с полями воды вокруг: закрытый Новый Свет не съедает её тёмной пустотой.
import type { Game, PowerId } from '@imp/rules';
import type { Camera } from './atlas.ts';
import { el } from './dom.ts';
import type { Snapshot } from './mapData.ts';

/** Поле воды вокруг открытой суши, в клетках. */
const MARGIN = 3;

/** Часть карты на мини-карте: столбцы `x0…x0+cw` (на карте по кругу — через край), ряды `y0…y0+ch`. */
export interface Span {
  readonly x0: number;
  readonly cw: number;
  readonly y0: number;
  readonly ch: number;
}

/** Где открытая суша. На карте по кругу полоса начинается после самого широкого пустого промежутка, поэтому суша через край не рвётся. */
export function openSpan(land: readonly { x: number; y: number }[], w: number, h: number, round: boolean): Span {
  if (!land.length) return { x0: 0, cw: round ? w : w + 0.5, y0: 0, ch: h };
  const rows = land.map((c) => c.y);
  const y0 = Math.max(0, Math.min(...rows) - MARGIN);
  const ch = Math.min(h, Math.max(...rows) + MARGIN + 1) - y0;
  const cols = [...new Set(land.map((c) => c.x))].sort((a, b) => a - b);
  if (!round) {
    const x0 = Math.max(0, cols[0]! - MARGIN);
    return { x0, cw: Math.min(w + 0.5, cols.at(-1)! + 1.5 + MARGIN) - x0, y0, ch };
  }
  // Самый широкий промежуток между занятыми столбцами по кругу.
  let [gap, after] = [-1, cols[0]!];
  cols.forEach((c, i) => {
    const next = i + 1 < cols.length ? cols[i + 1]! : cols[0]! + w;
    if (next - c > gap) [gap, after] = [next - c, next % w];
  });
  const cw = Math.min(w, w - gap + 1 + 0.5 + 2 * MARGIN);
  return { x0: cw === w ? 0 : (after - MARGIN + w) % w, cw, y0, ch };
}

export interface MiniMap {
  readonly root: HTMLElement;
  show(game: Game, board: Snapshot, me: PowerId, color: (owner: string) => string | null): void;
  frame(at: Camera, width: number, height: number): void;
}

export function miniMap(go: (x: number, y: number) => void): MiniMap {
  /** Рамка и её копии слева и справа: у плоской карты они за краем. */
  const frames = [0, -1, 1].map((turn) => ({ turn, box: el('i') }));
  const root = el('div', { className: 'mini', title: 'Мини-карта: коснитесь, чтобы перейти' });
  /** Клеток в ширину: у плоской карты ещё половина — на сдвиг нечётных рядов. */
  let [w, h, wide] = [1, 1, 1];
  let round = false;
  let span: Span = { x0: 0, cw: 1, y0: 0, ch: 1 };
  root.addEventListener('click', (e) => {
    const box = root.getBoundingClientRect();
    const y = Math.min(h - 1, Math.max(0, span.y0 + Math.floor(((e.clientY - box.top) / box.height) * span.ch)));
    const x = Math.floor(span.x0 + ((e.clientX - box.left) / box.width) * span.cw - (y & 1) / 2);
    go(round ? (x + w) % w : Math.min(w - 1, Math.max(0, x)), y);
  });
  return {
    root,
    show(game, board, me, color) {
      ({ w, h } = game.grid);
      round = game.board.wrap;
      wide = round ? w : w + 0.5;
      const closed = new Set(board.hidden);
      span = openSpan(game.board.cells.filter((c) => c.terrain && !c.terrain.water && !closed.has(`${c.x},${c.y}`)), w, h, round);
      /** Столбец клетки на мини-карте: на карте по кругу — от начала полосы. */
      const col = (x: number): number => (round ? (x - span.x0 + w) % w : x - span.x0);
      const dots = game.board.cells.map(({ x, y, terrain, province }) => {
        const dark = closed.has(`${x},${y}`);
        if (!terrain && !dark) return '';
        if (y < span.y0 || y >= span.y0 + span.ch) return '';
        const at = col(x) + (y & 1) / 2;
        if (at < -1 || at > span.cw) return '';
        const owner = province == null ? undefined : board.owners[province];
        return `<rect x="${at}" y="${y - span.y0}" width="1.05" height="1.05" fill="${dark ? '#2b2f36' : (owner && color(owner)) || '#e4e1d8'}"${owner === me || dark ? '' : ' opacity="0.6"'}/>`;
      });
      root.style.setProperty('--r', String(span.cw / span.ch));
      root.innerHTML = `<svg viewBox="0 0 ${span.cw} ${span.ch}" preserveAspectRatio="none"><rect width="${span.cw}" height="${span.ch}" fill="#9cc3dd"/>${dots.join('')}</svg>`;
      root.append(...frames.filter(({ turn }) => round || !turn).map(({ box }) => box));
    },
    frame({ left, top, cell }, width, height) {
      /** Доля мини-карты: `from` и `size` — в точках большой карты. */
      const part = (from: number, size: number, start: number, all: number, open = false): [string, string] => {
        const [a0, b0] = [from / cell - start, (from + size) / cell - start].map((n) => n / all) as [number, number];
        // За край замкнутой карты рамка уходит целиком, продолжение — у её копии; у остальных краёв она упирается.
        const [a, b] = open ? [a0, b0] : [Math.max(0, a0), Math.min(1, b0)];
        return [`${a * 100}%`, `${Math.max(0, b - a) * 100}%`];
      };
      const [y, high] = part(-top, height, span.y0, span.ch);
      for (const { turn, box } of frames) {
        // На карте по кругу рамка — от начала полосы, по кругу.
        const shift = round ? ((((-left / cell - span.x0) % w) + w) % w) + span.x0 + turn * w : -left / cell;
        const [x, across] = part(shift * cell, width, span.x0, span.cw, round);
        Object.assign(box.style, { left: x, top: y, width: across, height: high });
      }
    },
  };
}
