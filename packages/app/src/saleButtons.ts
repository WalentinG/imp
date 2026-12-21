// Путь к деньгам на виду: в «Рынке» — одна кнопка «Продать», в складе «Хозяйства» — выручка, касание ведёт в «Рынок».
import { el } from './dom.ts';
import { icon } from './icons.ts';

const coins = (n: number): string => `+${n.toLocaleString('ru-RU')}`;

/** «Продать»: изделия со склада в свободные трюмы, дорогие первыми. */
export function sellButton(gain: number, onclick: () => void): HTMLElement {
  const said = `Продать изделия со склада: ${coins(gain)} по нынешним ценам`;
  return el('button', { type: 'button', className: 'sale', title: said, ariaLabel: said, onclick }, el('span', { textContent: 'Продать' }), icon('money'), el('b', { textContent: coins(gain) }));
}

/** Выручка за ход, если продать изделия; нечего — ничего. */
export function saleChip(total: number, onclick: () => void): HTMLElement | null {
  if (total <= 0) return null;
  const said = `Рынок: изделия со склада дадут ${coins(total)} за ход`;
  return el('button', { type: 'button', className: 'sale chip', title: said, ariaLabel: said, onclick }, icon('Рынок'), el('b', { textContent: coins(total) }), icon('money'));
}
