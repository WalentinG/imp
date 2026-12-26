// Угрозы после новостей приходят письмами: на столе лист от коменданта города (`threatLetter.ts`), под ним остальные; первым — самое тревожное. Нечего сказать — писем нет.
// Содержание — threats.ts и threatWords.ts, вид — threat.css.
import { el, fill } from './dom.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';
import { threatLetter } from './threatLetter.ts';
import { lettersOf } from './threatWords.ts';
import { arrivals, threats } from './threats.ts';

/** `look` — убрать письма и показать место на карте; `done` — убрать. */
export function threatView(party: Party, look: (at: Point) => void, done: () => void): HTMLElement | null {
  const letters = lettersOf(threats(party), arrivals(party));
  if (!letters.length) return null;
  const close = (then: () => void): void => (veil.remove(), then());
  const act = (text: string, onclick: () => void): HTMLElement => el('button', { type: 'button', textContent: text, onclick });
  const [pile, acts] = [el('div', { className: 'lt-pile' }), el('div', { className: 'lt-acts' })];
  const show = (at: number): void => {
    const letter = letters[at]!;
    const left = letters.length - at - 1;
    fill(pile, ...Array.from({ length: Math.min(2, left) }, () => el('div', { className: 'lt-under' })), threatLetter(letter, party.game.state.year));
    fill(acts, act('На карту', () => close(letter.town ? () => look(letter.town!) : done)), left > 0 && act(left > 1 ? `Ещё письма · ${left}` : 'Ещё письмо', () => show(at + 1)), act(left > 0 ? 'Отложить все' : 'Отложить', () => close(done)));
  };
  const veil = el('div', { className: 'threat', role: 'dialog', ariaModal: 'true', ariaLabel: 'Письмо об угрозе' }, el('div', { className: 'lt-desk' }, pile, acts));
  show(0);
  veil.onkeydown = (e) => void (e.key === 'Escape' && close(done));
  return veil;
}
