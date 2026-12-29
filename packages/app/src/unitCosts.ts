// Панель отряда ниже шапки, как в Imperialism II, но одной таблицей: столбец — товар, сверху остаток после приказов хода, ниже строка на работу.
// Нехватка красным, закрытое наукой бесцветно, причина — касанием строки. Строителю и купцу — сколько клеток с чем ждёт, исследователю — где искать руду.
import type { Game } from '@imp/rules';
import { landPrice, type Good } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { amount, figure, titled } from './economyParts.ts';
import { leftOf } from './economyLimits.ts';
import { icon } from './icons.ts';
import { workName } from './names.ts';
import { lacks, pricesOf, stuffOf, type Source } from './shortage.ts';
import { closedGood, opensGood } from './stockShelf.ts';
import { lasts } from './stuffButton.ts';
import { picture } from './tapMenu.ts';
import { fieldsOf, jobsOf, searchOf, type Gap, type Job } from './unitJobs.ts';
import { word } from './words.ts';

/** «1 ход», «2 хода», «5 ходов». */
export const turnsWord = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ход' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'хода' : 'ходов'}`;

const head = (title: string, right: string): HTMLElement =>
  el('div', { className: 'sect' }, el('span', { textContent: title }), el('i'), el('span', { className: 'right', textContent: right }));

/** Кто даст — коротко, для строки работы. */
const WHO: Record<Exclude<Source, 'make' | 'buy'>, string> = { builder: 'строитель', engineer: 'инженер', explorer: 'исследователь' };
const whoOf = ({ source, coming }: Gap): string =>
  coming ? 'будет через ход' : source === 'make' ? '«Хозяйство»' : source === 'buy' ? '«Рынок»' : source ? WHO[source] : '';
/** «доски 6 — инженер, чугун 6 — исследователь; или «Рынок»». */
const lackText = (gaps: readonly Gap[]): string =>
  `не хватит: ${gaps.map((g) => `${word('good', g.good)} ${g.lack}${whoOf(g) ? ` — ${whoOf(g)}` : ''}`).join(', ')}${gaps.some((g) => g.market) ? '; или «Рынок»' : ''}`;

/** Что сказать о работе под таблицей: какая наука откроет, чего не хватит и кто даст, где можно. */
const whyOf = ({ state, tech, gaps, note, turns }: Job): string =>
  state === 'off' ? (tech ? `нужна наука «${tech}»` : 'нужна наука') : gaps.length ? lackText(gaps) : [turnsWord(turns), note].filter(Boolean).join(' · ');

/** Строка таблицы: значок, имя, по столбцу на товар, срок. Не хватает — число красное, закрыто наукой — строка бесцветна. Касание — причина под таблицей. */
function row(job: Job, goods: readonly string[], say: (text: string, from: HTMLElement) => void): HTMLElement {
  const { price, needs, turns, state } = job;
  const name = price.sign === 'improve' ? `Уровень ${price.label}` : price.sign === 'fort' ? `Форт ${price.label}` : titled(workName(price.sign));
  const cells = goods.map((good) => {
    const need = needs.find((n) => n.good === good);
    return need ? el('b', { className: state !== 'off' && need.have < need.need ? 'jn bad' : 'jn', title: `${titled(word('good', good))}: нужно ${need.need}, есть ${need.have}`, textContent: String(need.need) }) : el('span', { className: 'jn' });
  });
  const why = whyOf(job);
  const line = el('button', { type: 'button', className: `jrow ${state}`, title: `${name}: ${why}`, ariaLabel: `${name}: ${needs.map((n) => `${word('good', n.good)} ${n.need} из ${n.have}`).join(', ')}; ${turnsWord(turns)}; ${why}` },
    picture(price.sign === 'town' ? 'town' : `sign:${price.sign}`), el('span', { className: 'jname', textContent: name }), ...cells, el('span', { className: 'jt', textContent: String(turns) }));
  line.onclick = () => say(`${name}: ${why}`, line);
  return line;
}

/** Клетки с товарами: сколько строитель может поднять, купец — купить. */
const fields = (list: ReturnType<typeof fieldsOf>, said: string): HTMLElement[] =>
  list.map(({ good, n }) => {
    const chip = amount(good, n);
    chip.title = chip.ariaLabel = `${titled(word('good', good))}: ${said} ${n}`;
    return chip;
  });

/** Исследователь: местность, сколько клеток не разведано и какая руда там бывает (К5, К6, Й4). */
function search(seen: Game, unit: Unit): HTMLElement {
  return el('div', { className: 'costs' }, head('Где искать', 'не разведано'),
    ...searchOf(seen, unit).map(({ code, left, ores, oneIn }) => {
      const name = titled(word('terrain', code));
      return el('div', { className: left ? 'srow' : 'srow off', title: `${name}: не разведано ${left}; руда в 1 клетке из ${oneIn}` },
        icon(`terrain:${code}`), el('span', { className: 'jname', textContent: name }),
        el('span', { className: 'sores' }, ...ores.map((o) => el('span', { title: word('good', o), role: 'img', ariaLabel: word('good', o) }, figure('goods', o)))),
        el('b', { textContent: String(left) }));
    }));
}

/** Одна строка для низкой карточки телефона: у инженера и путейца — остаток, у строителя и купца — где есть работа, у исследователя — где не разведано. */
export function unitBrief(seen: Game, draft: Draft, unit: Unit): HTMLElement {
  if (unit.kind === 'explorer')
    return el('span', { className: 'ustock' }, ...searchOf(seen, unit).filter(({ left }) => left).map(({ code, left }) =>
      el('span', { className: 'amt', title: `${word('terrain', code)}: не разведано ${left}` }, icon(`terrain:${code}`), el('b', { textContent: String(left) }))));
  const list = fieldsOf(seen, unit);
  return list.length ? el('span', { className: 'ustock' }, ...fields(list.slice(0, 4), 'клеток')) : unitStock(seen, draft, unit);
}

/** Склад одной строкой для низкой карточки телефона: только открытые наукой товары, нехватка — красным. */
function unitStock(seen: Game, draft: Draft, unit: Unit): HTMLElement {
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const list = unit.kind === 'explorer' ? [] : stuffOf(seen, draft, unit.power, pricesOf(seen, unit)).filter((s) => !closedGood(science, unit.power, s.good));
  return el('span', { className: 'ustock' }, ...list.map((s) => amount(s.good, s.have, !!s.source && !s.coming && s.turns === undefined)));
}

/** Купец: что можно купить и от какой цены (Й21–Й23). */
function shopping(seen: Game, draft: Draft, unit: Unit): HTMLElement {
  const list = fieldsOf(seen, unit);
  const least = Math.min(...list.map(({ good }) => landPrice(good) ?? Infinity));
  return el('div', { className: 'costs' }, head('Земля на продажу', 'клеток'),
    list.length ? el('div', { className: 'fields' }, ...fields(list, 'клеток')) : el('p', { className: 'jsay', textContent: 'Купить сейчас нечего: нужна страна с нашим посольством и деньги' }),
    list.length > 0 && el('div', { className: 'fields' }, el('span', { textContent: 'цена от' }), amount('money', least), el('span', { textContent: 'в казне' }), amount('money', leftOf(seen, draft, unit.power, 'money'))));
}

export function unitCosts(seen: Game, draft: Draft, unit: Unit): HTMLElement | null {
  if (unit.kind === 'explorer') return search(seen, unit);
  if (unit.kind === 'merchant') return shopping(seen, draft, unit);
  const prices = pricesOf(seen, unit);
  if (!prices.length) return null;
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const list = stuffOf(seen, draft, unit.power, prices);
  const stuck = lacks(seen, draft, unit);
  const ends = Math.min(...list.map((s) => s.turns ?? Infinity));
  // Рынка в панели нет — только словами, и только о том, что держит работу сейчас или скоро кончится: бронза на форт подождёт.
  const buy = list.filter((s) => s.market && (s.turns !== undefined || stuck.some((l) => l.good === s.good))).map((s) => word('good', s.good));
  // Верх таблицы — склад: столбец на товар. Только что есть: не хватает — число красное; кто даст, говорит строка работы; закрытый наукой товар — бесцветный, с именем науки.
  const shelf = list.map((s) => {
    const chip = amount(s.good, s.have, !!s.source && !s.coming && s.turns === undefined);
    chip.classList.add('have');
    if (closedGood(science, unit.power, s.good)) {
      chip.classList.add('off');
      chip.title = chip.ariaLabel = `${titled(word('good', s.good))}: есть ${s.have}. Откроет наука «${opensGood(s.good as Good) ?? ''}»`;
    }
    return chip;
  });
  const now = stuck.length ? (stuck.every((l) => l.coming) ? 'материалы будут через ход' : 'нет материалов') : ends < Infinity ? `материалы: ${lasts(ends)}` : '';
  const text = [now, buy.length && `${buy.join(', ')} — купить на «Рынке»`].filter(Boolean).join('; ');
  const foot = el('p', { className: `jsay${stuck.length ? ' bad' : ends < Infinity ? ' soon' : ''}`, textContent: titled(text) });
  const table = el('div', { className: 'jtable', role: 'group', ariaLabel: 'Работы: сколько нужно' });
  const say = (said: string, from: HTMLElement): void => {
    foot.className = from.classList.contains('short') ? 'jsay bad' : 'jsay';
    foot.textContent = said;
    table.querySelector('.on')?.classList.remove('on');
    from.classList.add('on');
  };
  table.style.setProperty('--goods', String(list.length));
  table.append(el('div', { className: 'jhead' }, el('span', { className: 'jname', textContent: 'Есть' }), ...shelf, el('img', { className: 'jt', src: 'art/frame/turn.svg', alt: 'ходов', title: 'ходов' })),
    ...jobsOf(seen, draft, unit.power, prices).map((job) => row(job, list.map((s) => s.good), say)));
  const land = fieldsOf(seen, unit);
  return el('div', { className: 'costs' },
    land.length > 0 && head('Можно улучшить', 'клеток'), land.length > 0 && el('div', { className: 'fields' }, ...fields(land, 'улучшить можно клеток')),
    table, foot);
}
