// Низкая строка выбранных полков или кораблей для узкого телефона: кто пойдёт, сколько их и сила. Плитки — в окне «Детали».
import { button, el } from './dom.ts';
import { titled } from './economyParts.ts';
import { hpBar } from './forceTiles.ts';

export interface BriefFace {
  readonly art: HTMLElement;
  /** Имена отмеченных. */
  readonly names: readonly string[];
  /** Сколько войск этого рода на клетке всего. */
  readonly all: number;
  /** Средняя сила отмеченных, %. */
  readonly strength: number;
  readonly buttons: HTMLElement | null;
  readonly shut: HTMLElement;
}

/** «Каракка ×3»; разные виды — «Корабли ×3». */
export const briefName = (names: readonly string[], many: string): string => {
  const one = new Set(names).size === 1 ? names[0]! : many;
  return `${titled(one)}${names.length > 1 ? ` ×${names.length}` : ''}`;
};

export function forceBrief({ art, names, all, strength, buttons, shut }: BriefFace, many: string, details: () => void): HTMLElement {
  return el('div', { className: 'unit fbrief' },
    el('div', { className: 'face' }, art),
    el('div', { className: 'say' }, el('h3', { textContent: briefName(names, many) }), buttons),
    shut,
    el('div', { className: 'brief' },
      el('span', { className: 'bhp', title: `сила ${strength}%` }, hpBar(strength), el('b', { textContent: `${strength}%` }), names.length < all && el('small', { textContent: `из ${all}` })),
      button('Детали ›', details, 'more')));
}
