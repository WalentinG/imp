// Значок у курсора: что сделает нажатие на карте. Только у мыши — палец нажимает сразу, показывать ему нечего.
import { el } from './dom.ts';
import { aimIcon } from './mapSigns.ts';

export interface AimTip {
  /** Значки приказов; пусто — спрятать. */
  show(signs: readonly string[]): void;
  hide(): void;
}

/** `host` — поле карты: значок лежит в нём и едет за курсором. */
export function aimTip(host: HTMLElement): AimTip {
  const tip = host.appendChild(el('div', { className: 'aim', hidden: true }));
  let mouse = false;
  host.addEventListener('pointermove', (event) => {
    mouse = event.pointerType === 'mouse';
    if (!mouse) return void (tip.hidden = true);
    const box = host.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    // У правого и нижнего края — по другую сторону курсора, иначе значок обрезан.
    const [w, h] = [tip.offsetWidth || 40, tip.offsetHeight || 34];
    tip.style.transform = `translate(${x + 14 + w > box.width ? x - 8 - w : x + 14}px, ${y + 16 + h > box.height ? y - 8 - h : y + 16}px)`;
  });
  host.addEventListener('pointerleave', () => (tip.hidden = true));
  return {
    show(signs) {
      tip.innerHTML = aimIcon(signs);
      tip.hidden = !mouse || !signs.length;
    },
    hide: () => void (tip.hidden = true),
  };
}
