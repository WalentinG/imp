// Лист «Торговля» итога хода: на полотне — что привезли, на страницах — продали, богатства, купили склад и итог казны; по бокам — что сделали и что нового.
// Отказы и потери — красным разделом, только когда они есть. Числа — `turnReport.ts`. Вид — report.css.
import { button, el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { isPc } from './fit.ts';
import { icon } from './icons.ts';
import type { Part, ShellParts } from './shell.ts';
import { named } from './shellParts.ts';
import { flagImg, signOf } from './signView.ts';
import { techPicture } from './techFace.ts';
import type { Study } from './turnAhead.ts';
import { total } from './turnMoney.ts';
import type { Line, Report } from './turnReport.ts';
import { word } from './words.ts';

const sum = (n: number): string => n.toLocaleString('ru-RU').replace('-', '−');
const signed = (n: number): string => `${n < 0 ? '−' : '+'}${sum(Math.abs(n))}`;
const coins = (n: number): HTMLElement => el('b', { className: n < 0 ? 'loss' : 'gain', textContent: signed(n) });
const section = (title: string, rows: readonly Part[], none = ''): HTMLElement | null =>
  rows.length || none ? el('section', { className: 'rp-part' }, el('h3', { textContent: title }), ...(rows.length ? rows : [el('p', { textContent: none })])) : null;
const chip = (good: string, n: number, plus = '+'): HTMLElement => named(el('span', { className: 'rp-chip' }, figure('goods', good), el('b', { textContent: `${plus}${n}` })), `${titled(word('good', good))}: ${plus}${n}`);

const deal = (pic: HTMLElement | null, name: string, note: string, money: number, flags: readonly string[] = []): HTMLElement => el('div', { className: 'rp-deal' },
  pic, el('span', {}, el('b', { textContent: titled(name) }), el('small', { textContent: note })), el('span', { className: 'rp-flags' }, ...flags.slice(0, 3).map(flagImg)), coins(money));

/** «Огорожено: …» → мелко что, крупно о чём. */
const said = (text: string): HTMLElement => {
  const cut = text.indexOf(': ');
  return cut < 0 ? el('span', {}, el('b', { textContent: text })) : el('span', {}, el('small', { textContent: text.slice(0, cut) }), el('b', { textContent: titled(text.slice(cut + 2)) }));
};

/** Одинаковые знаки — одним с числом: «инженер ×2». */
function newsOf(lines: readonly Line[], go: (line: Line) => void): HTMLElement[] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) groups.set(line.sign ?? '', [...(groups.get(line.sign ?? '') ?? []), line]);
  return [...groups.values()].map((list) => {
    const b = button('', () => go(list[0]!), 'rp-new');
    b.append(...[signOf(list[0]!.sign), list.length > 1 ? el('b', { textContent: `×${list.length}` }) : null].filter((x) => !!x));
    return named(b, [...new Set(list.map((l) => l.text))].join('; '));
  });
}

export function tradePage(report: Report, studies: readonly Study[], go: (line: Line) => void): Pick<ShellParts, 'top' | 'page' | 'left' | 'right'> {
  const { lines, money, riches, ledger } = report;
  const by = (way: 'hauled' | 'made'): HTMLElement[] => ledger.rows.filter((r) => (r.by[way] ?? 0) > 0).map((r) => chip(r.good, r.by[way]!));
  const [hauled, made] = [by('hauled'), by('made')];
  const deals = (sold: boolean): HTMLElement[] => lines.flatMap(({ deal: d }) => (d && d.sold === sold ? [deal(figure('goods', d.good), word('good', d.good), `${d.count} по ${sum(d.price)}`, (sold ? 1 : -1) * d.count * d.price, d.with)] : []));
  const rich = (riches?.rows ?? []).filter((r) => r.n > 0).map((r) => deal(figure('goods', r.good), word('good', r.good), `${r.n} по ${sum(r.price)}`, r.money));
  // Бои — на своём листе, войны и союзы — в газете; здесь то, что сорвалось в делах.
  const bad = lines.filter((l) => l.bad && !l.battle && !l.text.startsWith('Морской бой') && l.part !== 'countries');
  const fresh = lines.filter((l) => l.rank === 1 && !l.bad && !l.goods);
  const TEXT: Readonly<Record<string, string>> = { trade: 'Покупки' };
  const change = total(money.got) - total(money.spent);
  const sums = el('div', { className: 'rp-sum' },
    ...[...money.got.map((c) => [c, c.n] as const), ...money.spent.map((c) => [c, -c.n] as const)].map(([c, n]) => el('div', {}, el('span', { textContent: TEXT[c.key] ?? c.text }), coins(n))),
    change !== 0 && el('div', { className: 'all' }, el('span', { textContent: 'Итого' }), coins(change)),
    el('div', { className: 'all' }, el('span', {}, icon('money'), 'В казне'), el('b', { className: money.now < 0 ? 'loss' : '', textContent: sum(money.now) })));

  const sold = section('Продали', deals(true), 'Сделок не было');
  const bought = section('Купили', deals(false), 'Ничего не купили');
  const treasure = section('Богатства', rich);
  const failed = section('Не вышло', bad.map((line) => {
    const b = button('', () => go(line), 'rp-bad');
    b.append(...[signOf(line.sign), said(line.text)].filter((x) => !!x));
    return b;
  }));
  failed?.classList.add('bad');
  const science = section('Наука идёт', studies.map((s) => {
    const fill = el('i');
    fill.style.width = `${(s.bar.was * 100) / s.bar.of}%`;
    return el('div', { className: 'rp-study' }, techPicture(s.tech), el('span', {}, el('b', { textContent: s.title }), el('span', { className: 'rp-bar' }, fill), el('small', { textContent: s.note })));
  }));
  /** Весь склад: сколько лежит и на сколько стало больше или меньше. */
  const shelf = [...ledger.rows.map((r) => ({ good: r.good, n: r.now, by: r.now - r.was })), ...ledger.still.map((r) => ({ ...r, by: 0 }))].filter((r) => r.n || r.by);
  const stock = section('На складе', shelf.length ? [el('div', { className: 'rp-stock' }, ...shelf.map(({ good, n, by }) => named(el('span', {}, figure('goods', good), el('b', { textContent: String(n) }), by !== 0 && el('small', { className: by < 0 ? 'loss' : 'gain', textContent: signed(by) })), `${titled(word('good', good))}: ${n}${by ? ` (${signed(by)})` : ''}`)))] : []);
  const news = newsOf(fresh, go);
  const top = el('div', { className: 'rp-haul' }, el('h3', { textContent: hauled.length ? 'Привезли' : 'В этот ход ничего не привезли' }), hauled.length > 0 && el('div', {}, ...hauled));
  if (isPc()) return {
    top, left: made.length ? [el('h3', { textContent: 'Сделали' }), ...made] : [], right: news.length ? [el('h3', { textContent: 'Новое' }), ...news] : [],
    page: el('div', { className: 'rp-book' }, el('div', {}, sold, treasure, science, stock), el('div', {}, failed, bought, sums)),
  };
  const row = (title: string, items: readonly HTMLElement[]): HTMLElement | null => (items.length ? section(title, [el('div', { className: 'rp-row' }, ...items)]) : null);
  return { top, page: el('div', { className: 'rp-book' }, failed, sold, bought, treasure, sums, row('Сделали', made), row('Новое', news), science, stock) };
}
