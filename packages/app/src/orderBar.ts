// Ряд приказов под именем выбранного, как в Imperialism II: места кнопок не прыгают, а лишняя сейчас — бледная.
import { brass, el } from './dom.ts';

export interface OrderButton {
  /** Рисунок `art/frame/<имя>.svg`. */
  readonly name: string;
  readonly label: string;
  /** `null` — сейчас нечего: кнопка бледная. */
  readonly go: (() => void) | null;
  readonly count?: number;
}

export function orderBar(...list: (OrderButton | HTMLElement | null)[]): HTMLElement {
  return el('div', { className: 'does' }, ...list.map((b) => {
    if (!b || b instanceof HTMLElement) return b;
    const node = brass(b.name, b.label, b.go ?? (() => {}), b.count);
    node.disabled = !b.go;
    return node;
  }));
}
