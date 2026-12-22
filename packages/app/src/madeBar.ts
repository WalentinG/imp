// Шкала рецепта на «Заводе»: полоса делений и кнопки «−» и «+» к ней. Деление — одна закладка: золотое — в плане, светлое — можно добавить,
// штрихованное — сырья хватит, но держит труд или его взяли другие приказы. Касание деления ставит столько, повторное касание
// последнего золотого убирает его; по полосе можно вести пальцем. Пока ведут, меняется только показ, в черновик — когда отпустили.
import { button, el } from './dom.ts';

export interface Gauge {
  readonly name: string;
  /** Сейчас в плане. */
  readonly n: number;
  /** Можно поставить сейчас. */
  readonly can: number;
  /** Вышло бы из всего сырья: длина полосы. */
  readonly top: number;
  /** Почему нельзя дальше `can`. */
  readonly why: string;
  /** Показать число, не записывая. */
  preview(n: number): void;
  put(n: number): void;
}

/** Больше стольких делений — полоса сплошная, без перегородок. */
const CELLS = 16;

/** Части шкалы: строка рецепта ставит их в свои места. */
export interface MadeBar {
  readonly track: HTMLElement;
  readonly minus: HTMLButtonElement;
  readonly plus: HTMLButtonElement;
}

export function madeBar({ name, n, can, top, why, preview, put }: Gauge): MadeBar {
  const max = Math.max(top, n);
  const track = el('div', { className: 'mtrack', role: 'slider', tabIndex: max ? 0 : -1, ariaLabel: name });
  track.dataset.hot = can < max ? `${name}: ${n}. ${why}` : `${name}: ${n} из ${can}`;
  track.ariaValueMin = '0';
  track.ariaValueMax = String(can);
  track.classList.toggle('solid', max > CELLS);
  track.style.setProperty('--max', String(Math.max(max, 1)));
  track.style.setProperty('--can', String(Math.max(can, 0)));
  const fillBar = el('i', { className: 'fill' });
  const room = el('i', { className: 'room' });
  track.append(room, fillBar);
  if (can < max) track.append(el('i', { className: 'held' }));
  if (max <= CELLS) for (let i = 1; i < max; i++) {
    const cut = el('i', { className: 'cut' });
    cut.style.setProperty('--at', String(i));
    track.append(cut);
  }

  let shown = n;
  const show = (to: number): void => {
    shown = to;
    track.style.setProperty('--n', String(to));
    track.ariaValueNow = String(to);
    track.ariaValueText = `${to} из ${can}`;
    minus.disabled = to <= 0;
    plus.disabled = to >= can;
  };
  const go = (to: number): void => {
    const fit = Math.max(0, Math.min(to, can, max));
    if (fit !== n) put(fit);
    else show(n), preview(n);
  };
  const minus = button('−', () => go(shown - 1), 'sh-coin');
  const plus = button('+', () => go(shown + 1), 'sh-coin');
  minus.title = minus.ariaLabel = `Меньше: ${name}`;
  plus.title = plus.ariaLabel = `Больше: ${name}`;
  show(n);

  /** Деление под пальцем: от 1 до `max`. */
  const cellAt = (x: number): number => {
    const box = track.getBoundingClientRect();
    return Math.max(1, Math.min(max, Math.ceil(((x - box.left) / box.width) * max)));
  };
  let start = -1;
  let moved = false;
  track.addEventListener('pointerdown', (e) => {
    if (!max || !e.isPrimary || e.button !== 0) return;
    track.setPointerCapture(e.pointerId);
    [start, moved] = [cellAt(e.clientX), false];
  });
  track.addEventListener('pointermove', (e) => {
    if (start < 0) return;
    const at = Math.min(cellAt(e.clientX), Math.max(can, 0));
    if (at === shown && !moved) return;
    moved = true;
    // Ведут к нулю — левее первого деления.
    const box = track.getBoundingClientRect();
    const to = e.clientX < box.left + box.width / max / 3 ? 0 : at;
    show(to);
    preview(to);
  });
  track.addEventListener('pointerup', () => {
    if (start < 0) return;
    const to = moved ? shown : start === n ? n - 1 : Math.min(start, can);
    start = -1;
    go(to);
  });
  // Палец ушёл крутить страницу — всё как было.
  track.addEventListener('pointercancel', () => ((start = -1), show(n), preview(n)));
  track.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? can : by === undefined ? null : shown + by;
    if (to === null) return;
    e.preventDefault();
    go(to);
  });
  return { track, minus, plus };
}
