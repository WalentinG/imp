// Число с кнопками «−» и «+»: касание меняет на один, удержание — быстро, пока не отпустят.
import { button, el } from './dom.ts';

/** Сколько держать до быстрого счёта, шаг его начала и шаг после первых десяти, мс. */
const [HOLD, SLOW, FAST] = [400, 100, 40];

/**
 * `can(n)` — можно ли поставить такое число; `set(n)` записывает его.
 * `name` — что меняют, для подсказки и чтения с экрана; `shown` — свой узел числа.
 * `less(n)` — можно ли убавить до такого числа, без него — до нуля; `say(n)` — как число написать.
 * Пока кнопку держат, меняется только число на экране: `set` зовётся один раз, когда отпустили, — он перерисует вкладку.
 */
export function stepper(start: number, can: (n: number) => boolean, set: (n: number) => void, { name = '', say = String, shown = el('b', { textContent: say(start) }), less = (n) => n >= 0 }: { name?: string; say?: (n: number) => string; shown?: HTMLElement; less?: (n: number) => boolean } = {}): HTMLElement {
  function step(by: 1 | -1): HTMLButtonElement {
    const fits = (n: number): boolean => (by < 0 ? less(n) : can(n));
    let n = start;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const b = button(by > 0 ? '+' : '−', () => {
      // После удержания число уже записано: касание в счёт не идёт.
      if (n === start) set(start + by);
    });
    b.className = 'step';
    if (name) b.title = b.ariaLabel = `${by > 0 ? 'Больше' : 'Меньше'}: ${name}`;
    b.disabled = !fits(start + by);

    const tick = (): void => {
      // Вкладку перерисовали, пока держали: число устарело.
      if (!b.isConnected || !fits(n + by)) return;
      n += by;
      shown.textContent = say(n);
      timer = setTimeout(tick, Math.abs(n - start) < 10 ? SLOW : FAST);
    };
    const release = (): void => {
      clearTimeout(timer);
      if (n !== start && b.isConnected) set(n);
    };
    b.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      b.setPointerCapture(e.pointerId);
      clearTimeout(timer);
      timer = setTimeout(tick, HOLD);
    });
    // Отпустили — или палец увёл страницу, или телефон прервал касание.
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    // Счёт пошёл — палец больше не крутит страницу, а отпущенная кнопка не даёт лишнего касания и меню.
    for (const type of ['touchmove', 'touchend'] as const) b.addEventListener(type, (e) => n !== start && e.cancelable && e.preventDefault(), { passive: false });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  }

  return el('span', { className: 'acts' }, step(-1), shown, step(1));
}
