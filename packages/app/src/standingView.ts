// Власть над Старым Светом в итоге хода: гонка к победе полосками с флагами и карта обоих Светов красками владельцев.
import type { Game, PowerId } from '@imp/rules';
import { newWorld } from '@imp/rules/modules/politics';
import { mapColor } from './atlas.ts';
import { countryColors, minorGreys } from './countryColors.ts';
import { el } from './dom.ts';
import { politics, type Party } from './party.ts';
import { provinceCell } from './places.ts';
import { realmMap, type RealmMap } from './realmShapes.ts';
import { standing, type PowerStanding } from './standing.ts';
import { powerName } from './words.ts';

const STATE: Readonly<Record<NonNullable<PowerStanding['state']>, string>> = { won: 'победа', first: 'впереди', fallen: 'пала' };
/** Сторона клетки в точках рисунка — как в `realmShapes.ts`. */
const SIDE = 10;

/** Держава полосой: флаг, имя, полоса до победы и число; своя выделена. */
function row({ id, held, state }: PowerStanding, me: PowerId, needed: number): HTMLElement {
  const bar = el('i');
  bar.style.width = `${Math.min(100, (held * 100) / needed)}%`;
  return el('li', { className: [state ?? '', id === me ? 'me' : ''].join(' ').trim(), title: `${powerName(id)}: ${held} из ${needed}` },
    el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' }),
    el('span', { className: 'rname' }, powerName(id), state && el('small', { textContent: STATE[state] })),
    el('span', { className: 'rbar' }, bar),
    el('b', { textContent: state === 'fallen' ? '—' : String(held) }));
}

/** Один Свет: земля красками владельцев; в Старом у каждой области державы — знак, их и считает победа. */
function world(me: PowerId, map: RealmMap, color: (id: string) => string, title: string, towns: readonly { x: number; y: number; id: string }[]): HTMLElement {
  const [, , width, height] = map.box;
  const view = el('figure', { className: 'held' });
  view.style.setProperty('--r', String(width / height));
  view.style.setProperty('--w', String(width));
  view.innerHTML = `<svg viewBox="${map.box.join(' ')}" aria-hidden="true">`
    + map.shapes.map((s) => `<path d="${s.path}" fill="${color(s.id)}"/>`).join('')
    + `<path class="inner" d="${map.borders}"/>`
    + map.shapes.map((s) => `<path class="edge${s.id === me ? ' mine' : ''}" d="${s.path}"/>`).join('')
    + towns.map(({ x, y }) => `<rect class="town" x="${(x + (y & 1) / 2 + 0.5) * SIDE - 3}" y="${(y + 0.5) * SIDE - 3}" width="6" height="6" rx="1"/>`).join('')
    + '</svg>';
  view.append(el('figcaption', { textContent: title }));
  return view;
}

export function standingView(party: Party, seen: Game): HTMLElement {
  const { me } = party;
  const { needed, powers } = standing(party);
  const { settings } = seen.state;
  const held = politics(seen);
  const colors = countryColors(Object.values(held.owners));
  const grey = minorGreys(settings);
  const color = (id: string): string => mapColor(id) ?? (settings.powers.includes(id) ? colors : grey).get(id) ?? '#8a8f88';
  const far = newWorld(settings);
  const towns = Object.entries(held.owners).flatMap(([province, owner]) => {
    const cell = owner && settings.powers.includes(owner) && !far.has(Number(province)) ? provinceCell(seen, me, Number(province)) : undefined;
    return cell ? [{ ...cell, id: owner! }] : [];
  });
  const list = el('ul', { className: 'race' }, ...[...powers].sort((a, b) => b.held - a.held).map((p) => row(p, me, needed)));
  const maps = [realmMap(seen, me, true), realmMap(seen, me, false)];

  return el('div', { className: 'standing' },
    el('div', { className: 'plate' },
      el('h3', {}, `Гонка к ${needed} областям`, el('small', { textContent: `у кого ${needed} — победа` })),
      list,
      el('div', { className: 'raxis' }, el('span'), el('span'), el('span', {}, el('span', { textContent: '0' }), el('span', { textContent: String(Math.round(needed / 2)) }), el('span', { textContent: `${needed} ✦` })), el('span'))),
    el('div', { className: 'maps' },
      !!maps[0] && world(me, maps[0], color, 'Новый Свет', []),
      !!maps[1] && world(me, maps[1], color, 'Старый Свет', towns)));
}
