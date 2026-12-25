// Окно «Угроза» после новостей: на какие области могут напасть в этот ход и устоят ли они; ниже — кто без войны подошёл к границе. Нечего сказать — окна нет.
// Содержание — threats.ts, вид — threat.css.
import { el } from './dom.ts';
import type { Point } from './forceOrders.ts';
import { flagImg, signOf } from './signView.ts';
import { arrivals, fateWord, guardWords, threatForce, threats, type Threat } from './threats.ts';
import type { Party } from './party.ts';
import { regimentsWord } from './battleView.ts';
import { powerName } from './words.ts';

/** `look` — закрыть и показать место на карте; `done` — закрыть. */
export function threatView(party: Party, look: (at: Point) => void, done: () => void): HTMLElement | null {
  const [danger, came] = [threats(party), arrivals(party)];
  if (!danger.length && !came.length) return null;
  const close = (then: () => void): void => (veil.remove(), then());
  const row = (foes: readonly string[], sign: string, name: string, lines: readonly string[], town: Point | undefined, fate?: string, falls = false): HTMLElement =>
    el('button', { type: 'button', className: `th-row${falls ? ' falls' : ''}`, onclick: () => close(town ? () => look(town) : done) },
      el('i', {}, signOf(sign), el('span', {}, ...foes.map(flagImg))),
      el('span', {}, el('b', { textContent: name }), ...lines.map((text) => el('small', { textContent: text }))),
      fate === undefined ? null : el('em', { textContent: fate }));
  const veil = el('div', { className: 'threat' }, el('div', { className: 'sh-win th-sheet', role: 'dialog', ariaModal: 'true', ariaLabel: danger.length ? 'Угроза нападения' : 'Войска у границы' },
    el('header', { className: danger.length ? 'th-head' : 'th-head calm' }, el('h2', { textContent: danger.length ? 'Угроза нападения' : 'Войска у границы' }), el('p', { textContent: danger.length ? 'Враг может ударить в конце этого хода' : 'Войны нет: этим ходом не нападут' })),
    el('div', { className: 'th-rows' },
      // Строка на область: ответ — по самому опасному врагу, он в списке первый.
      ...[...new Set(danger.map((t) => t.province))].map((province) => {
        const all = danger.filter((t) => t.province === province);
        const [t] = all as [Threat, ...Threat[]];
        return row(all.map((o) => o.foe), t.ship && !t.near ? `fig:ships/${t.ship}` : `fig:regiments/${t.regiment}`, t.name, [...all.map(threatForce), guardWords(t)], t.town, fateWord(t), t.falls);
      }),
      danger.length > 0 && came.length > 0 && el('h3', { textContent: 'Подошли к границе, войны нет' }),
      ...came.map((t) => row([t.foe], `fig:regiments/${t.regiment}`, t.name, [`${powerName(t.foe)}: ${regimentsWord(t.near)}`], t.town))),
    el('button', { type: 'button', className: 'th-go', textContent: 'Понятно', onclick: () => close(done) })));
  veil.onkeydown = (e) => void (e.key === 'Escape' && close(done));
  return veil;
}
