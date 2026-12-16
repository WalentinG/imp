// Мини-карта: клетка — точка краски владельца, своя страна ярче; рамка — видимая часть большой карты. Касание переносит туда.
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
  const frame = el('i');
  const root = el('div', { className: 'mini', title: 'Мини-карта: коснитесь, чтобы перейти' });
  let [w, h] = [1, 1];
  root.addEventListener('click', (e) => {
    const box = root.getBoundingClientRect();
    const y = Math.min(h - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * h)));
    go(Math.min(w - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * (w + 0.5) - (y & 1) / 2))), y);
  });
  return {
    root,
    show(game, board, me, color) {
      ({ w, h } = game.grid);
      const closed = new Set(board.hidden);
      const dots = game.board.cells.map(({ x, y, terrain, province }) => {
        const dark = closed.has(`${x},${y}`);
        if (!terrain && !dark) return '';
        const owner = province == null ? undefined : board.owners[province];
        return `<rect x="${x + (y & 1) / 2}" y="${y}" width="1.05" height="1.05" fill="${dark ? '#2b2f36' : (owner && color(owner)) || '#e4e1d8'}"${owner === me || dark ? '' : ' opacity="0.6"'}/>`;
      });
      root.innerHTML = `<svg viewBox="0 0 ${w + 0.5} ${h}"><rect width="${w + 0.5}" height="${h}" fill="#9cc3dd"/>${dots.join('')}</svg>`;
      root.append(frame);
    },
    frame({ left, top, cell }, width, height) {
      const part = (from: number, to: number, all: number): [string, string] => {
        const [a, b] = [Math.max(0, from / (all * cell)), Math.min(1, to / (all * cell))];
        return [`${a * 100}%`, `${Math.max(0, b - a) * 100}%`];
      };
      const [x, wide] = part(-left, width - left, w + 0.5);
      const [y, high] = part(-top, height - top, h);
      Object.assign(frame.style, { left: x, top: y, width: wide, height: high });
    },
  };
}
