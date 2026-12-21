// Окно «Путь»: дерево вокруг выбранной науки открывается по кнопке поверх экрана, а не занимает его.
import type { TechId } from '@imp/rules/content';
import { el } from './dom.ts';
import { titled } from './economyParts.ts';
import { sciencePath } from './sciencePath.ts';
import { word } from './words.ts';

/** Лист в багете посреди затемнённого экрана; нажатая плитка становится выбранной, окно остаётся. */
export function scienceTree(chosen: TechId, known: readonly TechId[], overseas: boolean, tile: (id: TechId) => HTMLElement, close: () => void): HTMLElement {
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Путь науки' },
    el('h3', { textContent: titled(word('tech', chosen)) }),
    shut,
    sciencePath(chosen, known, overseas, tile),
    el('p', { className: 'legend' }, el('i', { className: 'up' }), 'нужно прежде', el('i', { className: 'down' }), 'откроет'));
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
