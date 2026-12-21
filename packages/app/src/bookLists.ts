// Разделы «Книги»: полки по областям и корабли по местам — плитками, гражданские отряды — строками. Логика строк — `bookRows.ts`.
import type { Game, Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { armyGroups, fleetGroups, hull, isBroken, medalsOf, strength, unitRows, type ForceRow, type Group, type Toggle, type UnitRow } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, figure, titled } from './economyParts.ts';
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
  /** Сказать причину бледной кнопки: на телефоне подсказки нет. */
  say(text: string): void;
  /** Какому отряду кнопка «Распустить» уже задала «Точно?». */
  readonly asking: string | null;
  ask(unit: string | null): void;
}

/** Значок приказа — тот же, что на карте. */
const sign = (name: string, title: string): HTMLElement => {
  const node = el('span', { className: 'bk-sign', title, role: 'img', ariaLabel: title });
  node.innerHTML = signIcon(name);
  return node;
};
const orderSign = (seen: Game, order: Order): HTMLElement => sign(order.order === 'mission' ? (order.kind === 'patrol' ? 'ship:battle' : String(order.kind)) : order.order, orderText(seen, order));

/** Кнопка приказа книги: включена — золотая, нельзя — бледная, касание говорит причину. */
function toggleButton(ledger: Ledger, toggle: Toggle, text: string, title: string, className = ''): HTMLButtonElement {
  const able = toggle.on || toggle.verdict.ok;
  const why = toggle.verdict.ok ? '' : plain(toggle.verdict.reason);
  const node = button(text, () => (able ? ledger.set(toggle.next) : ledger.say(`${title}: ${why}`)), `bk-act ${className}${toggle.on ? ' on' : ''}${able ? '' : ' pale'}`);
  node.title = node.ariaLabel = toggle.on ? `${title} — отменить` : able ? title : `${title}: ${why}`;
  node.ariaPressed = String(toggle.on);
  return node;
}

/** Цена иконками; чего на складе не хватит — красное. */
function cost(ledger: Ledger, toggle: Toggle): HTMLElement {
  const { seen, party } = ledger;
  return el('span', { className: 'bk-cost' }, ...Object.entries(toggle.cost).map(([good, n]) => amount(good, n ?? 0, !toggle.on && leftOf(seen, party.draft, party.me, good) < (n ?? 0))));
}

/** Плитка полка или корабля: фигура (касание — на карту), полоса, медали или очки, приказ, кнопка «▲». */
function tile<T extends Regiment | Ship>(ledger: Ledger, row: ForceRow<T>, at: Group<T>['at'], parts: { art: HTMLElement; bar: number; label: string; marks: HTMLElement | null; bad: boolean; up: string }): HTMLElement {
  const look = button('', () => at && ledger.look(at.x, at.y), 'bk-look');
  look.title = look.ariaLabel = parts.label;
  const fill = el('i');
  fill.style.width = `${parts.bar}%`;
  look.append(parts.art, el('i', { className: 'bk-bar' }, fill));
  const { better, order } = row;
  return el('div', { className: `bk-tile${parts.bad ? ' broken' : ''}${better?.on || order ? ' busy' : ''}` },
    look,
    parts.marks,
    order ? orderSign(ledger.seen, order) : null,
    !better ? null : toggleButton(ledger, better, '▲', `${parts.up} в ${word(row.item.kind in SHIPS ? 'ship' : 'regiment', better.to)}`, 'up'),
  );
}

function group<T extends Regiment | Ship>(ledger: Ledger, g: Group<T>, place: string, cells: (row: ForceRow<T>) => HTMLElement): HTMLElement {
  const head = button('', () => g.at && ledger.look(g.at.x, g.at.y), 'bk-place');
  head.title = head.ariaLabel = `${g.name}: показать на карте`;
  head.append(icon(place) ?? '', el('span', { textContent: g.name }), el('small', { textContent: String(g.rows.length) }));
  const all = !g.all ? null : el('span', { className: 'bk-all' }, cost(ledger, g.all), toggleButton(ledger, g.all, '▲ все', `Улучшить всех в области ${g.name}`, 'up'));
  // На ПК в колонку входит 12–16 плиток: большая область берёт две или три.
  const wide = g.rows.length > 32 ? ' wider' : g.rows.length > 12 ? ' wide' : '';
  return el('section', { className: `bk-group${wide}` }, el('div', { className: 'bk-head' }, head, all), el('div', { className: 'bk-tiles' }, ...g.rows.map(cells)));
}

const empty = (picture: string, text: string): HTMLElement => el('p', { className: 'bk-empty' }, icon(picture), text);

export function armyPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const groups = armyGroups(seen, party.me, party.draft);
  if (!groups.length) return [empty('arm:lineInfantry', 'Полков нет: их нанимают в «Хозяйстве»')];
  return groups.map((g) => group(ledger, g, 'town', (row) => {
    const r = row.item;
    const medals = medalsOf(r.points);
    const label = `${word('regiment', r.kind)}${isBroken(r) ? ', разбит' : ''}, потери ${r.losses}, сила ${strength(r)}${medals ? `, медалей ${medals}` : ''}`;
    const marks = medals ? el('span', { className: 'bk-medals', title: `медалей: ${medals}` }, '★'.repeat(medals)) : null;
    return tile(ledger, row, g.at, { art: figure('regiments', r.kind, `arm:${REGIMENTS[r.kind].arm}`), bar: strength(r), label, marks, bad: isBroken(r), up: 'Улучшить' });
  }));
}

export function fleetPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const groups = fleetGroups(seen, party.me, party.draft);
  if (!groups.length) return [empty('ship:merchant', 'Кораблей нет: их закладывают в «Хозяйстве»')];
  return groups.map((g) => group(ledger, g, g.id === 'home' ? 'capital' : 'port', (row) => {
    const s = row.item;
    const duty = s.mission ? word('task', s.mission.kind) : 'в порту';
    const label = `${word('ship', s.kind)}, ${duty}${s.damage ? `, урон ${s.damage}` : ''}${s.points ? `, очки ${s.points}` : ''}`;
    const marks = el('span', { className: 'bk-marks' }, s.points ? el('b', { className: 'bk-medals', title: `очки за бои: ${s.points}`, textContent: `★${s.points}` }) : null, !row.order && s.mission && s.mission.kind !== 'anchor' ? sign(s.mission.kind === 'patrol' ? 'ship:battle' : s.mission.kind, duty) : null);
    return tile(ledger, row, g.at, { art: figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`), bar: hull(s), label, marks, bad: false, up: 'Переделать' });
  }));
}

/** Работа отряда: значок стройки и сколько ходов осталось. */
const WORK_SIGN: Readonly<Record<string, string>> = { level: 'improve', road: 'road', rail: 'rail', port: 'port', town: 'town', fort: 'fort', survey: 'prospect' };

function unitLine(ledger: Ledger, row: UnitRow): HTMLElement {
  const { unit, work, order } = row;
  const look = button('', () => ledger.look(row.at.x, row.at.y), 'bk-look');
  look.title = look.ariaLabel = `${word('unit', unit.kind)}, ${row.place}: показать на карте`;
  look.append(figure('units', unit.kind));
  const doing = work
    ? el('span', { className: 'bk-doing' }, sign(WORK_SIGN[work.kind] ?? 'work', `стройка, осталось ходов: ${work.turnsLeft}`), el('b', { textContent: `${work.turnsLeft}` }))
    : order && order.order !== 'sleep' && order.order !== 'disband'
      ? el('span', { className: 'bk-doing' }, orderSign(ledger.seen, order))
      : unit.asleep && !order
        ? el('span', { className: 'bk-doing soft', textContent: 'спит' })
        : null;
  const sure = ledger.asking === unit.id && !row.disband.on;
  const sleep = unit.asleep && !order
    ? button('Разбудить', () => ledger.look(row.at.x, row.at.y), 'bk-act')
    : toggleButton(ledger, row.sleep, 'Спать', 'Спать: не ждать приказа');
  if (unit.asleep && !order) sleep.title = sleep.ariaLabel = 'Спит, пока не получит приказ: дайте его на карте';
  const disband = sure
    ? button('Точно?', () => (ledger.ask(null), ledger.set(row.disband.next)), 'bk-act danger')
    : row.disband.on || !row.disband.verdict.ok
      ? toggleButton(ledger, row.disband, 'Распустить', 'Распустить отряд')
      : button('Распустить', () => ledger.ask(unit.id), 'bk-act');
  return el('div', { className: `bk-unit${order ? ' busy' : ''}${row.disband.on ? ' gone' : ''}` },
    look,
    el('span', { className: 'bk-who' }, el('b', { textContent: titled(word('unit', unit.kind)) }), el('small', { textContent: row.place })),
    doing ?? el('span'),
    el('span', { className: 'bk-acts' }, sleep, disband),
  );
}

export function unitsPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const rows = unitRows(seen, party.me, party.draft);
  if (!rows.length) return [empty('builder', 'Отрядов нет: их нанимают в «Хозяйстве»')];
  return [el('div', { className: 'bk-units' }, ...rows.map((row) => unitLine(ledger, row)))];
}
