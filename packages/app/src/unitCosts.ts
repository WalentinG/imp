// Цены работ отряда и сколько товара на них есть сейчас — в его панели. Не хватает — у товара знак того, кто даст; касание ведёт туда.
import type { Game } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { titled } from './economyParts.ts';
import { lacks, pricesOf, stuffOf, type Price, type Source } from './shortage.ts';
import { stuff } from './stuffButton.ts';
import { picture } from './tapMenu.ts';
import { workName } from './names.ts';
import { word } from './words.ts';

/** Шапка столбца: значок работы и уровень. */
function head({ sign, label, cost, off }: Price): HTMLElement {
  const said = `${titled(workName(sign === 'improve' ? 'level' : sign))}${label ? ` ${label}` : ''}: ` + Object.entries(cost).map(([g, n]) => `${word('good', g)} ${n}`).join(', ');
  return el('span', { className: off ? 'work off' : 'work', title: off ? `${said}. Нужна наука` : said, role: 'img', ariaLabel: said }, picture(sign === 'town' ? 'town' : `sign:${sign}`), label ? el('i', { textContent: label }) : null);
}

/** Пусто — у отряда работ за материалы нет (исследователь, купец). */
export function unitCosts(seen: Game, draft: Draft, unit: Unit, supply: (source: Source) => void): HTMLElement | null {
  const prices = pricesOf(seen, unit);
  if (!prices.length) return null;
  const list = stuffOf(seen, draft, unit.power, prices);
  const stuck = lacks(seen, draft, unit);
  const say = stuck.length ? (stuck.every((l) => l.coming) ? 'будут через ход' : 'нет материалов') : '';
  // Таблица: строка — товар и сколько его есть, столбец — работа и её цена; чего на работу нет, то красное; не открытое наукой — бесцветное.
  const rows = list.flatMap((s) => [stuff(s, supply), ...prices.map(({ cost, off }) => {
    const n = cost[s.good];
    return el('b', { className: off ? 'price off' : n !== undefined && s.have < n ? 'price bad' : 'price', textContent: n === undefined ? '' : String(n) });
  })]);
  const table = el('div', { className: 'table', role: 'group', ariaLabel: 'Цены работ и склад' }, el('span', { className: 'corner', textContent: say || 'есть' }), ...prices.map(head), ...rows);
  table.style.setProperty('--n', String(prices.length));
  return el('div', { className: stuck.length ? 'costs stuffs stuck' : 'costs stuffs' }, table);
}
