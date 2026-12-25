// Лист «Торговля» итога хода: на полотне — что привезли, на левом свитке — что сделали; слева в книге — что случилось (не вышло, новое, наука), справа — торговля, казна и склад.
// Нечего сказать — раздела нет; слева пусто — туда переходит склад. Числа — `turnReport.ts`. Вид — report.css.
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
import { grouped } from './newsWords.ts';
import type { Line, Report } from './turnReport.ts';
import { word } from './words.ts';

const sum = (n: number): string => n.toLocaleString('ru-RU').replace('-', '−');
const signed = (n: number): string => `${n < 0 ? '−' : '+'}${sum(Math.abs(n))}`;
const coins = (n: number): HTMLElement => el('b', { className: n < 0 ? 'loss' : 'gain', textContent: signed(n) });
const section = (title: string, rows: readonly Part[]): HTMLElement | null => (rows.length ? el('section', { className: 'rp-part' }, el('h3', { textContent: title }), ...rows) : null);
const chip = (good: string, n: number): HTMLElement => named(el('span', { className: 'rp-chip' }, figure('goods', good), el('b', { textContent: `+${n}` })), `${titled(word('good', good))}: +${n}`);

const deal = (pic: HTMLElement | null, name: string, note: string, money: number, flags: readonly string[] = []): HTMLElement => el('div', { className: 'rp-deal' },
  pic, el('span', {}, el('b', { textContent: titled(name) }), el('small', { textContent: note })), el('span', { className: 'rp-flags' }, ...flags.slice(0, 3).map(flagImg)), coins(money));

/** «Огорожено: …» → мелко что, крупно о чём. */
const said = (text: string): HTMLElement => {
  const cut = text.indexOf(': ');
  return cut < 0 ? el('span', {}, el('b', { textContent: text })) : el('span', {}, el('small', { textContent: text.slice(0, cut) }), el('b', { textContent: titled(text.slice(cut + 2)) }));
};

/** Новости строками «картинка, что, где»; касание ведёт на место, у новости без места касаться нечего. */
const newsOf = (lines: readonly Line[], go: (line: Line) => void): HTMLElement[] => grouped(lines).map(({ what, about, n, lines: [line] }) => {
  const parts = [signOf(line!.sign), el('span', {}, el('b', { textContent: what }), !!about && el('small', { textContent: about })), n > 1 && el('em', { textContent: `×${n}` })].filter((x) => !!x);
  if (!line!.cell && !line!.tab) return el('div', { className: 'rp-new' }, ...parts);
  const b = button('', () => go(line!), 'rp-new');
  b.append(...parts, el('i', { textContent: '›' }));
  return b;
});

export function tradePage(report: Report, studies: readonly Study[], go: (line: Line) => void): Pick<ShellParts, 'top' | 'page' | 'left'> {
  const { lines, money, riches, ledger } = report;
  const hauled = ledger.rows.filter((r) => (r.by.hauled ?? 0) > 0).map((r) => chip(r.good, r.by.hauled!));
  const made = ledger.rows.filter((r) => (r.by.made ?? 0) > 0).map((r) => el('div', { className: 'rp-made' }, figure('goods', r.good), el('b', { textContent: `+${r.by.made}` }), el('small', { textContent: word('good', r.good) })));
  const deals = (sold: boolean): HTMLElement[] => lines.flatMap(({ deal: d }) => (d && d.sold === sold ? [deal(figure('goods', d.good), word('good', d.good), `${d.count} по ${sum(d.price)}`, (sold ? 1 : -1) * d.count * d.price, d.with)] : []));
  const rich = (riches?.rows ?? []).filter((r) => r.n > 0).map((r) => deal(figure('goods', r.good), word('good', r.good), `${r.n} по ${sum(r.price)}`, r.money));
  // Бои — на своём листе, войны и союзы — в газете; здесь то, что сорвалось в делах.
  const bad = lines.filter((l) => l.bad && !l.battle && !l.text.startsWith('Морской бой') && l.part !== 'countries');
  const fresh = lines.filter((l) => l.rank === 1 && !l.bad);
  const TEXT: Readonly<Record<string, string>> = { trade: 'Покупки' };
  const change = total(money.got) - total(money.spent);
  const sums = el('div', { className: 'rp-sum' },
    ...[...money.got.map((c) => [c, c.n] as const), ...money.spent.map((c) => [c, -c.n] as const)].map(([c, n]) => el('div', {}, el('span', { textContent: TEXT[c.key] ?? c.text }), coins(n))),
    change !== 0 && el('div', { className: 'all' }, el('span', { textContent: 'Итого' }), coins(change)),
    el('div', { className: 'all' }, el('span', {}, icon('money'), 'В казне'), el('b', { className: money.now < 0 ? 'loss' : '', textContent: sum(money.now) })));

  const sold = section('Продали', deals(true));
  const bought = section('Купили', deals(false));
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
  const news = section('Новое', newsOf(fresh, go));
  const top = hauled.length ? el('div', { className: 'rp-haul' }, el('h3', { textContent: 'Привезли' }), el('div', {}, ...hauled)) : null;
  const trade = [sold, bought, treasure];
  if (!isPc()) return { top, page: el('div', { className: 'rp-book' }, failed, news, ...trade, sums, made.length > 0 && section('Сделали', [el('div', { className: 'rp-row' }, ...made)]), science, stock) };
  const told = [failed, news, science];
  const [left, right] = told.some(Boolean) ? [told, [...trade, stock]] : [[stock], trade];
  return { top, left: made.length ? [el('h3', { textContent: 'Сделали' }), ...made] : [], page: el('div', { className: 'rp-book' }, el('div', {}, ...left), el('div', {}, ...right, sums)) };
}
