// Готовые мелочи каркаса: картуш-заголовок, строка свитка, пустое состояние, «горячее» имя. Вид — shell.css.
import { el } from './dom.ts';
import { icon } from './icons.ts';
import type { Part } from './shell.ts';

/** Имя элемента для ленты и чтения с экрана; родной подсказки браузера нет, чтобы не говорить дважды. */
export function named<T extends HTMLElement>(node: T, text: string): T {
  node.dataset.hot = node.ariaLabel = text;
  return node;
}

/** Заголовок в золотом картуше. */
export const heading = (text: string): HTMLElement => el('h2', { className: 'sh-hd', textContent: text });

/** Строка свитка: картинка, крупное число, подпись. */
export function fact(pic: Part, n: number | string, caption = '', text = ''): HTMLElement {
  const node = el('div', { className: 'sh-fact' }, pic, el('b', { textContent: String(n) }), caption !== '' && el('small', { textContent: caption }));
  return text ? named(node, text) : node;
}

/** Пусто: бледный знак, что здесь будет, и, если можно, что сделать. */
export const emptyNote = (sign: string, text: string, ...more: Part[]): HTMLElement => el('div', { className: 'sh-empty' }, icon(sign), el('p', { textContent: text }), ...more);
