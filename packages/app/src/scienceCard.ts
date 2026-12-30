// Окно науки (лупа): что даёт, кто уже знает и насколько от этого дешевле, что сперва, к чему ведёт, «Сделать целью» и «Изучать».
import type { TechId } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { powerName } from './names.ts';
import { researchPlanOf, startOf } from './researchOrders.ts';
import { waits } from './scienceList.ts';
import { needsOf, pathAround } from './sciencePath.ts';
import { cost, nameOf, plain, techCoin, type ScienceScene } from './scienceParts.ts';
import { forecast } from './sciencePlaces.ts';
import { gives, lessWhy } from './techText.ts';
import { named } from './shellParts.ts';
import { techPicture } from './techFace.ts';

/** Кто знает: флаг и имя; почему дешевле — словами, по причине на строку (У30). */
function wise(scene: ScienceScene, id: TechId): HTMLElement {
  const cost = scene.price(id);
  const who = cost.knowers;
  return el('div', { className: 'sci-wise' }, el('h3', { textContent: 'Уже изучили' }),
    who.length ? el('div', {}, ...who.map((p) => el('span', {}, el('img', { src: `art/flags/${p}.svg`, alt: '' }), powerName(p)))) : el('p', { textContent: 'Пока никто из держав' }),
    scene.state(id) !== 'known' && (who.length ? el('p', { className: 'sci-why' }, ...lessWhy(cost).map((text) => el('span', { textContent: text }))) : el('p', { textContent: 'Чем больше держав её знает и чем дольше, тем дешевле она вам' })));
}

function row(scene: ScienceScene, title: string, ids: readonly TechId[]): HTMLElement | false {
  return ids.length > 0 && el('div', { className: 'sci-links' }, el('h3', { textContent: title }), el('div', {}, ...ids.map((id) => {
    const b = techCoin(scene, id);
    b.append(el('span', { textContent: nameOf(id) }));
    return b;
  })));
}

export function scienceCard(scene: ScienceScene, id: TechId, close: () => void): HTMLElement {
  const { seen, me, draft, known, overseas } = scene;
  const state = scene.state(id);
  const start = state === 'open' ? startOf(seen, draft, me, id) : null;
  const pay = state === 'going' ? (researchPlanOf(seen, draft, me)[id] ?? 0) : start && 'money' in start ? start.money : null;
  const project = pay === null ? null : scene.project(id, pay);
  const needs = needsOf(id, overseas);
  // Чего не хватает, показывает ряд «Сперва нужно».
  const say = state === 'known' ? 'Изучена' : state === 'shut' ? (needs.some((need) => !known.includes(need)) ? '' : titled(waits(scene, id))) : project ? `${project.pay} за ход: ${forecast(project)}${project.help ? `, помощь держав +${project.help} в ход` : ''}` : start && 'reason' in start ? plain(start.reason) : '';
  const act = (text: string, go: () => void, look = 'sh-gold'): HTMLElement => button(text, () => (close(), go()), look);
  const shut = named(button('×', close, 'sh-x sci-x'), 'Закрыть');
  const sheet = el('div', { className: 'sh-win sci-win', role: 'dialog', ariaModal: 'true', ariaLabel: nameOf(id) },
    shut,
    el('div', { className: 'sci-top' }, techPicture(id), el('div', {}, el('h2', { textContent: nameOf(id) }), el('p', { textContent: titled(gives(id)) }), say !== '' && el('p', { className: project && project.turns !== null ? 'sci-state' : 'sci-state no', textContent: say })), state !== 'known' && cost(scene, id)),
    wise(scene, id),
    row(scene, 'Сперва нужно', needs),
    row(scene, 'Ведёт к', pathAround(id, known, overseas).after),
    state !== 'known' && el('div', { className: 'sci-acts' },
      act(id === scene.goal ? 'Снять цель' : '⚑ Сделать целью', () => scene.aim(id), 'sh-gold quiet'),
      state === 'going' && act('Снять проект', () => scene.put(id, null)),
      state === 'open' && pay !== null && act(`Изучать · ${pay} за ход`, () => scene.put(id, pay))));
  const veil = el('div', { className: 'sci-veil', onclick: (event: MouseEvent) => event.target === veil && close() }, sheet);
  veil.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return veil;
}
