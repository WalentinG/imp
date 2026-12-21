// Выбор у клетки: всплывает на карте там, где коснулись, — картинки приказов с ценой и сроком или причина, почему нельзя.
import type { Game, Order, PowerId } from '@imp/rules';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, titled } from './economyParts.ts';
import type { Point } from './forceOrders.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapSigns.ts';
import type { Source } from './shortage.ts';
import { stuff } from './stuffButton.ts';
import { costOf, type Act, type Answer } from './tapActions.ts';

/** Меню и клетка, у которой оно висит. */
export interface Menu {
  readonly at: Point;
  readonly root: HTMLElement;
}

/** Картинка работы: иконка листа или `sign:` — значок с карты. */
export function picture(sign: string): HTMLElement | null {
  if (!sign.startsWith('sign:')) return icon(sign);
  const node = el('i', { className: 'ico drawn', ariaHidden: 'true' });
  node.innerHTML = signIcon(sign.slice(5));
  return node;
}

export function hourglass(turns: string): HTMLElement {
  return el('span', { className: 'amt', title: `ходов: ${turns}`, role: 'img', ariaLabel: `ходов: ${turns}` }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('b', { textContent: turns }));
}

/** Цена и срок; чего не хватает, то красное. */
export function bill(seen: Game, draft: Draft, me: PowerId, act: Pick<Act, 'order'>): HTMLElement | null {
  const spec = costOf(seen, act as Act);
  if (!spec) return null;
  return el('span', { className: 'bill' }, ...Object.entries(spec.cost).map(([code, n]) => amount(code, n!, leftOf(seen, draft, me, code) < n!)), hourglass(String(spec.turns)));
}

/** `supply` — касание товара, которого не хватает: туда, где его дадут. */
export function tapMenu(seen: Game, draft: Draft, me: PowerId, at: Point, { acts, why, need = [] }: Answer, give: (order: Order) => void, supply: (source: Source) => void): Menu {
  const tile = (act: Act): HTMLElement =>
    el('button', { type: 'button', className: 'act', onclick: () => give(act.order) }, picture(act.sign) ?? el('img', { className: 'ico arrow', src: 'art/frame/next.svg', alt: '' }), el('span', { textContent: titled(act.label) }), bill(seen, draft, me, act));
  return { at, root: el('div', { className: 'tapmenu', role: 'dialog', ariaLabel: 'Что сделать здесь' }, why ? el('p', { textContent: `${titled(why)}.` }) : null, acts.length > 0 && el('div', {}, ...acts.map(tile)),
    // Чего нет и кто даст — кнопками, как в складе; рынок назван словами в причине: торговли у отряда нет.
    ...[need.filter((l) => l.source && l.source !== 'buy')].filter((list) => list.length).map((list) => el('div', { className: 'stuffs' }, ...list.map((l) => stuff({ good: l.good, have: leftOf(seen, draft, me, l.good), source: l.source, coming: l.coming }, supply))))) };
}
