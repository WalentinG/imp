// «Страны»: всё о выбранной стране — кто она и сколько у неё областей, подписанная шкала отношений, что о ней видно, действия картинками.
import { FRIEND_RELATION, JOIN_RELATION, STANDING_MAX, STANDING_MIN } from '@imp/rules/content';
import { relationOf, standingOf } from '@imp/rules/modules/diplomacy';
import { provincesHeld } from '@imp/rules/modules/politics';
import { deeds, type Asking } from './countryDeeds.ts';
import { facts, many } from './countryFacts.ts';
import { flag, row, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import type { Realms } from './tribes.ts';
import { powerName } from './words.ts';

export type { Asking } from './countryDeeds.ts';

const part = (style: Partial<Record<'left' | 'width' | 'background', string>>, className = '', text = ''): HTMLElement => {
  const node = el('i', { className, textContent: text });
  Object.assign(node.style, style);
  return node;
};

/** Шкала от `low` до `high` с подписанными отметками; метка текущего значения стоит над ним. */
function scale(n: number, low: number, high: number, ticks: readonly (readonly [number, string])[], words: string, rival: HTMLElement | false = false): HTMLElement {
  const at = (v: number): string => `${((Math.max(low, Math.min(high, v)) - low) * 100) / (high - low)}%`;
  const from = Math.max(low, Math.min(0, n));
  const fill = part({ left: at(Math.min(from, n)), width: `${(Math.abs(n - Math.max(low, 0)) * 100) / (high - low)}%` }, 'c-fill');
  return el('div', { className: `ties${n < 0 ? ' bad' : ''}`, role: 'img', title: words, ariaLabel: words },
    el('span', { className: 'c-bar' }, fill, ...ticks.map(([v]) => part({ left: at(v) }, 'c-tick')), rival, part({ left: at(n) }, 'c-now', n > 0 && low < 0 ? `+${n}` : String(n))),
    el('span', { className: 'c-marks' }, ...ticks.map(([v, word]) => part({ left: at(v) }, v === low ? 'c-low' : v === high ? 'c-high' : '', `${v > 0 && low < 0 ? '+' : ''}${v}${word ? ` ${word}` : ''}`))),
  );
}

/** Отношения держав: от −100 до 100, союз можно предложить с нуля (Ы1, Ы13). */
const standing = (n: number): HTMLElement =>
  scale(n, STANDING_MIN, STANDING_MAX, [[STANDING_MIN, 'вражда'], [0, ''], [STANDING_MAX, '']], `отношения: ${n}`);

/** Отношения с малой страной: 50 — друг (Ы6), 100 — можно звать в империю (А10); точка — лучшая из других держав. */
function relation(scene: Scene, id: string): HTMLElement {
  const { seen, state, me } = scene;
  const mine = relationOf(state, me, id);
  const [best, theirs] = seen.state.settings.powers.filter((p) => p !== me).map((p) => [p, relationOf(state, p, id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  const rival = theirs > 0 && part({ left: `${Math.min(theirs, JOIN_RELATION)}%`, background: scene.color(best) }, 'rival');
  const words = `отношения: ${mine}${theirs > 0 ? `; лучший соперник — ${powerName(best)}, ${theirs}` : ''}`;
  return scale(mine, 0, JOIN_RELATION, [[0, ''], [FRIEND_RELATION, 'друг'], [JOIN_RELATION, 'в империю']], words, rival);
}

export function countryPanel(scene: Scene, id: string, realms: Realms, asking: Asking): HTMLElement[] {
  const { seen, me, state, politics } = scene;
  const { powers } = seen.state.settings;
  const host = realms.colonies.find((c) => c.tribe === id)?.host;
  const tribe = !!host || realms.tribes.includes(id) || realms.distant.includes(id);
  const kind = id === me ? 'me' : powers.includes(id) ? 'power' : tribe ? 'tribe' : 'minor';
  // Области Нового Света в счёт победы не идут.
  const held = provincesHeld(seen.state.settings, politics, id);
  const who = { me: 'ваша держава', power: 'великая держава', minor: 'малая страна', tribe: host ? 'колония' : 'племя Нового Света' }[kind];
  const head = el('div', { className: 'c-head' }, flag(scene, id), el('div', {}, el('h2', { textContent: powerName(id) }), el('p', { className: 'soft', textContent: tribe ? who : `${who} · ${many(held, ['область', 'области', 'областей'])}` })));

  const about = (): HTMLElement[] => {
    if (id === me) return [];
    if (host) return [row(scene, 'colony', 'колония, хозяин', [host])!];
    if (realms.distant.includes(id)) return [el('p', { className: 'soft', textContent: 'Столица не открыта: дела с племенем — когда её увидит разведка или корабль' })];
    return [powers.includes(id) ? standing(standingOf(state, me, id)) : relation(scene, id), facts(scene, id, kind), ...deeds(scene, id, asking, tribe)];
  };
  return [head, ...(id === me ? [facts(scene, id, 'me')] : about())];
}
