// Письмо «Перед концом хода»: только то, что игрок упустил и ещё может исправить (`idleSpots.ts`), и отряды без приказа; касание строки ведёт туда.
// Ход кончает сургучная печать. Всё при деле — письмо из одной строки. Вид — plan.css.
import { el, fill } from './dom.ts';
import { idleSpots, type IdleSpot } from './idleSpots.ts';
import type { Party } from './party.ts';
import { autoPlan } from './autoStudy.ts';
import { signOf } from './signView.ts';
import type { Waiter } from './waitList.ts';

/** Что умеет письмо: `go` — закончить ход, `fix` — туда, где простой исправляют. */
export interface SheetActions {
  readonly waiters: readonly Waiter[];
  go(): void;
  fix(to: IdleSpot['to']): void;
}

export interface TurnSheet {
  readonly root: HTMLElement;
  open(party: Party, act: SheetActions): void;
  close(): void;
}

export function turnSheet(): TurnSheet {
  const letter = el('div', { className: 'et-letter', role: 'dialog', ariaModal: 'true', ariaLabel: 'Конец хода' });
  const root = el('section', { className: 'endturn', hidden: true }, letter);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const row = (art: HTMLElement | null, title: string, count: number, go: () => void): HTMLElement =>
    el('button', { type: 'button', className: 'et-row', onclick: () => (close(), go()) }, el('i', {}, art), el('span', { textContent: title }), el('b', { textContent: count > 0 ? String(count) : '' }), el('em', { textContent: '›' }));

  return {
    root,
    close,
    open(party, act) {
      const spots = idleSpots({ ...party, draft: party.study.auto ? autoPlan(party).draft : party.draft });
      const idle = act.waiters.length;
      const rows = [
        ...spots.map((s) => row(signOf(s.sign), s.title, s.count ?? 0, () => act.fix(s.to))),
        ...(idle ? [row(act.waiters[0]!.art, 'Ждут приказа', idle, () => act.waiters[0]!.go())] : []),
      ];
      const seal = el('button', { type: 'button', className: 'et-seal', onclick: () => (close(), act.go()) }, 'Закончить', el('br'), 'ход');
      fill(letter,
        el('button', { type: 'button', className: 'et-shut', textContent: '✕', ariaLabel: 'Вернуться на карту', onclick: close }),
        el('h2', { textContent: rows.length ? 'Перед концом хода' : 'Все при деле' }),
        rows.length > 0 && el('div', { className: 'et-rows' }, ...rows), seal);
      root.hidden = false;
      seal.focus({ preventScroll: true });
    },
  };
}
