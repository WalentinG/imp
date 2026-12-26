// Сетка поля: шестиугольники острым углом вверх, нечётные ряды сдвинуты вправо. Клетка — число r * w + c.

export const col = (w: number, cell: number): number => cell % w;
export const row = (w: number, cell: number): number => Math.floor(cell / w);
export const cellAt = (w: number, c: number, r: number): number => r * w + c;

const EVEN = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]] as const;
const ODD = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]] as const;

export function neighbors(w: number, h: number, cell: number): number[] {
  const c = col(w, cell), r = row(w, cell);
  const out: number[] = [];
  for (const [dc, dr] of r % 2 ? ODD : EVEN) {
    const nc = c + dc, nr = r + dr;
    if (nc >= 0 && nc < w && nr >= 0 && nr < h) out.push(cellAt(w, nc, nr));
  }
  return out;
}

export function distance(w: number, a: number, b: number): number {
  const ar = row(w, a), br = row(w, b);
  const ax = col(w, a) - ((ar - (ar & 1)) >> 1), bx = col(w, b) - ((br - (br & 1)) >> 1);
  const dx = ax - bx, dz = ar - br;
  return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
}
