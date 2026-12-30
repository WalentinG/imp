// Угрозы после новостей приходят донесениями: первым лист о столице, за ним один общий о границах (`threatLetter.ts`). Нечего сказать — окна нет.
// Содержание — threats.ts и threatWords.ts, вид — threat.css.
import { el, fill } from './dom.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';
import { homeOf, prowlers } from './capitalAlarm.ts';
import { seenOf } from './draft.ts';
import { provinceCell, provinceName } from './places.ts';
import { threatLetter, threatRoll } from './threatLetter.ts';
import { dispatches, type Offshore } from './threatWords.ts';
import { arrivals, cityOf, guardOf, kindsOf, threats } from './threats.ts';

/** Вражеский флот у берега столицы; нет его — null. */
function offshoreOf(party: Party): Offshore | null {
  const [fleets, home, seen] = [prowlers(party), homeOf(party), seenOf(party)];
  return fleets.length && home !== undefined ? { fleets, name: provinceName(seen, party.me, home), town: provinceCell(seen, party.me, home), city: cityOf(seen, home), guard: kindsOf(guardOf(seen, party, home)) } : null;
}

/** `look` — убрать листы и показать место на карте; `done` — убрать. */
export function threatView(party: Party, look: (at: Point) => void, done: () => void): HTMLElement | null {
  const letters = dispatches(threats(party), arrivals(party), homeOf(party), offshoreOf(party));
  if (!letters.length) return null;
  const close = (then: () => void): void => (veil.remove(), then());
  const act = (text: string, onclick: () => void): HTMLElement => el('button', { type: 'button', className: 'sh-label', textContent: text, onclick });
  const [pile, acts] = [el('div', { className: 'lt-pile' }), el('div', { className: 'lt-acts' })];
  const show = (at: number): void => {
    const letter = letters[at]!;
    const left = letters.length - at - 1;
    fill(pile, ...Array.from({ length: Math.min(2, left) }, () => el('div', { className: 'lt-under' })), 'rows' in letter ? threatRoll(letter, party.game.state.year, (to) => close(() => look(to))) : threatLetter(letter, party.game.state.year));
    fill(acts, !('rows' in letter) && act('На карту', () => close(letter.town ? () => look(letter.town!) : done)), left > 0 && act(`Следующее · ${left}`, () => show(at + 1)), act('Отложить', () => close(done)));
  };
  const veil = el('div', { className: 'threat', role: 'dialog', ariaModal: 'true', ariaLabel: 'Донесение об угрозе' }, el('div', { className: 'lt-desk' }, pile, acts));
  show(0);
  veil.onkeydown = (e) => void (e.key === 'Escape' && close(done));
  return veil;
}
