// «Страны»: табличка выбранной страны — флаг, имя, кто она, шкала отношений и действия картинками.
import { FRIEND_RELATION, JOIN_RELATION, STANDING_MAX, STANDING_MIN } from '@imp/rules/content';
import { relationOf, standingOf } from '@imp/rules/modules/diplomacy';
import { provincesHeld } from '@imp/rules/modules/politics';
import { deeds, type Asking } from './countryDeeds.ts';
import { many } from './countryFacts.ts';
import { flag, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { isPc } from './fit.ts';
import type { Realms } from './tribes.ts';
import { powerName } from './words.ts';

const part = (style: Partial<Record<'left' | 'background', string>>, className = '', text = ''): HTMLElement => {
  const node = el('i', { className, textContent: text });
  Object.assign(node.style, style);
  return node;
};

/** Шкала от `low` до `high`: монета с числом стоит на своём месте, отметки подписаны снизу. */
function scale(n: number, low: number, high: number, ticks: readonly (readonly [at: number, word: string, short: string])[], words: string, rival: HTMLElement | false = false): HTMLElement {
  const at = (v: number): string => `${((Math.max(low, Math.min(high, v)) - low) * 100) / (high - low)}%`;
  return el('div', { className: `c-scale${n < 0 ? ' bad' : ''}${low < 0 ? ' two' : ''}`, title: words },
    el('span', { className: 'c-bar' }, ...ticks.filter(([v]) => v > low && v < high).map(([v]) => part({ left: at(v) }, 'c-tick')), rival, part({ left: at(n) }, 'c-now', `${n > 0 ? '+' : ''}${n}`.replace('-', '−'))),
    el('span', { className: 'c-marks' }, ...ticks.map(([v, word, short]) => part({ left: at(v) }, v === low ? 'c-low' : v === high ? 'c-high' : '', isPc() ? word : short))));
}

/** Отношения держав: от −100 до 100, союз можно предложить с нуля (Ы1, Ы13). */
const standing = (n: number): HTMLElement =>
  scale(n, STANDING_MIN, STANDING_MAX, [[STANDING_MIN, 'вражда', 'вражда'], [0, 'союз с 0', '0'], [STANDING_MAX, 'дружба', 'дружба']], `Отношения: ${n}`);

/** Отношения с малой страной: 50 — друг (Ы6), 100 — можно звать в империю (А10); точка — лучшая из других держав. */
function relation({ seen, state, me, color }: Scene, id: string, tribe: boolean): HTMLElement {
  const mine = relationOf(state, me, id);
  const [best, theirs] = seen.state.settings.powers.filter((p) => p !== me).map((p) => [p, relationOf(state, p, id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  const rival = theirs > 0 && part({ left: `${Math.min(theirs, JOIN_RELATION)}%`, background: color(best) }, 'c-rival');
  const words = `Отношения: ${mine}${theirs > 0 ? `; ближе всех ${powerName(best)}: ${theirs}` : ''}`;
  return scale(mine, 0, JOIN_RELATION, [[0, '0', '0'], [FRIEND_RELATION, `друг ${FRIEND_RELATION}`, `друг ${FRIEND_RELATION}`], [JOIN_RELATION, `${tribe ? 'колония' : 'в империю'} ${JOIN_RELATION}`, String(JOIN_RELATION)]], words, rival);
}

export function countryPanel(scene: Scene, id: string, realms: Realms, asking: Asking): HTMLElement[] {
  const { seen, me, state, politics } = scene;
  const { powers } = seen.state.settings;
  const host = realms.colonies.find((c) => c.tribe === id)?.host;
  const distant = realms.distant.includes(id);
  const tribe = !!host || distant || realms.tribes.includes(id);
  // Области Нового Света в счёт победы не идут: у племён их число не пишем.
  const held = many(provincesHeld(seen.state.settings, politics, id), ['область', 'области', 'областей']);
  const kind = host ? `колония, хозяин — ${powerName(host)}` : tribe ? 'племя Нового Света' : `${id === me ? 'ваша держава' : powers.includes(id) ? 'великая держава' : 'малая страна'} · ${held}`;
  const busy = id !== me && !host && !distant;
  const note = id === me ? 'Выберите страну на карте или по флагу, чтобы вести с ней дела.' : host ? 'Дела колонии ведёт её хозяин.' : 'Столица не открыта. Дела начнутся, когда её увидит разведка или корабль.';
  return [
    el('div', { className: 'c-who' },
      el('div', { className: 'c-head' }, flag(scene, id), el('div', {}, el('h2', { textContent: powerName(id) }), el('p', { textContent: kind }))),
      busy && (powers.includes(id) ? standing(standingOf(state, me, id)) : relation(scene, id, tribe))),
    el('div', { className: 'deeds' }, ...(busy ? deeds(scene, id, asking, tribe) : [el('p', { className: 'c-note', textContent: note })])),
  ];
}
