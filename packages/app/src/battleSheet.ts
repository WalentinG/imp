// Лист отчёта о бое поверх итога хода: слева нападавший, справа защитник; полки фигурами с полоской потерь, форт, раунды.
import { FLAGS } from './countryParts.ts';
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { BattleView, Side, Troop } from './battleView.ts';
import { word } from './words.ts';

const flagOf = (who: string | null): HTMLElement | null =>
  who && (FLAGS as readonly string[]).includes(who) ? el('img', { className: 'flag', src: `art/flags/${who}.svg`, alt: '' }) : icon(who ? 'Страны' : 'terrain:b');

const rounds = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'раунд' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'раунда' : 'раундов'}`;

/** Полоска потерь: прежние — тёмным, этого боя — красным; 100 — полка нет. */
function bar(from: number, to: number): HTMLElement {
  const node = el('span', { className: 'toll' }, el('i', { className: 'was' }), el('i', { className: 'now' }));
  node.style.setProperty('--from', `${Math.min(from, 100)}%`);
  node.style.setProperty('--to', `${Math.min(to, 100)}%`);
  return node;
}

const troop = ({ kind, from, to, lost }: Troop): HTMLElement => {
  const say = `${titled(word('regiment', kind))}: ${lost ? 'погиб' : `потери ${from} → ${to}`}`;
  return el('span', { className: `troop${lost ? ' lost' : ''}`, title: say, ariaLabel: say }, figure('regiments', kind), bar(from, to));
};

function side(s: Side, role: string, fort: BattleView['fort'] | null): HTMLElement {
  const walls = fort && fort.from > 0
    ? el('span', { className: `b-walls${fort.to < fort.from ? ' hurt' : ''}`, title: `Форт: уровень ${fort.from} → ${fort.to}` }, icon('fort'), el('b', { textContent: fort.to < fort.from ? `${fort.from} → ${fort.to}` : String(fort.from) }))
    : null;
  return el('div', { className: `b-side${s.won ? ' won' : ''}` },
    el('div', { className: 'b-who' }, flagOf(s.who), el('span', {}, el('small', { textContent: role }), el('b', { textContent: titled(s.name) }))),
    el('p', { className: 'b-fate', textContent: s.won ? 'Победа' : 'Поражение' }),
    el('div', { className: 'b-troops' }, walls, ...s.troops.map(troop), !s.troops.length && !walls && el('span', { className: 'b-none', textContent: 'полков не было' })));
}

/** Лист боя; `toMap` — перейти на клетку области (нет клетки — кнопки нет), `back` — закрыть лист; `kicker` — строка над именем области. */
export function battleSheet(view: BattleView, back: () => void, toMap: (() => void) | null, kicker = `Бой за область · ${rounds(view.rounds)}`): HTMLElement {
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaLabel: `Бой за область ${view.place}` },
    el('div', { className: 'b-top' }, el('small', { textContent: kicker }), el('h3', { textContent: view.place }),
      el('button', { type: 'button', className: 'b-shut', textContent: '×', title: 'Закрыть', ariaLabel: 'Закрыть', onclick: back })),
    el('div', { className: 'b-sides' }, side(view.attacker, 'нападает', null), side(view.defender, 'защищается', view.fort)),
    el('div', { className: 'b-go' }, toMap && el('button', { type: 'button', className: 'begin', textContent: 'На карту ›', onclick: toMap }), el('button', { type: 'button', className: 'begin main', textContent: 'Назад', onclick: back })));
  const veil = el('div', { className: 'battle' }, sheet);
  veil.onclick = (e) => void (e.target === veil && back());
  return veil;
}
