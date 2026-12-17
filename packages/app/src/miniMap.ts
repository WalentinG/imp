// Мини-карта: клетка — точка краски владельца, своя страна ярче; рамка — видимая часть большой карты; на карте по кругу у края она видна с двух сторон. Касание переносит туда.
import type { Game, PowerId } from '@imp/rules';
import type { Camera } from './atlas.ts';
import { el } from './dom.ts';
import type { Snapshot } from './mapData.ts';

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
  root.addEventListener('click', (e) => {
    const box = root.getBoundingClientRect();
    const y = Math.min(h - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * h)));
    go(Math.min(w - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * wide - (y & 1) / 2))), y);
  });
  return {
    root,
    show(game, board, me, color) {
      ({ w, h } = game.grid);
      round = game.board.wrap;
      wide = round ? w : w + 0.5;
      const closed = new Set(board.hidden);
      const dots = game.board.cells.map(({ x, y, terrain, province }) => {
        const dark = closed.has(`${x},${y}`);
        if (!terrain && !dark) return '';
        const owner = province == null ? undefined : board.owners[province];
        return `<rect x="${x + (y & 1) / 2}" y="${y}" width="1.05" height="1.05" fill="${dark ? '#2b2f36' : (owner && color(owner)) || '#e4e1d8'}"${owner === me || dark ? '' : ' opacity="0.6"'}/>`;
      });
      root.innerHTML = `<svg viewBox="0 0 ${wide} ${h}"><rect width="${wide}" height="${h}" fill="#9cc3dd"/>${dots.join('')}</svg>`;
      root.append(...frames.filter(({ turn }) => round || !turn).map(({ box }) => box));
    },
    frame({ left, top, cell }, width, height) {
      const part = (from: number, size: number, all: number, open = false): [string, string] => {
        const [start, end] = [from / (all * cell), (from + size) / (all * cell)];
        // За край замкнутой карты рамка уходит целиком, продолжение — у её копии; у остальных краёв она упирается.
        const [a, b] = open ? [start, end] : [Math.max(0, start), Math.min(1, end)];
        return [`${a * 100}%`, `${Math.max(0, b - a) * 100}%`];
      };
      const [y, high] = part(-top, height, h);
      for (const { turn, box } of frames) {
        const [x, across] = part(-left + turn * wide * cell, width, wide, round);
        Object.assign(box.style, { left: x, top: y, width: across, height: high });
      }
    },
  };
}
