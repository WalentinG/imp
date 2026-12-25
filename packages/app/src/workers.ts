// Отряды за работой: кадры карты по кругу — у каждого вида свой порядок, без остановок. Свой слой SVG под отметками; у каждого свой сдвиг по времени.
import type { Chosen, Portrait } from './atlas.ts';
import type { DraftBoard } from './draftMarks.ts';
import type { MapBoard } from './mapData.ts';

/** Кто делает стройку этого вида. */
const HANDS: Readonly<Record<string, string>> = { level: 'builder', town: 'builder', road: 'engineer', port: 'engineer', fort: 'engineer', survey: 'explorer', prospect: 'explorer' };

/** Снимок, где у отрядов сказано, чем заняты: `work` — его стройка на этой клетке, `sleep` — спит. Стоящий ждёт. */
export function posed<T extends Pick<MapBoard, 'units' | 'works'> & DraftBoard>(board: T, sleeping: readonly Chosen[]): T {
  const key = (x: number, y: number, kind: string | undefined): string => `${x},${y},${kind}`;
  const busy = new Set([...board.works, ...board.plans.works].map((w) => key(w.x, w.y, HANDS[w.kind])));
  // Дороги черновика — не стройки: их ведёт инженер с приказом на одном из концов.
  const roads = new Set(board.plans.roads.flatMap(([ax, ay, bx, by]) => [key(ax, ay, 'engineer'), key(bx, by, 'engineer')]));
  const works = (u: T['units'][number]): boolean => busy.has(key(u.x, u.y, u.kind)) || ('ordered' in u && roads.has(key(u.x, u.y, u.kind)));
  const naps = new Set(sleeping.map((s) => `${key(s.x, s.y, s.kind)},${s.owner}`));
  const pose = (u: T['units'][number]): string | null => (naps.has(`${key(u.x, u.y, u.kind)},${u.owner}`) ? 'sleep' : works(u) ? 'work' : null);
  return { ...board, units: board.units.map((u) => ({ ...u, ...(pose(u) && { pose: pose(u) }) })) };
}

type Show = readonly (readonly [number, number])[];
/** Удар: замах держится `lift` мс, потом вниз, удар, подъём. */
const stroke = (lift: number): Show => [[0, lift], [1, 90], [2, 230], [3, 190]];
/** Номер кадра и сколько он держится, мс. Строитель: замах, удары без остановки, замах то короче, то длиннее. Инженер: наводит прибор, смотрит, правит треногу, смотрит, записывает. Исследователь: ведёт трубой сверху вниз, приседает и встаёт. Дольше 0,8 с кадр не стоит: иначе кажется, что игра зависла. */
const SHOWS: Readonly<Record<string, Show>> = {
  builder: [...stroke(300), ...stroke(380), ...stroke(300), ...stroke(460)],
  engineer: [[0, 500], [1, 700], [2, 600], [1, 600], [0, 400], [1, 600], [3, 750]],
  explorer: [[0, 600], [1, 650], [2, 550], [3, 750], [2, 300], [1, 500]],
};
const showOf = (kind: string): Show => SHOWS[kind] ?? SHOWS.builder!;
const loopOf = (kind: string): number => showOf(kind).reduce((sum, [, ms]) => sum + ms, 0);

/** Какой кадр виден в миг `ms`. */
export function frameAt(kind: string, ms: number): number {
  const loop = loopOf(kind);
  let left = ((ms % loop) + loop) % loop;
  for (const [frame, long] of showOf(kind)) {
    if (left < long) return frame;
    left -= long;
  }
  return 0;
}

/** Сдвиг по клетке: соседи не бьют в лад. */
export const phaseOf = ({ x, y, kind }: Pick<Chosen, 'x' | 'y' | 'kind'>): number => ((x * 7 + y * 13) % 17) * (loopOf(kind) / 17);

/** Кадры всех, кто работает; видимый выбирает `beat`. `s` — сторона клетки. */
export const drawWorkers = (all: readonly { readonly at: Chosen; readonly frames: readonly Portrait[] }[], s: number): string =>
  all.map(({ at, frames }) => `<g data-kind="${at.kind}" data-phase="${phaseOf(at)}">${frames.map(({ image, x, y, width, height }, n) => `<image href="${image}" x="${x * s}" y="${y * s}" width="${width * s}" height="${height * s}"${n === 3 ? '' : ' visibility="hidden"'}/>`).join('')}</g>`).join('');

let timer: ReturnType<typeof setInterval> | undefined;

/** Включать каждому его кадр. На скрытой вкладке слой стоит, без движения в настройках — тоже. Слой один: новый экран партии сменяет прежний. */
export function beatWorkers(layer: SVGElement): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  clearInterval(timer);
  timer = setInterval(() => {
    if (document.hidden || !layer.childElementCount || !layer.getClientRects().length) return;
    for (const worker of layer.children) {
      const { kind, phase } = (worker as SVGElement).dataset;
      const frame = still.matches ? 3 : frameAt(kind!, performance.now() + Number(phase));
      [...worker.children].forEach((image, n) => {
        const seen = n === frame ? 'visible' : 'hidden';
        if (image.getAttribute('visibility') !== seen) image.setAttribute('visibility', seen);
      });
    }
  }, 60);
}
