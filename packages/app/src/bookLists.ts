// Разделы «Книги» Армия и Флот: строки-таблица по областям и местам — картинка, имя, состояние, сила, свойства, улучшение, сон. Логика строк — `bookRows.ts`.
import type { Game, Order } from '@imp/rules';
import { REGIMENTS, SHIPS, SHIP_HUNGER, SHIP_REPAIR, HUNGER_LOSS, REST } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { armyGroups, fleetGroups, isBroken, medalsOf, type ForceRow, type Group, type Toggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, figure, titled } from './economyParts.ts';
import { regimentLock, regimentState, regimentStats, shipLock, shipStats, type Stat } from './forceFacts.ts';
import { haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { disbandButton, disbandForce, without } from './forceDisband.ts';
import { hpBar } from './forceTiles.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapSigns.ts';
import { orderText, plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';
import { word } from './words.ts';

export interface Ledger {
  readonly seen: Game;
  readonly party: Party;
  set(next: Draft): void;
  look(x: number, y: number): void;
  /** Записать спящих полков и корабли (`party.asleep`). */
  sleep(names: readonly string[]): void;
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
export function toggleButton(ledger: Ledger, toggle: Toggle, text: string, title: string, className = ''): HTMLButtonElement {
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

/** Заголовок области или места: значок, имя, число, «на карте ›», справа «▲ все» с ценой. */
function head<T>(ledger: Ledger, g: Group<T>, place: string, note: string, allText: string): HTMLElement {
  const all = !g.all ? null : el('span', { className: 'bk-all' }, cost(ledger, g.all), toggleButton(ledger, g.all, allText, `${allText}: ${g.name}`, 'up'));
  return el('div', { className: 'bk-head' }, icon(place), el('b', { textContent: g.name }), el('small', { textContent: note }), onMap(ledger, g.at, g.name), el('span', { className: 'bk-fill' }), all);
}

/** Шкалы свойств: длина — от лучшего в таблице. */
const scales = (list: readonly Stat[]): HTMLElement =>
  el('div', { className: 'bk-scales' }, ...list.map((s) => {
    const bar = el('i', { className: 'bk-scale' }, el('span'));
    (bar.firstChild as HTMLElement).style.width = `${Math.round((s.n * 100) / s.of)}%`;
    return el('span', {}, el('small', { textContent: s.name }), bar, el('b', { textContent: String(s.n) }));
  }));
const numbers = (list: readonly Stat[]): HTMLElement =>
  el('div', { className: 'bk-nums' }, ...list.map((s) => el('span', {}, el('b', { textContent: String(s.n) }), el('small', { textContent: s.name }))));

/** Состояние строкой: приказ, сон, ждёт. */
function state(ledger: Ledger, order: Order | undefined, asleep: boolean, broken = false): HTMLElement {
  if (order) return el('span', { className: 'bk-state busy' }, orderSign(ledger.seen, order), el('span', { textContent: orderText(ledger.seen, order) }));
  return el('span', { className: `bk-state${asleep ? ' zz' : ''}`, textContent: broken ? 'разбит' : asleep ? 'ᶻ спит' : 'ждёт приказа' });
}

/** «Спать» или «Разбудить» для полка и корабля: список `party.asleep`. */
function sleepButton(ledger: Ledger, id: string): HTMLButtonElement {
  const { asleep } = ledger.party;
  return asleep.includes(id) ? button('Разбудить', () => ledger.sleep(asleep.filter((n) => n !== id)), 'bk-act') : button('ᶻ Спать', () => ledger.sleep([...asleep, id]), 'bk-act');
}

/** «Спать» и «Распустить»; распускаемому — отмена. */
function standButtons(ledger: Ledger, key: 'regiments' | 'ships', id: string, order: Order | undefined): (HTMLElement | null)[] {
  const { draft, me } = ledger.party;
  if (order) return [order.order === 'demob' || order.order === 'scrap' ? button('Отменить приказ', () => ledger.set(without(draft, key, id)), 'bk-act') : null];
  return [sleepButton(ledger, id), disbandButton(() => ledger.set(disbandForce(draft, me, key, [id])))];
}

/** Улучшение: кнопка с ценой или строка, почему нельзя. */
function better(ledger: Ledger, toggle: Toggle | undefined, lock: string, kind: 'regiment' | 'ship'): HTMLElement {
  if (!toggle) return el('small', { className: 'bk-lock', textContent: `▲ ${lock}` });
  const title = `${kind === 'ship' ? 'Переоснастить' : 'Улучшить'} в ${word(kind, toggle.to)}`;
  return el('span', { className: 'bk-up' }, toggleButton(ledger, toggle, `▲ в ${word(kind, toggle.to)}`, title), cost(ledger, toggle));
}

function regimentRow(ledger: Ledger, row: ForceRow<Regiment>, at: Group<Regiment>['at']): HTMLElement {
  const r = row.item;
  const s = regimentState(r);
  const look = button('', () => at && ledger.look(at.x, at.y), 'bk-look');
  look.title = look.ariaLabel = `${word('regiment', r.kind)}: показать на карте`;
  look.append(figure('regiments', r.kind, `arm:${REGIMENTS[r.kind].arm}`));
  return el('div', { className: `bk-row${isBroken(r) ? ' broken' : ''}` },
    look,
    el('div', { className: 'bk-who' }, el('b', { textContent: titled(word('regiment', r.kind)) }), el('small', { textContent: word('arm', REGIMENTS[r.kind].arm) }), state(ledger, row.order, ledger.party.asleep.includes(r.id), isBroken(r))),
    el('div', { className: 'bk-hp' }, el('span', {}, el('small', { textContent: 'сила' }), hpBar(s.strength), el('b', { textContent: String(s.strength) })),
      el('small', { textContent: `потери ${s.losses} · разбит при ${s.breaks}` }), el('span', { className: 'bk-stars', title: `медалей: ${s.medals} из 4` }, '★'.repeat(s.medals), el('i', { textContent: '★'.repeat(4 - s.medals) }))),
    scales(regimentStats(r.kind)),
    el('div', { className: 'bk-acts' }, better(ledger, row.better, regimentLock(ledger.seen, ledger.party.me, r.kind), 'regiment'), ...standButtons(ledger, 'regiments', r.id, row.order)));
}

export function armyPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const groups = armyGroups(seen, party.me, party.draft);
  if (!groups.length) return [empty(ledger, 'arm:lineInfantry', 'Полков нет', 'Армия')];
  return [...groups.map((g) => el('section', { className: 'bk-group' }, head(ledger, g, 'town', `${g.rows.length} · ${g.rows.filter((r) => party.asleep.includes(r.item.id)).length} спят`, '▲ все'), ...g.rows.map((row) => regimentRow(ledger, row, g.at)))),
    el('p', { className: 'bk-foot', textContent: `Полки едят со склада: без еды +${HUNGER_LOSS} потерь за ход, сытый восстанавливает ${REST}. Шкалы — от лучшего полка таблицы.` })];
}

/** Задание корабля словами: где он и что делает. */
const duty = (seen: Game, s: Ship): string => (s.mission ? `${word('task', s.mission.kind)}${s.mission.to ? ` у области ${provinceName(seen, s.owner, s.mission.to)}` : ''}` : s.at === undefined ? 'в порту столицы' : 'в море');

function shipRow(ledger: Ledger, row: ForceRow<Ship>, at: Group<Ship>['at']): HTMLElement {
  const s = row.item;
  const medals = medalsOf(s.points);
  const look = button('', () => at && ledger.look(at.x, at.y), 'bk-look');
  look.title = look.ariaLabel = `${word('ship', s.kind)}: показать на карте`;
  look.append(figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`));
  const hull = Math.max(0, 100 - s.damage);
  return el('div', { className: 'bk-row ship' },
    look,
    el('div', { className: 'bk-who' }, el('b', { textContent: titled(word('ship', s.kind)) }, medals ? el('em', { className: 'bk-stars', textContent: ` ${'★'.repeat(medals)}` }) : ''), el('small', { textContent: word('shipClass', SHIPS[s.kind].class) }),
      el('span', { className: 'bk-hull' }, el('small', { textContent: 'корпус' }), hpBar(hull), el('b', { textContent: `${hull}%` }))),
    numbers(shipStats(s.kind)),
    el('div', { className: 'bk-duty' }, el('small', { textContent: duty(ledger.seen, s) }), state(ledger, row.order, ledger.party.asleep.includes(s.id))),
    el('div', { className: 'bk-acts' }, better(ledger, row.better, shipLock(ledger.seen, ledger.party.me, s), 'ship'), ...standButtons(ledger, 'ships', s.id, row.order)));
}

export function fleetPage(ledger: Ledger): HTMLElement[] {
  const { seen, party } = ledger;
  const groups = fleetGroups(seen, party.me, party.draft);
  if (!groups.length) return [empty(ledger, 'ship:merchant', 'Кораблей нет', 'Флот', 'Заложить ›')];
  const haul = haulOf(seenOf(party), party.me, haulPlan(seen, party.draft, party.me));
  const band = el('div', { className: 'bk-band' }, icon('ship:merchant'), el('b', { textContent: `трюмы ${haul.used} / ${haul.holds}` }),
    el('small', { textContent: `заняты перевозкой из областей · без еды корабль теряет ${SHIP_HUNGER}% корпуса за ход, сытый чинит ${SHIP_REPAIR}%` }));
  return [band, ...groups.map((g) => el('section', { className: 'bk-group' },
    head(ledger, g, g.id === 'home' ? 'capital' : 'port', `${g.rows.length}${g.id === 'home' ? ' · дома спят сами' : ''}`, '▲ все'),
    ...g.rows.map((row) => shipRow(ledger, row, g.at))))];
}
