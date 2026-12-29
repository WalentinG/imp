// Окно «Книги» поверх экрана: открывает раздел из карточки столицы («Армия», «Флот», «Отряды», «Земли») или «Державы» — со счёта областей.
import { button, el, fill } from './dom.ts';
import type { Party } from './party.ts';

/** Что показать в окне: раздел книги или отдельная страница. */
export interface SheetBody {
  readonly root: HTMLElement;
  show(now: Party): void;
}

export interface BookSheet {
  readonly root: HTMLElement;
  /** `go` — что сделать с телом до показа: открыть нужный раздел. */
  open(title: string, body: SheetBody, now: Party, go?: () => void): void;
  close(): void;
  /** Партия изменилась: открытое окно перерисовывается. */
  show(now: Party): void;
}

/** Лист в багете посреди затемнённого экрана, как «Путь науки». */
export function bookSheet(): BookSheet {
  const head = el('h3');
  const shut = button('×', () => close(), 'sh-x tree-close');
  shut.title = shut.ariaLabel = 'Закрыть';
  const slot = el('div', { className: 'bk-slot' });
  const sheet = el('div', { className: 'sheet sh-win', role: 'dialog', ariaModal: 'true' }, head, shut, slot);
  const root = el('div', { className: 'tree-veil bk-veil', hidden: true }, sheet);
  let body: SheetBody | null = null;
  root.onclick = (event) => {
    if (event.target === root) close();
    keepFocus();
  };
  root.onkeydown = (event) => event.key === 'Escape' && close();
  /** Кнопку под курсором перерисовали — фокус остаётся в окне, и Esc его закрывает. */
  function keepFocus(): void {
    if (!root.hidden && !root.contains(document.activeElement)) shut.focus();
  }
  function close(): void {
    root.hidden = true;
    body = null;
  }
  return {
    root,
    close,
    open(title, next, now, go) {
      body = next;
      head.textContent = sheet.ariaLabel = title;
      go?.();
      next.show(now);
      fill(slot, next.root);
      root.hidden = false;
      shut.focus();
    },
    show(now) {
      if (!body || root.hidden) return;
      body.show(now);
      keepFocus();
    },
  };
}
