// Вкладки «Конца хода» и «Итога хода»: ряд значков сверху и одна открытая вкладка под ним. Пустые не видны;
// у вкладки число строк и красная метка, если в ней есть плохое. На телефоне только значки, на ПК — значок и слово.
import { el, fill } from './dom.ts';
import { signOf } from './signView.ts';
import { PARTS, type PartId, type Section } from './turnParts.ts';

export interface Tab {
  readonly id: PartId;
  /** Сколько строк: 0 — вкладки нет (кроме сводки). */
  readonly count: number;
  readonly bad: boolean;
  /** Видна и пустой: «Перевозка» до хода идёт всегда. */
  readonly always?: boolean;
  /** Что на вкладке; строится, когда её открывают. */
  readonly body: () => readonly (HTMLElement | null)[];
}

export interface TabBook {
  readonly root: HTMLElement;
  open(id: PartId): void;
}

const titleOf = (id: PartId): string => PARTS.find((p) => p.id === id)!.title;
/** Слово в ряду вкладок: длинные имена короче. */
const labelOf = (id: PartId): string => {
  const part = PARTS.find((p) => p.id === id)!;
  return 'short' in part ? part.short : part.title;
};

/** Знак вкладки: у сводки — свиток с рамки, у прочих — знак раздела. */
export function partSign(id: PartId): HTMLElement | null {
  const sign = PARTS.find((p) => p.id === id)!.sign;
  return sign.startsWith('frame:') ? el('img', { className: 'ico', src: `art/frame/${sign.slice(6)}.svg`, alt: '' }) : signOf(sign);
}

export function tabBook(tabs: readonly Tab[]): TabBook {
  const shown = tabs.filter((t) => t.id === 'summary' || t.always || t.count > 0);
  const body = el('div', { className: 'tbody' });
  const buttons = new Map<PartId, HTMLButtonElement>();
  const strip = el('div', { className: 'tstrip', role: 'tablist' }, ...shown.map((tab) => {
    const title = titleOf(tab.id);
    const button = el('button', { type: 'button', className: `ttab${tab.bad ? ' bad' : ''}`, role: 'tab', title, ariaLabel: `${title}${tab.count ? `: ${tab.count}` : ''}${tab.bad ? ', есть плохое' : ''}`, onclick: () => open(tab.id) },
      el('i', {}, partSign(tab.id)), el('span', { textContent: labelOf(tab.id) }), tab.id !== 'summary' && el('b', { textContent: String(tab.count) }));
    buttons.set(tab.id, button);
    return button;
  }));
  function open(id: PartId): void {
    const tab = shown.find((t) => t.id === id) ?? shown[0]!;
    for (const [key, button] of buttons) button.ariaSelected = String(key === tab.id);
    fill(body, ...tab.body());
    body.scrollTop = 0;
    body.dataset.part = tab.id;
  }
  open('summary');
  // Слова не влезают в один ряд — остаются одни значки: ряд не переносится и не прыгает.
  const fit = (): void => {
    strip.classList.remove('tight');
    if (strip.scrollWidth > strip.clientWidth + 1) strip.classList.add('tight');
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(strip);
  return { root: el('div', { className: 'tbook' }, strip, body), open };
}

/** Строка сводки о разделе: знак, имя и числа; касание открывает вкладку. */
export function brief(id: Section, numbers: readonly (HTMLElement | null)[], bad: boolean, go: () => void): HTMLElement {
  return el('button', { type: 'button', className: `tbrief${bad ? ' bad' : ''}`, onclick: go },
    el('i', {}, partSign(id)), el('span', { textContent: titleOf(id) }), el('span', { className: 'tnums' }, ...numbers), el('em', { textContent: '›' }));
}
