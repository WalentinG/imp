// Бои хода на экране карты: отметки для `mapView`, кнопка боя в карточке города и куда смотреть после итога хода.
import { battleSheet } from './battleSheet.ts';
import { battleAt, battleSpots, swords, type BattleSpot } from './battleMarks.ts';
import { battleView } from './battleView.ts';
import { el } from './dom.ts';
import type { Party } from './party.ts';

export interface BattleFront {
  /** Бои хода с игроком; считаются раз на ход. */
  spots(party: Party): readonly BattleSpot[];
  /** Кнопка «Бой» в карточке клетки города, где был бой; иначе `null`. */
  button(party: Party, x: number, y: number): HTMLElement | null;
  /** Куда смотреть после итога хода: область, где напали на игрока, иначе где напал он. */
  first(party: Party): BattleSpot | undefined;
}

/** `show` — положить лист боя поверх экрана. */
export function battleFront(show: (sheet: HTMLElement) => void): BattleFront {
  let seen: Party['events'] | null = null;
  let cached: readonly BattleSpot[] = [];
  const spots = (party: Party): readonly BattleSpot[] => (party.events === seen ? cached : ((seen = party.events), (cached = battleSpots(party))));
  return {
    spots,
    first: (party) => spots(party)[0],
    button(party, x, y) {
      const spot = battleAt(spots(party), x, y);
      if (!spot) return null;
      const view = battleView(party, spot.battle);
      const open = (): void => {
        const sheet = battleSheet(view, () => sheet.remove(), null);
        show(sheet);
      };
      const b = el('button', { type: 'button', className: `fight${view.bad ? ' bad' : ''}`, onclick: open, title: 'Отчёт о бое', ariaLabel: `Отчёт о бое: ${view.verdict}` });
      b.innerHTML = `<svg viewBox="-15 -15 30 30" aria-hidden="true">${swords(spot.hit, view.bad)}</svg>`;
      b.append(el('span', {}, el('small', { textContent: spot.hit ? 'На вас напали' : 'Вы напали' }), el('b', { textContent: view.verdict })), el('i', { textContent: '›' }));
      return b;
    },
  };
}
