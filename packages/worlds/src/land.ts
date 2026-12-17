// Ь7: суша — остров Англии и материк. Каждый растёт из своей середины: берётся самая высокая клетка у берега, поэтому он цельный.
import { ALL, EAST, H, NEIGHBORS, OLD, Refusal, W, distances, field, xy, type CellId, type Cells } from './field.ts';
import type { Random } from './random.ts';

export const LAND = 720;
/** Сколько рядов и столбцов у края поля каждого Света всегда море. */
export const MARGIN = 2;
/** Ширина поля Старого Света. */
const WIDE = EAST - OLD;
/** Пролив между островом и материком не уже стольких клеток. */
export const STRAIT = 2;

/** Плавный шум: случайные высоты в узлах через `step` клеток, между узлами — переход. */
function noise(random: Random, step: number): (x: number, y: number) => number {
  const columns = Math.ceil(WIDE / step) + 2;
  const knots = Array.from({ length: columns * (Math.ceil(H / step) + 2) }, random);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x / step);
    const j = Math.floor(y / step);
    const u = ease(x / step - i);
    const at = (row: number): number => knots[row * columns + i]! * (1 - u) + knots[row * columns + i + 1]! * u;
    const v = ease(y / step - j);
    return at(j) * (1 - v) + at(j + 1) * v;
  };
}

export type Point = readonly [number, number];

const OPEN = field(OLD + MARGIN, EAST - MARGIN).filter((id) => xy(id)[1] >= MARGIN && xy(id)[1] < H - MARGIN);

/** Озёр нет: вода, до которой не дойти от угла карты, — тоже суша. */
function filled(land: Cells): Cells {
  const sea = distances(new Set(ALL.filter((id) => !land.has(id))), 0);
  return new Set(ALL.filter((id) => !sea.has(id)));
}

/** Кусок суши в `size` клеток на клетках `open` с серединой в `center`; столбцы середины и шума считаются от `west`; `slope` — насколько ниже земля вдали от неё. */
export function grow(random: Random, open: Cells, size: number, west: number, [cx, cy]: Point, slope: (dx: number, dy: number) => number): Cells {
  const layers = [[9, 1], [4, 0.6], [2, 0.25]].map(([step, weight]) => ({ at: noise(random, step!), weight: weight! }));
  const height = new Map([...open].map((id) => {
    const [column, y] = xy(id);
    const x = column - west + (y & 1) / 2;
    return [id, layers.reduce((sum, { at, weight }) => sum + at(x, y) * weight, 0) - slope(x - cx, y - cy)] as const;
  }));
  const land = new Set<CellId>();
  const shore = new Set([Math.round(cy) * W + west + Math.round(cx)]);
  while (land.size < size) {
    if (!shore.size) throw new Refusal('суше не хватило места');
    const top = [...shore].reduce((a, b) => (height.get(b)! > height.get(a)! ? b : a));
    shore.delete(top);
    land.add(top);
    for (const n of NEIGHBORS[top]!) if (open.has(n) && !land.has(n)) shore.add(n);
  }
  // Засыпанные озёра идут в счёт: столько же последних клеток берега лишние.
  for (const id of [...land].reverse()) {
    if (filled(land).size <= size) break;
    land.delete(id);
  }
  return filled(land);
}

/** Остров в `size` клеток у края карты, остальная суша — материк. */
export function makeLand(random: Random, size: number): { island: Cells; mainland: Cells } {
  const radius = Math.sqrt(size / Math.PI);
  // Середина острова — на рамке, от которой до края карты один его радиус.
  const inset = MARGIN + radius;
  const [wide, high] = [WIDE - 1 - 2 * inset, H - 1 - 2 * inset];
  const way = random() * 2 * (wide + high);
  const [side, rest] = [way >= wide + high, way % (wide + high)];
  const along: Point = rest < wide ? [rest, 0] : [wide, rest - wide];
  const center: Point = side ? [WIDE - 1 - inset - along[0], H - 1 - inset - along[1]] : [inset + along[0], inset + along[1]];
  // Ь45: остров вытянут вдоль своего края карты.
  const [flat, steep] = [0.35, 0.9];
  const [byX, byY] = rest < wide ? [flat, steep] : [steep, flat];
  const island = grow(random, new Set(OPEN), size, OLD, center, (dx, dy) => (byX * dx * dx + byY * dy * dy) / (radius * radius));
  let coast = new Set(island);
  for (let i = 0; i < STRAIT; i++) coast = new Set([...coast].flatMap((id) => [id, ...NEIGHBORS[id]!]));
  const middle: Point = [WIDE / 2 + (WIDE / 2 - center[0]) / 4, H / 2 + (H / 2 - center[1]) / 4];
  const mainland = grow(random, new Set(OPEN.filter((id) => !coast.has(id))), LAND - size, OLD, middle, (dx, dy) => 5 * ((dx / WIDE) ** 2 + (dy / H) ** 2));
  if ([...island].some((id) => mainland.has(id))) throw new Refusal('материк окружил остров');
  return { island, mainland };
}
