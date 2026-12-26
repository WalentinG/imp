// Блеск драгоценностей на карте: у алмаза и самоцвета по очереди вспыхивают грани, по золоту и серебру пробегает блик. Свой слой HTML под отметками; двигает его сам браузер (`transform`, `opacity`), карта при этом не перерисовывается.
import type { Camera, Find } from './atlas.ts';
import { METALS, STONES, iconPlace, spotOf } from './icons.ts';

/** Сторона иконки к ширине рисунка на карте: у него вокруг запас под кайму. Блик вырезан по самой иконке. */
const ICON = 0.905;
/** Где вспыхивает: доли ширины рисунка от его середины, размер и через сколько секунд от начала круга. */
const FACETS = [[-0.27, -0.2, 1, 0], [0.32, -0.12, 0.8, 1.1], [0.03, 0.16, 0.65, 2.1]] as const;

export interface Star {
  readonly left: number;
  readonly top: number;
  readonly size: number;
  /** Начало круга, с: соседи сверкают вразнобой. */
  readonly delay: number;
  /** Слиток, по которому идёт блик; у камней нет. */
  readonly metal?: string;
}

/** Вспышки в точках слоя; `w` и `h` — его размер, что за краем — не нужно. `round` — ширина карты по кругу, 0 — плоская. */
export function starsOf(finds: readonly Find[], at: Camera, w: number, h: number, round: number): Star[] {
  const turns = round ? [-round, 0, round] : [0];
  return finds.filter((f) => STONES.has(f.ore) || METALS.has(f.ore)).flatMap((f) => turns.flatMap((turn) => {
    const [x, y, wide] = [at.left + (f.x + turn) * at.cell, at.top + f.y * at.cell, f.width * at.cell];
    if (x < -wide || y < -wide || x > w + wide || y > h + wide) return [];
    const phase = ((Math.round(f.x) * 7 + Math.round(f.y) * 13) % 17) / 5;
    if (METALS.has(f.ore)) return [{ left: x, top: y, size: wide * ICON, delay: -phase, metal: f.ore }];
    return FACETS.map(([dx, dy, k, late]): Star => ({ left: x + dx * wide, top: y + dy * wide, size: wide * 0.95 * k, delay: late - phase }));
  }));
}

/** Каждая вспышка своей строкой: слой держит прежние узлы, и круг у них не начинается заново. */
export const starTags = (stars: readonly Star[]): string[] =>
  stars.map(({ left, top, size, delay, metal }) => {
    const style = `left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--late:${delay.toFixed(2)}s`;
    if (!metal) return `<i style="${style}"></i>`;
    const spot = spotOf(iconPlace(metal)!);
    return `<b class="sheen" style="${style};-webkit-mask-position:${spot};mask-position:${spot}"></b>`;
  });
