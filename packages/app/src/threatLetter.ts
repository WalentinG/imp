// Лист донесения об угрозе: заголовок, несколько строк шрифтом игры и рисунок пером. Рисунки — art/letter (scripts/pen-art.py), вид — threat.css.
import type { RegimentKind } from '@imp/rules/content';
import type { Point } from './forceOrders.ts';
import { el } from './dom.ts';
import { flagImg } from './signView.ts';
import type { Letter, Roll } from './threatWords.ts';
import { powerName } from './words.ts';

const SHOWN = 5;
const drawn = (name: string, className = ''): HTMLElement => el('img', { src: `art/letter/${name}.webp`, alt: '', className });
const rank = (kinds: readonly RegimentKind[], most: number): HTMLElement => el('div', { className: 'lt-rank' }, ...kinds.slice(0, most).map((kind) => drawn(kind)));

/** Враг на рисунке: знамя, полки или корабли и подпись, как подписывают карту. */
const camp = ({ foe, army, landing, fleet: sea }: Letter['foes'][number], most: number): HTMLElement => {
  const fleet = sea ?? landing;
  return el('div', { className: `lt-camp${fleet && !army.length ? ' sea' : ''}` },
  el('div', { className: 'lt-host' }, el('span', { className: 'lt-pole' }, flagImg(foe)), army.length > 0 && rank(army, most),
    fleet && el('div', { className: 'lt-rank' }, ...Array.from({ length: Math.min(fleet.ships, army.length ? 1 : 2) }, () => drawn(fleet.kind)))),
  el('span', { className: 'lt-label', textContent: powerName(foe) }));
};

/** Путь врага к городу красными чернилами. */
const WAY = '<svg viewBox="0 0 200 90" aria-hidden="true"><g fill="none" stroke="#a3271a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M194 24C150 8 88 14 24 60" stroke-dasharray="13 9"/><path d="M44 62L20 63L29 40"/></g></svg>';

export function threatLetter({ head, name, city, guard, foes, lines, verdict, grave, capital }: Letter, year: number): HTMLElement {
  const way = el('div', { className: 'lt-way' });
  way.innerHTML = WAY;
  return el('article', { className: `lt-sheet${capital ? ' capital' : ''}` },
    el('p', { className: 'lt-date', textContent: `Донесение · ${year} год` }),
    el('h2', { textContent: head }),
    el('div', { className: 'lt-text' }, ...lines.map((text) => el('p', { textContent: text })), el('p', { className: grave ? 'grave' : 'calm', textContent: verdict })),
    el('div', { className: `lt-draw${foes.some((f) => f.landing || f.fleet) ? ' shore' : ''}` },
      el('div', { className: 'lt-home' }, el('div', { className: 'lt-city' }, drawn(`${city.kind}-${Math.min(3, city.fort)}`), el('span', { className: 'lt-label', textContent: name })), guard.length > 0 && rank(guard, 4)),
      way,
      el('div', { className: 'lt-foes' }, ...foes.slice(0, 3).map((f) => camp(f, foes.length > 1 ? 3 : SHOWN)))));
}

/** Лист о границах: строка на область — город, кто рядом и чем кончится удар; касание ведёт на карту. */
export function threatRoll({ head, rows }: Roll, year: number, look: (at: Point) => void): HTMLElement {
  return el('article', { className: 'lt-sheet' },
    el('p', { className: 'lt-date', textContent: `Донесение · ${year} год` }),
    el('h2', { textContent: head }),
    el('div', { className: 'lt-roll' }, ...rows.map(({ name, town, city, note, fate, grave }) => el('button', { type: 'button', className: 'lt-row', disabled: !town, onclick: () => town && look(town) },
      drawn(`${city.kind}-${Math.min(3, city.fort)}`), el('span', {}, el('b', { textContent: name }), el('small', { textContent: note })), el('em', { className: grave ? 'grave' : '', textContent: fate })))));
}
