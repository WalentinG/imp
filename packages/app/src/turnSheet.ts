// Лист «Перед концом хода»: только то, что игрок упустил и ещё может исправить (`idleSpots.ts`), и отряды без приказа — рисунками пером с подписью; касание ведёт туда.
// Лист тот же, что у донесений об угрозе (threat.css), дела на нём — plan.css. О чём уже сказано (`told.ts`), не повторяется; нового нет — листа нет: часы сразу кончают ход.
import { el, fill } from './dom.ts';
import { idleSpots, type IdleSpot } from './idleSpots.ts';
import type { Party } from './party.ts';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { seenOf } from './draft.ts';
import { stalled } from './shortage.ts';
import { autoPlan } from './autoStudy.ts';
import { tally, type Waiter } from './waitList.ts';
import { isLoss, isNews, toldOf, type Told } from './told.ts';

/** Что умеет лист: `go` — закончить ход и запомнить, что простаивает, `fix` — туда, где простой исправляют. */
export interface SheetActions {
  readonly waiters: readonly Waiter[];
  go(told: Told): void;
  fix(to: IdleSpot['to']): void;
}

export interface TurnSheet {
  readonly root: HTMLElement;
  /** Нечего сказать нового — лист не открывается, ход кончается сразу. */
  open(party: Party, act: SheetActions): void;
  close(): void;
}

export function turnSheet(): TurnSheet {
  const desk = el('div', { className: 'lt-desk' });
  const root = el('section', { className: 'endturn', role: 'dialog', ariaModal: 'true', ariaLabel: 'Перед концом хода', hidden: true }, desk);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const deed = (pen: string, title: string, note: string | undefined, go: () => void, look = '', late = ''): HTMLElement =>
    el('button', { type: 'button', className: `et-deed ${look}`.trim(), onclick: () => (close(), go()) },
      el('img', { src: `art/letter/${pen}.webp`, alt: '' }), el('b', { textContent: title }), !!note && el('small', { textContent: note.replace('у границы', 'у\u00a0границы') }), late && el('small', { className: 'et-late', textContent: late }));

  return {
    root,
    close,
    open(party, act) {
      const draft = party.study.auto ? autoPlan(party).draft : party.draft;
      const idle = idleSpots({ ...party, draft });
      const seen = seenOf(party);
      const { units } = seen.state.modules[CIVILIANS] as CiviliansState;
      // Отряду без материалов приказа не дать — на листе его нет.
      const waiting = act.waiters.filter(({ id }) => !units.some((u) => u.id === id && stalled(seen, draft, u)));
      const told = toldOf([...idle, ...waiting.map(({ id }) => ({ id }))]);
      const spots = idle.filter((s) => isNews(s, party.told));
      const waiters = waiting.filter(({ id }) => isNews({ id }, party.told));
      const show = (list: readonly IdleSpot[], look: string): HTMLElement[] => list.map((s) => deed(s.pen, s.title, s.note, () => act.fix(s.to), s.capital ? `${look} capital` : look, s.late));
      // Опасность и упущенное не вперемешку: сперва то, что можно потерять.
      const peril = show(spots.filter((s) => isLoss(s.id)), 'danger');
      const missed = [
        ...show(spots.filter((s) => !isLoss(s.id)), ''),
        ...(waiters.length ? [deed(waiters[0]!.pen, 'Ждут приказа', waiters.length > 3 ? `остановок: ${waiters.length}` : tally(waiters.map((w) => w.name)), () => waiters[0]!.go())] : []),
      ];
      if (!peril.length && !missed.length) return act.go(told);
      const part = (name: string, deeds: readonly HTMLElement[], other: number): HTMLElement | null => (!deeds.length ? null : el('section', { className: 'et-part' }, other > 0 && el('h3', { textContent: name }), el('div', { className: deeds.length > 6 ? 'et-deeds many' : 'et-deeds' }, ...deeds)));
      const go = el('button', { type: 'button', className: 'sh-step et-go', textContent: 'Закончить ход', onclick: () => (close(), act.go(told)) });
      fill(desk,
        el('div', { className: 'lt-pile' }, el('article', { className: 'lt-sheet' },
          el('p', { className: 'lt-date', textContent: `${party.game.state.year} год` }),
          el('h2', { textContent: 'Перед концом хода' }),
          part('Опасность', peril, missed.length), part('Упущено', missed, peril.length))),
        el('div', { className: 'lt-acts' }, el('button', { type: 'button', className: 'sh-label', textContent: 'Вернуться', onclick: close }), go));
      root.hidden = false;
      root.scrollTop = 0;
      go.focus({ preventScroll: true });
    },
  };
}
