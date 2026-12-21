// Товар на складе: сколько есть и, если не хватает, кнопка к тому, кто даст, — значок как в складе «Хозяйства». Её ставят табличка панели отряда и меню у клетки. Рынка здесь нет: торговля — свой экран.
import { el } from './dom.ts';
import { amount, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Source, Stuff } from './shortage.ts';
import { word } from './words.ts';

/** Значок того, кто даст товар, — как в складе «Хозяйства». */
const SIGN: Record<Exclude<Source, 'buy'>, string> = { make: 'Хозяйство', builder: 'builder', engineer: 'engineer', explorer: 'explorer' };
const HOW: Record<Exclude<Source, 'buy'>, string> = { make: 'сделать в «Хозяйстве»', builder: 'строитель поднимет клетку с сырьём', engineer: 'инженер проведёт дорогу к сырью', explorer: 'исследователь найдёт руду' };

/** Товар на складе; не хватает — кнопка к тому, кто даст, кроме рынка. */
export function stuff({ good, have, source: from, coming }: Stuff, supply: (source: Source) => void): HTMLElement {
  // Торговли в панели отряда нет: рынок — свой экран. Не хватает товара — число красное, и всё.
  const source = from === 'buy' ? null : from;
  const short = !!from && !coming;
  const name = word('good', good);
  const said = `${titled(name)}: есть ${have}` + (source ? `. ${coming ? 'Будет к следующему ходу' : titled(HOW[source])}` : '');
  const parts = amount(good, have, short).childNodes;
  if (!source) return el('span', { className: 'have', title: said, role: 'img', ariaLabel: said }, ...parts);
  return el('button', { type: 'button', className: coming ? 'have need coming' : 'have need', title: said, ariaLabel: said, onclick: () => supply(source) }, ...parts, el('span', { className: 'who' }, icon(SIGN[source])));
}
