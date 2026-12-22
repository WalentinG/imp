// «Сводка» итога хода: казна было → стало по статьям и почему на карте потом другое число, наука с накопленным и сроком,
// события эпохи карточками с картинкой. Отказы и строки разделов рисует `reportScreen.ts`.
import type { BattleView } from './battleView.ts';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Held } from './purse.ts';
import { flagImg, signOf } from './signView.ts';
import type { Ahead } from './turnAhead.ts';
import type { Coin } from './turnMoney.ts';
import type { Line, Report } from './turnReport.ts';

const sum = (n: number): string => n.toLocaleString('ru-RU').replace('-', '−');
const HELD: Readonly<Record<Held, string>> = { science: 'наука', market: 'заявки рынка', countries: '«Страны»', other: 'работы и найм' };

/** Почему на карте другое число: что вычтено заранее и что ещё придёт. Совпадает с казной — пусто. */
function mapNote({ now, map }: Report['money'], turn: number): HTMLElement | null {
  if (map.money === now && !map.income) return null;
  const shown = `${sum(map.money)}${map.income ? ` +${sum(map.income)}` : ''}`;
  const held = map.held.map((h) => `${HELD[h.key]} −${sum(h.n)}`).join(', ');
  return el('div', { className: 'rnote' }, el('b', { textContent: `На карте будет «${shown}»` }),
    held && el('span', { textContent: `${held} — планы на ход ${turn} держатся, пока их не сменят; их цена вычтена сразу.` }),
    map.income > 0 && el('span', { textContent: `+${sum(map.income)} — выручка продаж по плану, придёт после хода.` }));
}

/** Казна: было, траты и приход по статьям, стало; статья открывает свою вкладку. */
export function purseCard(money: Report['money'], turn: number, open: (key: string) => void): HTMLElement | null {
  if (!money.spent.length && !money.got.length && money.map.money === money.now && !money.map.income) return null;
  const chip = (c: Coin, minus: boolean): HTMLElement =>
    el('button', { type: 'button', className: `rcoin${minus ? ' out' : ''}`, title: `${c.text}: ${minus ? '−' : '+'}${sum(c.n)}`, onclick: () => open(c.key) }, el('i', {}, signOf(c.sign)), el('span', { textContent: c.text }), el('b', { textContent: `${minus ? '−' : '+'}${sum(c.n)}` }));
  const spent = money.spent.reduce((s, c) => s + c.n, 0);
  const got = money.got.reduce((s, c) => s + c.n, 0);
  return el('section', { className: 'rcard rpurse' },
    el('div', { className: 'rmain' },
      el('h4', {}, icon('money'), el('span', { textContent: 'Казна' })),
      el('div', { className: `rflow${money.now < 0 ? ' owe' : ''}` }, el('span', { textContent: sum(money.before) }), spent > 0 && el('em', { className: 'out', textContent: `−${sum(spent)}` }), got > 0 && el('em', { textContent: `+${sum(got)}` }), el('i', { textContent: '→' }), el('b', { textContent: sum(money.now) })),
      el('div', { className: 'rcoins' }, ...money.spent.map((c) => chip(c, true)), ...money.got.map((c) => chip(c, false)))),
    mapNote(money, turn));
}

/** Наука плана: накоплено, вклад, шанс и срок; касание — на «Науку». */
export function scienceCard(rows: readonly Ahead[], go: () => void): HTMLElement | null {
  if (!rows.length) return null;
  return el('section', { className: 'rcard rscience' }, el('h4', {}, icon('Наука'), el('span', { textContent: 'Наука' })),
    ...rows.map((a) => {
      const fill = el('i');
      fill.style.width = `${(a.bar!.will * 100) / a.bar!.of}%`;
      return el('button', { type: 'button', className: 'rtech', onclick: go }, el('span', { className: 'rtpic' }, signOf(a.sign)),
        el('span', { className: 'rttext' }, el('b', {}, a.title, el('small', { textContent: ` ${a.bar!.will} / ${a.bar!.of}` })), el('span', { className: 'rtbar' }, fill), el('small', { textContent: a.note })), el('em', { textContent: '›' }));
    }));
}

/** Картинка боя: флаги сторон и по полку каждой, лицом друг к другу; у защитника без полков — форт. */
export function battleArt(view: BattleView): HTMLElement {
  const troop = (kind: string | undefined, back: boolean): HTMLElement | null => (kind ? el('span', { className: back ? 'back' : '' }, figure('regiments', kind)) : null);
  return el('span', { className: 'eart fight' }, el('span', { className: 'eflags' }, view.attacker.who ? flagImg(view.attacker.who) : null, view.defender.who ? flagImg(view.defender.who) : null),
    troop(view.attacker.troops[0]?.kind, false), view.defender.troops.length ? troop(view.defender.troops[0]!.kind, true) : view.fort.from > 0 ? el('span', { className: 'back' }, icon('fort')) : null);
}

/** События эпохи карточками: картинка, что и о чём; касание — как у строки. `art` — своя картинка (бой). */
export function epochCards(lines: readonly Line[], art: (line: Line) => HTMLElement | null, go: (line: Line) => void): HTMLElement | null {
  const big = lines.filter((l) => l.epoch);
  if (!big.length) return null;
  return el('div', { className: 'repochs' }, el('small', { textContent: 'События эпохи' }), el('div', { className: 'rerow' }, ...big.slice(0, 4).map((line) => {
    const cut = line.text.indexOf(': ');
    const [head, rest] = cut < 0 ? ['', line.text] : [line.text.slice(0, cut), line.text.slice(cut + 2)];
    const leads = !!(line.cell || line.tab || line.battle);
    return el(leads ? 'button' : 'div', { className: `repoch${line.bad ? ' hurt' : ''}`, ...(leads ? { type: 'button', onclick: () => go(line) } : {}) },
      art(line) ?? el('span', { className: 'eart' }, signOf(line.sign)),
      el('span', { className: 'etext' }, head && el('small', { textContent: head }), el('b', { textContent: rest[0]!.toUpperCase() + rest.slice(1) + (leads ? ' ›' : '') })));
  })));
}
