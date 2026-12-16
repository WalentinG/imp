// Экран «Начало»: номер мира, шесть стран, «Продолжить».
import type { PowerId } from '@imp/rules';
import { button, el, fill } from './dom.ts';
import { powerName } from './names.ts';
import { findWorld, type Found, type Party } from './party.ts';

export interface StartActions {
  /** Сохранённая партия или причина, по которой она не открылась. */
  readonly saved: { party: Party } | { error: string } | null;
  resume(party: Party): void;
  start(found: Found, me: PowerId): void;
}

export function startScreen(actions: StartActions, number = 1): HTMLElement {
  const root = el('main', { className: 'start' });
  const show = (asked: number): void => {
    const found = findWorld(asked);
    const saved = actions.saved;
    const pick = (me: PowerId): void => {
      if (saved && 'party' in saved && !confirm('Новая партия заменит сохранённую. Начать?')) return;
      actions.start(found, me);
    };
    fill(
      root,
      el('h1', { textContent: 'Империализм' }),
      saved && 'party' in saved && button(`Продолжить: мир ${saved.party.world}, ${powerName(saved.party.me)}, ${saved.party.game.state.year} год`, () => actions.resume(saved.party), 'wide main'),
      saved && 'error' in saved && el('p', { className: 'warn', textContent: `Сохранённая партия не открывается: ${saved.error}. Начните новую.` }),
      el('h2', { textContent: 'Новая партия' }),
      el('div', { className: 'row' }, button('−', () => show(Math.max(1, found.number - 1))), el('b', { textContent: `Мир ${found.number}` }), button('+', () => show(found.number + 1))),
      found.number !== asked && el('p', { className: 'note', textContent: `Мир ${asked} не получился, взят следующий.` }),
      el('p', { className: 'note', textContent: 'Выберите страну:' }),
      ...found.made.options.powers.map((p) => button(powerName(p), () => pick(p), 'wide')),
    );
  };
  show(number);
  return root;
}
