// Вкладки «Конца хода» и «Итога хода» — как в самой игре: «Сводка», «Хозяйство», «Рынок», «Наука», «Страны», «Карта» (`GROUPS`).
// Ряд один и не меняется: пустая вкладка бледная. Во вкладке разделы (`PARTS`) с заголовками; плохое — красная метка.
import { el, fill } from './dom.ts';
import { signOf } from './signView.ts';
import { GROUPS, PARTS, groupOf, type GroupId, type PartId, type Section } from './turnParts.ts';

/** Раздел вкладки. */
export interface Tab {
  readonly id: PartId;
  /** Сколько строк: 0 — раздела нет (кроме сводки). */
  readonly count: number;
  readonly bad: boolean;
  /** Виден и пустым: «Перевозка» до хода идёт всегда. */
  readonly always?: boolean;
  /** Что в разделе; строится, когда вкладку открывают. */
  readonly body: () => readonly (HTMLElement | null)[];
}

export interface TabBook {
  readonly root: HTMLElement;
  /** Открыть вкладку этого раздела и показать его. */
  open(id: PartId): void;
}

const titleOf = (id: PartId): string => PARTS.find((p) => p.id === id)!.title;

const picture = (sign: string): HTMLElement | null =>
  sign.startsWith('frame:') ? el('img', { className: 'ico', src: `art/frame/${sign.slice(6)}.svg`, alt: '' }) : signOf(sign);
/** Знак раздела. */
export const partSign = (id: PartId): HTMLElement | null => picture(PARTS.find((p) => p.id === id)!.sign);

export function tabBook(tabs: readonly Tab[]): TabBook {
  const body = el('div', { className: 'tbody' });
  const buttons = new Map<GroupId, HTMLButtonElement>();
  /** Разделы вкладки, в которых что-то есть. */
  const inside = (group: GroupId): Tab[] => tabs.filter((t) => groupOf(t.id) === group && (t.id === 'summary' || t.always || t.count > 0));
  const strip = el('div', { className: 'tstrip', role: 'tablist' }, ...GROUPS.map(({ id, title, sign, parts }) => {
    const own = inside(id);
    const count = own.reduce((n, t) => n + t.count, 0);
    const bad = own.some((t) => t.bad);
    const button = el('button', { type: 'button', className: `ttab${bad ? ' bad' : ''}${own.length ? '' : ' none'}`, role: 'tab', title, ariaLabel: `${title}${count ? `: ${count}` : ''}${bad ? ', есть плохое' : ''}`, onclick: () => open(parts[0]) },
      el('i', {}, picture(sign)), el('span', { textContent: title }), count > 0 && el('b', { textContent: String(count) }));
    buttons.set(id, button);
    return button;
  }));
  function open(id: PartId): void {
    const group = groupOf(id);
    const own = inside(group);
    for (const [key, button] of buttons) button.ariaSelected = String(key === group);
    const parts = own.map((t) => {
      const head = own.length > 1 ? el('h4', { className: 'tphead' }, el('i', {}, partSign(t.id)), titleOf(t.id)) : null;
      const part = fill(el('section', { className: 'tpart' }), head, ...t.body());
      part.dataset.part = t.id;
      return [t.id, part] as const;
    });
    fill(body, ...parts.map(([, part]) => part), parts.length ? null : el('p', { className: 'calm', textContent: 'Здесь в этот ход ничего.' }));
    body.scrollTop = 0;
    const at = parts.findIndex(([part]) => part === id);
    if (at > 0) parts[at]![1].scrollIntoView({ block: 'start' });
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
