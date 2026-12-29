// «Летопись наук»: изученные науки на листе пергамента — год на полях, рядом что открыто; касание ведёт в окно науки. Вид — annals.css.
import type { TechId } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { powerName } from './names.ts';
import { nameOf, type ScienceScene } from './scienceParts.ts';
import { named } from './shellParts.ts';
import { techPicture } from './techFace.ts';
import { gives } from './techText.ts';

/** Науки по годам, от новых к старым; известные с начала партии — последними, без года. */
export function chronicle({ known, year }: Pick<ScienceScene, 'known' | 'year'>): [number | null, TechId[]][] {
  const years = new Map<number | null, TechId[]>();
  for (const id of [...known].reverse()) years.set(year(id), [...(years.get(year(id)) ?? []), id]);
  return [...years].sort(([a], [b]) => (b ?? 0) - (a ?? 0));
}

export function annals(scene: ScienceScene, close: () => void): HTMLElement {
  const entry = (id: TechId): HTMLElement => {
    const b = named(button('', () => scene.look(id), 'an-entry'), nameOf(id));
    b.append(el('i', {}, techPicture(id)), el('span', {}, el('b', { textContent: nameOf(id) }), el('small', { textContent: titled(gives(id)) })));
    return b;
  };
  const years = chronicle(scene).map(([year, ids]) => el('section', { className: 'an-year' }, el('h3', { className: year ? '' : 'an-old', textContent: year ? String(year) : 'Издавна' }), el('div', {}, ...ids.map(entry))));
  const shut = named(button('×', close, 'sh-x an-shut'), 'Закрыть');
  const veil = el('div', { className: 'annals', onclick: (event: MouseEvent) => event.target === veil && close() },
    el('div', { className: 'an-sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Летопись наук' }, shut,
      el('header', { className: 'an-head' }, el('h2', { textContent: 'Летопись наук' }), el('p', { textContent: `${powerName(scene.me)} · изучено ${scene.known.length}` })),
      el('div', { className: 'an-body' }, ...(years.length ? years : [el('p', { className: 'an-none', textContent: 'Первая запись ещё впереди' })])),
      el('i', { className: 'an-seal' }, el('img', { src: `art/flags/${scene.me}.svg`, alt: '' }))));
  veil.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return veil;
}
