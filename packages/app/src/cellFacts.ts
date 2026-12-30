// Строки карточки клетки, которые отвечают «что делать»: уровень и что клетка даёт сейчас и на следующем, кто и за сколько её поднимет или какая наука нужна, чем товар едет на склад и кто это исправит — кнопкой к отряду.
import type { Carry, Growth } from './cellGrowth.ts';
import { el } from './dom.ts';
import { amount, figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapSigns.ts';
import { unitName } from './names.ts';
import { techLink } from './techLink.ts';
import { word } from './words.ts';

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

export interface FactActions {
  /** Есть ли свой отряд этого вида. */
  has(kind: string): boolean;
  /** Выбрать свой отряд этого вида и поставить карту на нём. */
  call(kind: string): void;
  /** Сколько товара останется после приказов хода. */
  left(good: string): number;
}

/** «1 ход», «2 хода», «5 ходов». */
export const turnsWord = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ход' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'хода' : 'ходов'}`;

/** Кнопка к отряду: фигура и слова; отряда нет — только слова. */
function toUnit(kind: string, text: string, act: FactActions): HTMLElement {
  if (!act.has(kind)) return el('span', { className: 'who', textContent: `${text || titled(unitName(kind))}: нанять в «Найме»` });
  const say = `${titled(unitName(kind))} — к нему на карте`;
  return el('button', { type: 'button', className: 'go', title: say, ariaLabel: say, onclick: () => act.call(kind) }, figure('units', kind), el('span', { textContent: text ? `${text} ›` : '›' }));
}

const science = (tech: string | null): HTMLElement => techLink(tech ?? '', [icon('Наука')!, el('span', { textContent: tech ? `«${tech}»` : 'наука' })], 'tech');

/** Уровень словами в конце строки товара: «0 из 4». */
export const levelTail = (g: Growth | null): HTMLElement | null => (g?.good ? el('span', { className: 'lvtext', textContent: `ур. ${g.level} из ${g.max}` }) : null);

/** Уровень, выработка и кто поднимет клетку. */
export function growthRows(g: Growth, act: FactActions): HTMLElement[] {
  if (!g.good) return [el('div', { className: 'fact' }, el('span', { textContent: 'Руда не разведана.' }), toUnit('explorer', 'Найдёт исследователь', act))];
  const good = g.good;
  const locked = (level: number): boolean => !!g.lock && level >= g.lock.level;
  // Уровень точками и словами — строкой выше, у значка товара (`levelTail`).
  const gives = el('div', { className: 'fact' },
    el('span', { textContent: 'Даёт' }), g.now ? amount(good, g.now) : el('b', { textContent: 'ничего' }),
    g.next && el('span', { className: locked(g.next.level) ? 'then off' : 'then' }, el('span', { textContent: `→ на ур. ${ROMAN[g.next.level]}` }), amount(good, g.next.amount)));
  const rows = [gives];
  if (g.lock && !(g.next && locked(g.next.level))) rows.push(el('div', { className: 'fact soft' }, el('span', { textContent: `ур. ${ROMAN[g.lock.level]} откроет` }), science(g.lock.tech)));
  if (!g.next || !g.ours) return rows;
  if (locked(g.next.level)) {
    rows.push(el('div', { className: 'fact' }, el('span', { textContent: `Ур. ${ROMAN[g.next.level]} — нужна наука` }), science(g.lock!.tech)));
    return rows;
  }
  const cost = Object.entries(g.next.cost).map(([code, n]) => amount(code, n, act.left(code) < n));
  rows.push(el('div', { className: 'fact work' }, el('span', { className: 'bill' }, el('span', { textContent: 'Улучшить:' }), ...cost, el('span', { className: 'soft', textContent: turnsWord(g.next.turns) })), toUnit('builder', '', act)));
  return rows;
}

/** Перевозка своей клетки: что на ней лежит, уровень по суше и морем, сколько доедет; нет пути — кто проведёт. */
export function carryRows(c: Carry, good: string | null, made: number | null, act: FactActions): HTMLElement[] {
  const sign = (name: string, say: string): HTMLElement => el('span', { className: 'sign', title: say, innerHTML: signIcon(name) });
  const lying = [c.road && sign('road', 'дорога'), c.rail && sign('rail', 'рельсы'), c.port && sign('port', 'порт')];
  const name = good ? titled(word('good', good)) : 'Товар';
  if (!c.land && !c.water)
    return [el('div', { className: 'fact bad' }, ...lying, el('span', { textContent: `${name} не доедет — нет дороги к столице или порту` }), toUnit('engineer', 'Инженер проведёт', act))];
  const ways = [c.land > 0 && `по суше ${c.land} из 4`, c.water > 0 && `морем ${c.water} из 4`].filter(Boolean).join(' · ');
  const row = el('div', { className: 'fact' }, el('span', { textContent: 'Перевозка' }), ...lying, el('span', { textContent: ways }));
  if (c.reach === null || made === null || c.reach >= made) return [row];
  // Даёт больше, чем везёт дорога (П6): лишнее пропадает.
  return [row, el('div', { className: 'fact warn' }, el('span', { textContent: `доедет ${c.reach} из ${made}` }), c.fix?.by === 'tech' && el('span', { textContent: '— дороги лучше откроет' }), c.fix?.by === 'tech' && science(c.fix.tech))];
}
