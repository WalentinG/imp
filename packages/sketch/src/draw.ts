// Рисунок мира: SVG строкой. Слои — группы с id `sk-<имя>`, их можно прятать и заменять по одному.
import { drawGame } from './drawGame.ts';
import { drawLand, symbols } from './drawLand.ts';
import { drawBands, drawLabels, drawNames, drawTint } from './drawRealms.ts';
import { makeScene } from './scene.ts';
import type { World } from './world.ts';

export interface RenderOptions {
  /** Сторона клетки в точках, по умолчанию 40. */
  readonly cell?: number;
  /** Тонкие линии клеток. */
  readonly grid?: boolean;
  /** Границы областей. */
  readonly borders?: boolean;
  /** Заливка земли цветом страны. */
  readonly tint?: boolean;
  /** Чьими глазами карта: земля этой державы яркая, с толстой каймой, чужая приглушена. */
  readonly me?: string;
  /** Своя картинка отряда вместо фигурки: SVG в рамке 26×30. */
  readonly unitArt?: (kind: string, color: string) => string;
}

/** Чистая функция: тот же мир и те же настройки дают ту же строку. */
export function renderWorld(world: World, options: RenderOptions = {}): string {
  const scene = makeScene(world, options.cell ?? 40, options.me);
  const [width, height] = [(world.land.w + 0.5) * scene.s, world.land.h * scene.s];
  const land = drawLand(scene, { grid: options.grid ?? true, borders: options.borders ?? true });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="sans-serif" pointer-events="none">` +
    `<defs>${symbols()}</defs><rect width="${width}" height="${height}" fill="#9cc3dd"/>` +
    land.ground + ((options.tint ?? true) ? drawTint(scene) : '') + land.lines + drawBands(scene) + land.cover + drawNames(scene) +
    drawGame(scene, options.unitArt) +
    drawLabels(scene) +
    '</svg>'
  );
}

/** Клетка под точкой рисунка (в точках viewBox) или null за краем. */
export function cellAt(world: World, px: number, py: number, cell = 40): { x: number; y: number } | null {
  const y = Math.floor(py / cell);
  const x = Math.floor(px / cell - (y & 1) / 2);
  return x >= 0 && x < world.land.w && y >= 0 && y < world.land.h ? { x, y } : null;
}
