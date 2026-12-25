// Блеск алмазов на карте: у найденного алмаза по очереди вспыхивают грани. Свой слой HTML под отметками; двигает его сам браузер (`transform`, `opacity`), карта при этом не перерисовывается.
import type { Camera, Find } from './atlas.ts';

/** Где вспыхивает: доли ширины рисунка от его середины, размер и через сколько секунд от начала круга. */
const FACETS = [[-0.27, -0.2, 1, 0], [0.32, -0.12, 0.8, 1.1], [0.03, 0.16, 0.65, 2.1]] as const;

export interface Star {
  readonly left: number;
  readonly top: number;
  readonly size: number;
  /** Начало круга, с: соседние алмазы сверкают вразнобой. */
  readonly delay: number;
}

/** Вспышки в точках слоя; `w` и `h` — его размер, что за краем — не нужно. `round` — ширина карты по кругу, 0 — плоская. */
export function starsOf(finds: readonly Find[], at: Camera, w: number, h: number, round: number): Star[] {
  const turns = round ? [-round, 0, round] : [0];
  return finds.filter((f) => f.ore === 'diamonds').flatMap((f) => turns.flatMap((turn) => {
    const [x, y, wide] = [at.left + (f.x + turn) * at.cell, at.top + f.y * at.cell, f.width * at.cell];
    if (x < -wide || y < -wide || x > w + wide || y > h + wide) return [];
    const phase = ((Math.round(f.x) * 7 + Math.round(f.y) * 13) % 17) / 5;
    return FACETS.map(([dx, dy, k, late]): Star => ({ left: x + dx * wide, top: y + dy * wide, size: wide * 0.95 * k, delay: late - phase }));
  }));
}

export const drawStars = (stars: readonly Star[]): string =>
  stars.map((s) => `<i style="left:${s.left.toFixed(1)}px;top:${s.top.toFixed(1)}px;width:${s.size.toFixed(1)}px;height:${s.size.toFixed(1)}px;animation-delay:${s.delay.toFixed(2)}s"></i>`).join('');
