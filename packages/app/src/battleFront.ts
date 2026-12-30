// Бои хода на экране карты: отметки для `mapView`, кнопка боя в карточке города и куда смотреть после итога хода.
import { hitsOf, type Hit } from './against.ts';
import { alarmOf, type Alarm } from './capitalAlarm.ts';
import { dangersOf, type Danger } from './dangerMarks.ts';
import { threats } from './threats.ts';
import { battleAt, battleSpots, swords, type BattleSpot } from './battleMarks.ts';
import { battleView } from './battleView.ts';
import { el } from './dom.ts';
import { landings, type Landing } from './landings.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';

export interface BattleFront {
  /** Бои хода с игроком; считаются раз на ход. */
  spots(party: Party): readonly BattleSpot[];
  /** Прочее против игрока за ход, с местом на карте. */
  hits(party: Party): readonly Hit[];
  /** Чужие высадки, которые видно сейчас. */
  landings(party: Party): readonly Landing[];
  /** Столица в опасности: сигнальный огонь. */
  alarm(party: Party): Alarm | null;
  /** Свои области, которые враг может взять этим ходом, с приказами черновика. */
  dangers(party: Party): readonly Danger[];
  /** Кнопка «Бой» в карточке клетки города, где был бой; иначе `null`. */
  button(party: Party, x: number, y: number): HTMLElement | null;
  /** Куда смотреть после итога хода: область, где напали на игрока, иначе где у его берега встал десант, иначе где ему навредили, иначе где напал он. */
  first(party: Party): Point | undefined;
}

/** `show` — открыть лист «Бои» на бое за эту область. */
export function battleFront(show: (province: number) => void): BattleFront {
  let seen: Party['events'] | null = null;
  let cached: readonly BattleSpot[] = [];
  const spots = (party: Party): readonly BattleSpot[] => (party.events === seen ? cached : ((seen = party.events), (cached = battleSpots(party))));
  let struck: { events: Party['events']; hits: readonly Hit[] } | null = null;
  const hits = (party: Party): readonly Hit[] => (struck?.events === party.events ? struck : (struck = { events: party.events, hits: hitsOf(party) })).hits;
  let moored: { game: Party['game']; list: readonly Landing[] } | null = null;
  const landed = (party: Party): readonly Landing[] => (moored?.game === party.game ? moored : (moored = { game: party.game, list: landings(party) })).list;
  // Полки, посланные приказом, тревогу снимают: память и по черновику.
  let alert: { game: Party['game']; draft: Party['draft']; alarm: Alarm | null; dangers: readonly Danger[] } | null = null;
  const watch = (party: Party) => {
    if (alert?.game === party.game && alert.draft === party.draft) return alert;
    const all = threats(party);
    return (alert = { game: party.game, draft: party.draft, alarm: alarmOf(party, all), dangers: dangersOf(party, all) });
  };
  return {
    spots,
    alarm: (party) => watch(party).alarm,
    dangers: (party) => watch(party).dangers,
    hits,
    landings: landed,
    first: (party) => spots(party).find((s) => s.hit)?.at ?? landed(party).find((l) => l.mine)?.at ?? hits(party)[0]?.at ?? spots(party)[0]?.at,
    button(party, x, y) {
      const spot = battleAt(spots(party), x, y);
      if (!spot) return null;
      const view = battleView(party, spot.battle);
      const b = el('button', { type: 'button', className: `fight${view.bad ? ' bad' : ''}`, onclick: () => show(spot.battle.province), title: 'Отчёт о бое', ariaLabel: `Отчёт о бое: ${view.verdict}` });
      b.innerHTML = `<svg viewBox="-15 -15 30 30" aria-hidden="true">${swords(spot.hit, view.bad)}</svg>`;
      b.append(el('span', {}, el('small', { textContent: spot.hit ? 'На вас напали' : 'Вы напали' }), el('b', { textContent: view.verdict })), el('i', { textContent: '›' }));
      return b;
    },
  };
}
