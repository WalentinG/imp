// Переезд карты к другому месту: близко — плавно едет, далеко — трогается, прячется под дымкой и выезжает уже у цели.
import type { Camera } from './atlas.ts';

/** Сколько карта стоит после приказа, мс: игрок видит, что вышло. */
export const PAUSE = 350;
/** Дальше стольких окон карта не едет, а перелетает под дымкой: мелькание земли утомляет сильнее. */
const FAR = 1.1;
/** Перелёт: уход под дымку, стоянка под ней — там рисуется полный кадр — и выход, мс. */
const [OUT, UNDER, IN] = [190, 60, 380];
/** Дольше этого один кадр путь не двигает, мс: тяжёлый кадр переезд задержит, но не оборвёт скачком. */
const BEAT = 40;
const HOP = OUT + UNDER + IN;
/** Сколько точек карта проезжает на виду до дымки и после неё. */
const DRIFT = 70;

/** Камера и дымка (0 — нет, 1 — закрыла карту) в одну минуту переезда. */
export interface Step { readonly at: Camera; readonly haze: number }
export interface Course { readonly time: number; step(ms: number): Step }

const part = (ms: number, from: number, long: number): number => Math.min(1, Math.max(0, (ms - from) / long));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const slow = (t: number): number => 1 - (1 - t) ** 3;

/** Путь от камеры к камере в окне `w`×`h`; `round` — ширина карты по кругу, в клетках (0 — плоская): едет в ближнюю сторону. `hop` — и близко перелететь. Ехать некуда — `null`. */
export function courseOf(from: Camera, goal: Camera, w: number, h: number, round: number, hop = false): Course | null {
  const middle = (c: Camera): number => (w / 2 - c.left) / c.cell;
  const turns = round ? Math.round((middle(goal) - middle(from)) / round) : 0;
  const to = { ...goal, left: goal.left + turns * round * goal.cell };
  // Где сейчас на экране то, что окажется посередине.
  const [dx, dy] = [from.left + middle(to) * from.cell - w / 2, from.top + ((h / 2 - to.top) / to.cell) * from.cell - h / 2];
  const far = Math.hypot(dx, dy);
  if (far < 1 && Math.abs(to.cell / from.cell - 1) < 0.001) return null;
  if (!hop && far <= FAR * Math.max(w, h)) {
    const time = Math.min(650, 280 + far * 0.45);
    // Место и масштаб меняются вместе ровно: каждая точка карты идёт по экрану прямо.
    const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
    return { time, step(ms) {
      if (ms >= time) return { at: to, haze: 0 };
      const t = smooth(part(ms, 0, time));
      return { at: { left: mix(from.left, to.left, t), top: mix(from.top, to.top, t), cell: mix(from.cell, to.cell, t) }, haze: 0 };
    } };
  }
  const [ux, uy] = far < DRIFT ? [dx, dy] : [(dx / far) * DRIFT, (dy / far) * DRIFT];
  return { time: HOP, step(ms) {
    if (ms >= HOP) return { at: to, haze: 0 };
    if (ms < OUT) {
      const t = part(ms, 0, OUT) ** 2;
      return { at: { ...from, left: from.left - ux * t, top: from.top - uy * t }, haze: smooth(part(ms, 0, OUT)) };
    }
    const t = part(ms, OUT + UNDER, IN);
    const left = 1 - slow(t);
    return { at: { ...to, left: to.left + ux * left, top: to.top + uy * left }, haze: 1 - smooth(part(t, 0, 0.8)) };
  } };
}

export interface Flight {
  /** Куда карта едет; стоит — `null`. */
  readonly goal: Camera | null;
  /** Ехать туда; едет уже — свернуть с того места, где она сейчас. */
  to(goal: Camera): void;
  /** Стоять ещё столько мс, прежде чем тронуться. */
  hold(ms: number): void;
  /** Встать, где есть. Возвращает, куда ехала. */
  stop(): Camera | null;
}

/** `now` — камера сейчас, `size` — окно и круг карты, `put` — поставить камеру и дымку, `ready` — нарисовать кадр цели заранее. */
export function mapFlight(now: () => Camera, size: () => [w: number, h: number, round: number], put: (step: Step) => void, ready: (goal: Camera) => boolean): Flight {
  let goal: Camera | null = null;
  let course: Course | null = null;
  /** Сколько пути пройдено, мс, и когда был прошлый кадр. */
  let [gone, last, held, frame] = [0, 0, 0, 0];
  const end = (): void => {
    cancelAnimationFrame(frame);
    [goal, course, frame] = [null, null, 0];
  };
  const tick = (time: number): void => {
    frame = 0;
    if (!goal) return;
    if (time >= held) {
      if (!course) {
        // Цель мельче, а готового кадра на весь путь нет: он рисовался бы на ходу, рывком, — тогда под дымкой.
        const from = now();
        const wide = goal.cell < from.cell * 0.95;
        course = courseOf(from, goal, ...size());
        if (!course) return end();
        if (wide && course.time !== HOP && !ready(goal)) course = courseOf(from, goal, ...size(), true)!;
        [gone, last] = [0, 0];
        frame = requestAnimationFrame(tick);
        return;
      }
      gone += last ? Math.min(BEAT, time - last) : 0;
      last = time;
      const step = course.step(gone);
      const over = gone >= course.time;
      if (over) end();
      put(step);
      if (over) return;
    }
    frame = requestAnimationFrame(tick);
  };
  return {
    get goal() {
      return goal;
    },
    to(next) {
      [goal, course] = [next, null];
      frame ||= requestAnimationFrame(tick);
    },
    hold: (ms) => void (held = performance.now() + ms),
    stop() {
      const was = goal;
      end();
      if (was) put({ at: now(), haze: 0 });
      return was;
    },
  };
}
