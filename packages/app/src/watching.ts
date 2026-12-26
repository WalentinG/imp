// Наблюдатель карты: видят ли её сейчас, стоит ли она и что попадает в окно. Одно место на все «не рисовать то, чего никто не видит»: по нему стоят анимации слоёв, кадры работающих и пересборка отметок.
import type { Camera } from './atlas.ts';
import { around } from './forceOrders.ts';

/** Сколько карта считается едущей после последнего сдвига, мс. */
const REST = 180;
/** Сторона клетки, с которой карта рисует фигуры, а не знаки (`NEAR` в atlas: половина от 64): мельче работающих нет, блеск не разглядеть. */
const NEAR = 32;
/** Листы, что закрывают карту непрозрачно; каркас закрывает сценой, вокруг неё — карта. */
const SHROUD = '.shell,.endturn';

export interface Watching {
  /** Карту видят: вкладка браузера открыта, экран карты показан и не закрыт целиком листом. */
  readonly seen: boolean;
  /** Видят, и она стоит: можно двигать картинки. */
  readonly calm: boolean;
  /** Фигуры крупные; издали работающих и блеска нет. */
  readonly near: boolean;
  /** Камера сдвинулась или сменила масштаб; `round` — ширина карты по кругу, в клетках. */
  moved(at: Camera, width: number, height: number, round: number): void;
  /** Клетка в окне или в `pad` клетках от его края; за краем — запас слоя, его не видно. */
  inView(x: number, y: number, pad?: number): boolean;
}

/** Часть окна видна в этой камере. Отдельно — чтобы проверить без страницы. */
export function cellInView(at: Camera, width: number, height: number, round: number, x: number, y: number, pad = 1): boolean {
  const cx = at.left + around(x + (y & 1) / 2 + 0.5, (width / 2 - at.left) / at.cell, round) * at.cell;
  const cy = at.top + (y + 0.5) * at.cell;
  const gap = (pad + 0.5) * at.cell;
  return cx > -gap && cy > -gap && cx < width + gap && cy < height + gap;
}

/** `root` — карта со слоями: на ней классы `unseen` (не видят) и `moving` (едет), по ним стили ставят анимации на паузу. `changed` — видимость или покой сменились. */
export function watching(root: HTMLElement, changed: () => void): Watching {
  let view: { at: Camera; width: number; height: number; round: number } | null = null;
  let [seen, moving, last] = [true, false, 0];
  let hooked: Element | null = null;
  const inside = (a: DOMRect, b: DOMRect): boolean => a.left <= b.left + 1 && a.top <= b.top + 1 && a.right >= b.right - 1 && a.bottom >= b.bottom - 1;
  /** Лист поверх карты закрыл её всю. Меряется, только когда такой лист открыт. */
  const shrouded = (): boolean => {
    const over = [...(root.parentElement?.children ?? [])].filter((node) => node !== root && !(node as HTMLElement).hidden && node.matches(SHROUD));
    if (!over.length) return false;
    const own = root.getBoundingClientRect();
    return over.some((node) => inside((node.querySelector('.sh-stage') ?? node).getBoundingClientRect(), own));
  };
  const flag = (): void => {
    root.classList.toggle('unseen', !seen);
    root.classList.toggle('moving', moving);
  };
  const look = (): void => {
    const now = !document.hidden && !root.hidden && root.isConnected && !shrouded();
    if (now === seen) return;
    seen = now;
    flag();
    changed();
  };
  /** Соседи карты по экрану партии: открылся или закрылся лист, сменилась вкладка игры. */
  const hook = (): void => {
    const game = root.parentElement;
    if (!game || game === hooked) return;
    hooked = game;
    new MutationObserver(look).observe(game, { childList: true });
    // Сама карта и листы — дети экрана партии; что прячется глубже, карту не закрывает.
    new MutationObserver((notes) => notes.some(({ target }) => target.parentNode === game) && look()).observe(game, { attributes: true, attributeFilter: ['hidden'], subtree: true });
    new ResizeObserver(look).observe(root);
  };
  document.addEventListener('visibilitychange', look);
  const rest = (): void => {
    const left = last + REST - performance.now();
    if (left > 0) return void setTimeout(rest, left);
    moving = false;
    flag();
    changed();
  };
  return {
    get seen() {
      return seen;
    },
    get calm() {
      return seen && !moving;
    },
    get near() {
      return !view || view.at.cell >= NEAR;
    },
    moved(at, width, height, round) {
      hook();
      const same = view && view.at.left === at.left && view.at.top === at.top && view.at.cell === at.cell;
      view = { at, width, height, round };
      if (same) return;
      last = performance.now();
      if (moving) return;
      moving = true;
      flag();
      setTimeout(rest, REST);
      changed();
    },
    inView: (x, y, pad) => !view || cellInView(view.at, view.width, view.height, view.round, x, y, pad),
  };
}
