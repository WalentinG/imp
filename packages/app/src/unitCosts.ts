// Панель отряда ниже шапки: «Склад» — товары его работ после приказов хода и кто даст недостающее; «Работы» — строка на работу:
// что нужно и сколько есть, срок, хватает ли, закрытое наукой — бесцветно. Исследователю — разведка и где искать руду.
import type { Game } from '@imp/rules';
import type { Good } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { amount, figure, titled } from './economyParts.ts';
import { workName } from './names.ts';
import { lacks, pricesOf, stuffOf, type Source } from './shortage.ts';
import { closedGood, opensGood } from './stockShelf.ts';
import { lasts, stuff } from './stuffButton.ts';
import { picture } from './tapMenu.ts';
import { jobsOf, searchOf, type Gap, type Job } from './unitJobs.ts';
import { word } from './words.ts';

/** «1 ход», «2 хода», «5 ходов». */
export const turnsWord = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ход' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'хода' : 'ходов'}`;

const head = (title: string, right: string, bad = ''): HTMLElement =>
  el('div', { className: 'sect' }, el('span', { textContent: title }), el('i'), el('span', { className: `right${bad}`, textContent: right }));

/** Кто даст — коротко, для строки работы. */
const WHO: Record<Exclude<Source, 'make' | 'buy'>, string> = { builder: 'строитель', engineer: 'инженер', explorer: 'исследователь' };
const whoOf = ({ source, coming }: Gap): string =>
  coming ? 'будет через ход' : source === 'make' ? '«Хозяйство»' : source === 'buy' ? '«Рынок»' : source ? WHO[source] : '';
/** «доски 6 — инженер, чугун 6 — исследователь; или «Рынок»». */
const lackText = (gaps: readonly Gap[]): string =>
  `не хватит: ${gaps.map((g) => `${word('good', g.good)} ${g.lack}${whoOf(g) ? ` — ${whoOf(g)}` : ''}`).join(', ')}${gaps.some((g) => g.market) ? '; или «Рынок»' : ''}`;

/** Строка работы: значок, имя, по товару «нужно/есть», срок, ✓ ✗ или «наука»; под ней — почему нельзя или где дольше. */
function row(job: Job): HTMLElement {
  const { price, needs, turns, state, gaps, tech, note } = job;
  const name = price.sign === 'improve' ? `Ур. ${price.label}` : `${titled(workName(price.sign))}${price.label ? ` ${price.label}` : ''}`;
  const off = state === 'off';
  const cells = needs.map(({ good, need, have }) => {
    const bad = !off && have < need;
    const said = `${titled(word('good', good))}: нужно ${need}, есть ${have}`;
    return el('span', { className: bad ? 'nd bad' : 'nd', title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: String(need) }), el('small', { textContent: `/${have}` }));
  });
  const mark = off ? el('span', { className: 'mk', textContent: 'наука', title: 'закрыто наукой' })
    : el('span', { className: 'mk', textContent: state === 'ok' ? '✓' : '✗', title: state === 'ok' ? 'хватает' : 'не хватает' });
  const why = off ? (tech ? `нужна наука «${tech}»` : 'нужна наука')
    : gaps.length ? lackText(gaps)
    : note;
  return el('div', { className: `job ${state}` },
    el('div', { className: 'jline' }, picture(price.sign === 'town' ? 'town' : `sign:${price.sign}`), el('b', { className: 'nm', textContent: name }),
      el('span', { className: 'nds' }, ...cells), el('span', { className: 'tn', textContent: turnsWord(turns) }), mark),
    why ? el('p', { className: 'jwhy', textContent: why }) : null);
}

/** Исследователь: разведка без материалов и где искать (К5, К6, Й4). */
function search(seen: Game, unit: Unit): HTMLElement {
  const where = searchOf(seen, unit).map(({ where: w, ores, oneIn }) =>
    el('p', { className: 'jwhy' }, el('b', { textContent: titled(w) }), ` — ${ores.map((o) => word('good', o)).join(', ')}; руда в 1 клетке из ${oneIn}`));
  return el('div', { className: 'costs jobs' }, head('Работы', 'ходов'),
    el('div', { className: 'job ok' }, el('div', { className: 'jline' }, picture('sign:prospect'), el('b', { className: 'nm', textContent: titled(workName('survey')) }),
      el('span', { className: 'nds soft', textContent: 'без материалов' }), el('span', { className: 'tn', textContent: turnsWord(1) }), el('span', { className: 'mk', textContent: '✓', title: 'можно' }))),
    head('Где искать', 'клетки с кайлом'), ...where);
}

/** Склад одной строкой для низкой карточки телефона: только открытые наукой товары, нехватка — красным. */
export function unitStock(seen: Game, draft: Draft, unit: Unit): HTMLElement {
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const list = unit.kind === 'explorer' ? [] : stuffOf(seen, draft, unit.power, pricesOf(seen, unit)).filter((s) => !closedGood(science, unit.power, s.good));
  return el('span', { className: 'ustock' }, ...list.map((s) => amount(s.good, s.have, !!s.source && !s.coming && s.turns === undefined)));
}

/** Пусто — у отряда нет работ (купец). */
export function unitCosts(seen: Game, draft: Draft, unit: Unit, supply: (source: Source) => void): HTMLElement | null {
  if (unit.kind === 'explorer') return search(seen, unit);
  const prices = pricesOf(seen, unit);
  if (!prices.length) return null;
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const list = stuffOf(seen, draft, unit.power, prices);
  const stuck = lacks(seen, draft, unit);
  const ends = Math.min(...list.map((s) => s.turns ?? Infinity));
  const say = stuck.length ? (stuck.every((l) => l.coming) ? 'будут через ход' : 'нет материалов') : ends < Infinity ? lasts(ends) : 'после приказов хода';
  // Рынка в панели нет — только словами, и только о том, что держит работу сейчас или скоро кончится: бронза на форт подождёт.
  const buy = list.filter((s) => s.market && (s.turns !== undefined || stuck.some((l) => l.good === s.good))).map((s) => word('good', s.good));
  // Склад: товар и сколько есть; не хватает — кнопка к тому, кто даст; закрытый наукой товар — бесцветный, с именем науки.
  const shelf = list.map((s) => {
    if (!closedGood(science, unit.power, s.good)) return stuff(s, supply);
    const said = `${titled(word('good', s.good))}: есть ${s.have}. Откроет наука «${opensGood(s.good as Good) ?? ''}»`;
    const chip = stuff(s, supply);
    chip.classList.add('off');
    chip.title = chip.ariaLabel = said;
    return chip;
  });
  const market = buy.length ? el('p', { className: 'market', textContent: `${titled(buy.join(', '))} — купить на «Рынке»` }) : null;
  const cls = stuck.length ? ' stuck' : ends < Infinity ? ' ending' : '';
  return el('div', { className: `costs jobs${cls}` },
    head('Склад', say, stuck.length ? ' bad' : ends < Infinity ? ' soon' : ''),
    el('div', { className: 'stuffs', role: 'group', ariaLabel: 'Склад' }, ...shelf), market,
    head('Работы', 'нужно / есть · ходов'),
    ...jobsOf(seen, draft, unit.power, prices).map(row));
}
