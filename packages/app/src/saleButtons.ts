// Путь к деньгам на виду: в «Рынке» — одна кнопка «Продать изделия».
import { el } from './dom.ts';

const coins = (n: number): string => `+${n.toLocaleString('ru-RU')}`;

/** «Продать»: изделия со склада в свободные трюмы, дорогие первыми. */
export function sellButton(gain: number, onclick: () => void): HTMLElement {
  const said = `Продать изделия со склада: ${coins(gain)} по нынешним ценам`;
  return el('button', { type: 'button', className: 'sh-gold mk-sell', title: said, ariaLabel: said, onclick }, el('span', { textContent: 'Продать изделия' }), el('b', { textContent: coins(gain) }));
}
