// Разделы «Книги» Армия и Флот: строка на область или место — имя и фигуры по видам с числом. Сон, роспуск и улучшение поштучно — в книге на карте (`forceWindow.ts`).
import type { Game, Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { armyGroups, fleetGroups, type Group, type Toggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { regimentHealth, shipHealth } from './forceHealth.ts';
import { costOf, hpBar } from './forceTiles.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapSigns.ts';
import { orderText, plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

export interface Ledger {
  readonly seen: Game;
  readonly party: Party;
  set(next: Draft): void;
  look(x: number, y: number): void;
  /** Пустой раздел: «Нанять ›» — в «Найм». */
  hire(section: 'Армия' | 'Флот' | 'Отряды'): void;
  /** Выбрать на карте свой отряд этого вида: «Инженер проведёт ›». */
  call(kind: string): void;
  /** Сказать причину бледной кнопки: на телефоне подсказки нет. */
  say(text: string): void;
  /** Какому отряду кнопка «Распустить» уже задала «Точно?». */
  readonly asking: string | null;
  ask(unit: string | null): void;
}

/** Значок приказа — тот же, что на карте. */
export const sign = (name: string, title: string): HTMLElement => {
  const node = el('span', { className: 'bk-sign', title, role: 'img', ariaLabel: title });
  node.innerHTML = signIcon(name);
  return node;
};
export const orderSign = (seen: Game, order: Order): HTMLElement => sign(order.order === 'mission' ? (order.kind === 'patrol' ? 'ship:battle' : String(order.kind)) : order.order, orderText(seen, order));

/** Кнопка приказа книги: включена — золотая, нельзя — бледная, касание говорит причину. */
export function toggleButton(ledger: Ledger, toggle: Toggle, text: string, title: string): HTMLButtonElement {
  const able = toggle.on || toggle.verdict.ok;
  const why = toggle.verdict.ok ? '' : plain(toggle.verdict.reason);
  const node = button(text, () => (able ? ledger.set(toggle.next) : ledger.say(`${title}: ${why}`)), `bk-act${toggle.on ? ' on' : ''}${able ? '' : ' pale'}`);
  node.title = node.ariaLabel = toggle.on ? `${title} — отменить` : able ? title : `${title}: ${why}`;
  node.ariaPressed = String(toggle.on);
  return node;
}

/** «на карте ›». */
export const onMap = (ledger: Ledger, at: { x: number; y: number } | undefined, what: string): HTMLElement | null => {
  if (!at) return null;
  const b = button('на карте ›', () => ledger.look(at.x, at.y), 'bk-map');
  b.title = b.ariaLabel = `${what}: показать на карте`;
  return b;
};

/** Пусто: картинка, слово и кнопка в «Найм». */
export const empty = (ledger: Ledger, picture: string, text: string, section: 'Армия' | 'Флот' | 'Отряды', go = 'Нанять ›'): HTMLElement =>
  el('div', { className: 'bk-empty' }, icon(picture), el('span', { textContent: text }), button(go, () => ledger.hire(section), 'bk-act'));

/** «Каракки, 3, сила 70%»: фигура вида с числом; полоска средней силы — только у раненых. */
function squad(art: HTMLElement, name: string, powers: readonly number[]): HTMLElement {
  const strength = Math.round(powers.reduce((a, b) => a + b, 0) / powers.length);
  const label = `${titled(name)}: ${powers.length}${strength < 100 ? `, средняя сила ${strength}%` : ''}`;
  return el('span', { className: 'bk-squad', title: label, role: 'img', ariaLabel: label }, art, el('b', { textContent: String(powers.length) }), strength < 100 && hpBar(strength));
}

/** Область или место строкой: имя ведёт на карту, фигуры по видам, «▲ все» с ценой, если есть что улучшить. */
function land<T extends { readonly kind: string }>(ledger: Ledger, g: Group<T>, art: (kind: T['kind']) => HTMLElement, name: (kind: string) => string, power: (item: T) => number): HTMLElement {
  const { seen, party } = ledger;
  const look = button(g.name, () => g.at && ledger.look(g.at.x, g.at.y), 'bk-land');
  look.title = look.ariaLabel = `${g.name}: показать на карте`;
  const kinds = [...new Set(g.items.map(({ kind }) => kind))];
  const all = g.all && el('span', { className: 'bk-all' }, costOf(seen, party.me, party.draft, g.all), toggleButton(ledger, g.all, '▲ все', `▲ все: ${g.name}`));
  return el('section', { className: 'bk-line' }, look,
    el('div', { className: 'bk-squads' }, ...kinds.map((kind) => squad(art(kind), name(kind), g.items.filter((item) => item.kind === kind).map(power)))),
    all ?? null);
}

export function armyPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const groups = armyGroups(seen, party.me, party.draft);
  if (!groups.length) return [empty(ledger, 'arm:lineInfantry', 'Полков нет', 'Армия')];
  return groups.map((g) => land(ledger, g, (kind) => figure('regiments', kind, `arm:${REGIMENTS[kind].arm}`), (kind) => word('regiment', kind), (r) => regimentHealth(r).strength));
}

export function fleetPage(ledger: Ledger): HTMLElement[] {
  const groups = fleetGroups(ledger.seen, ledger.party.me);
  if (!groups.length) return [empty(ledger, 'ship:merchant', 'Кораблей нет', 'Флот', 'Заложить ›')];
  return groups.map((g) => land(ledger, g, (kind) => figure('ships', kind, `ship:${SHIPS[kind].class}`), (kind) => word('ship', kind), (s) => shipHealth(s).strength));
}
