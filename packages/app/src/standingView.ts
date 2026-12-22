// Власть над Старым Светом: гонка к победе полосами красок держав и карта-атлас с городами их областей. Один вид на «Страны» и итог хода; стиль — power.css.
import type { Game } from '@imp/rules';
import { mapColor } from './atlas.ts';
import { atlasView } from './atlasView.ts';
import { countryColors, minorGreys } from './countryColors.ts';
import { el } from './dom.ts';
import { politics, type Party } from './party.ts';
import { heldTowns, standing, type PowerStanding } from './standing.ts';
import { realmsOf } from './tribes.ts';
import { powerName } from './words.ts';

const STATE: Readonly<Record<NonNullable<PowerStanding['state']>, string>> = { won: 'победа', first: 'впереди', fallen: 'пала' };

/** Краска страны на карте; карта ещё не открыта — своя. */
export function landColor(seen: Game): (id: string) => string {
  const [colors, grey] = [countryColors(Object.values(politics(seen).owners)), minorGreys(seen.state.settings)];
  return (id) => grey.get(id) ?? mapColor(id) ?? colors.get(id) ?? '#8a8f88';
}

/** Гонка: держава полосой до нужного числа областей, первым — у кого больше. `go` — касание строки. */
export function raceList(party: Party, color: (id: string) => string, picked = '', go?: (id: string) => void): HTMLElement {
  const { needed, powers } = standing(party);
  const rows = [...powers].sort((a, b) => b.held - a.held);
  const list = el('ul', { className: 'pw-race' }, ...rows.map(({ id, held, state }) => {
    const bar = el('i');
    Object.assign(bar.style, { width: `${Math.min(100, (held * 100) / needed)}%`, background: color(id) });
    const word = [state && STATE[state], id === party.me && 'вы'].filter(Boolean).join(' · ');
    return el('li', { className: [state ?? '', id === party.me ? 'me' : '', id === picked ? 'on' : ''].join(' ').trim(), title: `${powerName(id)}: ${held} из ${needed}`, onclick: () => go?.(id) },
      el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' }),
      el('span', { className: 'pw-name' }, powerName(id), word && el('small', { textContent: word })),
      el('span', { className: 'pw-bar' }, bar),
      el('b', { textContent: state === 'fallen' ? '—' : String(held) }));
  }));
  list.style.setProperty('--rows', String(Math.ceil(rows.length / 2)));
  return list;
}

/** Табличка итога хода: гонка и карта обоих Светов. */
export function standingView(party: Party, seen: Game): HTMLElement {
  const { me } = party;
  const { needed } = standing(party);
  const color = landColor(seen);
  const atlas = atlasView();
  const { colonies } = realmsOf(seen);
  atlas.show({ seen, me, world: 'both', picked: me, color, towns: heldTowns(seen, me, color), under: (id) => (colonies.some((c) => c.tribe === id) ? `колония: ${powerName(colonies.find((c) => c.tribe === id)!.host)}` : '') });
  return el('div', { className: 'standing' },
    el('div', { className: 'pw-card' }, el('h3', {}, `Гонка к ${needed} областям`, el('small', { textContent: `у кого ${needed} — победа` })), raceList(party, color)),
    el('div', { className: 'c-map' }, atlas.root));
}
