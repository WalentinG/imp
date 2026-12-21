// Лист «Конец хода»: перед ходом — что будет. Сверху казна: сколько уйдёт и по каким статьям, что останется;
// ниже разделы приказов с ценой — товары и деньги со склада, что появится; внизу итог по складу и две кнопки.
import { el, fill } from './dom.ts';
import { figure } from './economyParts.ts';
import { artUrl } from './economyArt.ts';
import { icon } from './icons.ts';
import { ledger } from './moneyView.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { flagImg, signOf } from './signView.ts';
import { turnPlan, type PlanPart, type PlanRow, type Stuff } from './turnPlan.ts';
import { word } from './words.ts';

export interface TurnSheet {
  readonly root: HTMLElement;
  /** `idle` — сколько ждут приказа; `go` — закончить ход, `wait` — к тем, кто ждёт. */
  open(party: Party, idle: number, go: () => void, wait: () => void): void;
  close(): void;
}

const sum = (n: number): string => n.toLocaleString('ru-RU');

/** Товар, рабочий или деньги картинкой с числом; `plus` — появится, иначе уйдёт. */
function chip(code: string, n: number, plus: boolean): HTMLElement {
  const name = code === 'money' ? 'деньги' : word('good', word('worker', code));
  const picture = code === 'money' ? icon('money') : artUrl('workers', code) ? figure('workers', code) : figure('goods', code);
  return el('span', { className: `chip${plus ? ' plus' : ''}${code === 'money' ? ' cash' : ''}`, title: `${name}: ${plus ? '+' : '−'}${n}` }, picture, el('b', { textContent: `${plus ? '+' : ''}${sum(n)}` }));
}
/** Деньги первыми: на них смотрят прежде всего. */
const chips = (stuff: Stuff | undefined, plus: boolean): HTMLElement[] =>
  Object.entries(stuff ?? {}).filter(([, n]) => n).sort(([a], [b]) => Number(b === 'money') - Number(a === 'money')).map(([code, n]) => chip(code, n!, plus));

const row = ({ sign, text, cost, gain }: PlanRow): HTMLElement =>
  el('div', { className: 'prow' }, el('i', { className: 'psig' }, signOf(sign)), el('span', { className: 'ptext', textContent: text }),
    el('span', { className: 'pcost' }, ...chips(cost, false), gain ? el('span', { className: 'arrow', textContent: '→' }) : null, ...chips(gain, true)));

const part = ({ title, sign, rows }: PlanPart): HTMLElement =>
  el('section', { className: 'ppart' }, el('h4', {}, el('i', {}, signOf(sign)), el('span', { textContent: title })), ...rows.map(row));

export function turnSheet(): TurnSheet {
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Конец хода' });
  const root = el('section', { className: 'endturn', hidden: true }, sheet);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();

  return {
    root,
    close,
    open(party, idle, go, wait) {
      const plan = turnPlan(party);
      const { year, turn } = party.game.state;
      const back = el('button', { type: 'button', className: 'begin', textContent: 'Вернуться', onclick: close });
      const end = el('button', { type: 'button', className: 'begin main', onclick: () => (close(), go()) }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('span', { textContent: 'Закончить ход' }));
      const store = Object.keys(plan.goods).length || Object.keys(plan.made).length
        ? el('div', { className: 'pstore' },
          Object.keys(plan.goods).length > 0 && el('div', {}, el('small', { textContent: 'Со склада уйдёт' }), el('span', { className: 'pcost' }, ...chips(plan.goods, false))),
          Object.keys(plan.made).length > 0 && el('div', {}, el('small', { textContent: 'Появится' }), el('span', { className: 'pcost' }, ...chips(plan.made, true))))
        : null;
      fill(sheet,
        el('div', { className: 'phead' }, flagImg(party.me), el('h2', {}, el('span', { textContent: 'Конец хода' }), el('small', { textContent: `${powerName(party.me)} · ${year} год · ход ${turn}` }))),
        ledger(plan.spent, plan.got, { text: plan.spent.length || plan.got.length ? 'Останется в казне' : 'В казне, трат нет', n: plan.after, about: plan.about }),
        idle > 0 && el('button', { type: 'button', className: 'pidle', onclick: () => (close(), wait()) }, icon('work'), el('span', { textContent: `Ждут приказа: ${idle}` }), el('b', { textContent: 'К ним ›' })),
        plan.parts.length ? el('div', { className: 'pparts' }, ...plan.parts.map(part)) : el('p', { className: 'calm', textContent: 'Приказов на этот ход нет.' }),
        store,
        el('div', { className: 'pgo' }, back, end));
      root.hidden = false;
      end.focus();
    },
  };
}
