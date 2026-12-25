// Книга флота или гарнизона строем: фигуры в ряд, касание решает, кто пойдёт по приказу с карты; под каждой — улучшить, распустить или отменить приказ. Характеристик здесь нет.
import type { Game, Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { refitToggle, upgradeToggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { disbandButton, disbandForce, without } from './forceDisband.ts';
import { regimentHealth, shipHealth } from './forceHealth.ts';
import { forceOrderOf, type Key } from './forceOrders.ts';
import { costOf, hpBar } from './forceTiles.ts';
import { orderText, plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

export interface ForceBook {
  readonly party: Party;
  readonly seen: Game;
  /** Кому пойдёт приказ с карты. */
  readonly going: readonly string[];
  draft(next: Draft): void;
  /** Отметить или снять. */
  toggle(name: string): void;
  say(text: string): void;
}

/** Приказ под фигурой одним словом; целиком — в подсказке. */
const SHORT: Readonly<Record<string, string>> = { demob: 'уйдёт', scrap: 'уйдёт', upgrade: 'улучшат', refit: 'переделают', attack: 'в атаку', march: 'в пути', sail: 'в пути' };
const short = (order: Order): string => SHORT[order.order] ?? word('task', String(order.kind));

/** «Пойдут все» или «Пойдут 4 из 6». */
export const goingText = (going: number, all: number): string => (going === all ? 'Пойдут все' : `${going === 1 ? 'Пойдёт' : 'Пойдут'} ${going} из ${all}`);

/** Фигура: касание отмечает, пойдёт ли по приказу с карты. */
function figureOf(book: ForceBook, key: Key, item: Ship | Regiment, order: Order | undefined, alone: boolean): HTMLElement {
  const { seen, going } = book;
  const ship = key === 'ships';
  const { strength, medals } = ship ? shipHealth(item as Ship) : regimentHealth(item as Regiment);
  const broken = !ship && isBroken(item as Regiment);
  const on = going.includes(item.id);
  const name = titled(word(ship ? 'ship' : 'regiment', item.kind));
  const tap = (): void => {
    if (order) return;
    if (broken) return book.say(`${name}: полк разбит и не пойдёт, пока не восстановит силы`);
    // Последнего не снять: приказ всегда кому-то идёт.
    if (!alone && !(on && going.length === 1)) book.toggle(item.id);
  };
  const b = button('', tap, `fb-one${order || broken || !(on || alone) ? ' pale' : ''}${on && !alone ? ' on' : ''}`);
  const state = order ? orderText(seen, order) : broken ? 'разбит' : alone ? '' : on ? 'пойдёт' : 'останется';
  b.title = b.ariaLabel = [name, strength < 100 && `сила ${strength}%`, medals && `медалей ${medals}`, state].filter(Boolean).join(', ');
  if (!alone && !order && !broken) b.ariaPressed = String(on);
  const note = order ? short(order) : broken ? 'разбит' : '';
  b.append(
    ship ? figure('ships', item.kind, `ship:${SHIPS[(item as Ship).kind].class}`) : figure('regiments', item.kind, `arm:${REGIMENTS[(item as Regiment).kind].arm}`),
    el('b', { textContent: name }),
    ...(medals ? [el('em', { textContent: '★'.repeat(medals) })] : []),
    ...(strength < 100 && !broken ? [hpBar(strength)] : []),
    ...(note ? [el('small', { textContent: note })] : []));
  return b;
}

/** «▲ алебардисты» с ценой; не хватает материалов — бледная, касание говорит причину. Новее вида нет — нет и кнопки. */
function betterButton(book: ForceBook, key: Key, item: Ship | Regiment): HTMLElement | null {
  const { party: { draft, me }, seen } = book;
  const toggle = key === 'ships' ? refitToggle(seen, me, draft, item as Ship) : upgradeToggle(seen, me, draft, [item as Regiment]);
  if (!toggle) return null;
  const to = word(key === 'ships' ? 'ship' : 'regiment', toggle.to);
  const why = toggle.verdict.ok ? '' : `Не улучшить в ${to}: ${plain(toggle.verdict.reason)}`;
  const b = button('', () => (why ? book.say(why) : book.draft(toggle.next)), `fb-up${why ? ' pale' : ''}`);
  b.title = b.ariaLabel = why || `Улучшить в ${to}`;
  b.append(el('span', { textContent: `▲ ${to}` }), costOf(seen, me, draft, toggle));
  return b;
}

/** Фигура и её кнопки: улучшить и распустить, а с приказом — отменить его. */
function soldier(book: ForceBook, key: Key, item: Ship | Regiment, alone: boolean): HTMLElement {
  const { party: { draft, me } } = book;
  const order = forceOrderOf(draft, key, item.id);
  return el('div', { className: 'fb-cell' },
    figureOf(book, key, item, order, alone),
    order ? null : betterButton(book, key, item),
    order ? button('Отменить', () => book.draft(without(draft, key, item.id)), 'fb-end undo') : disbandButton(() => book.draft(disbandForce(draft, me, key, [item.id])), 'fb-end'));
}

/** Строй, под ним — сколько пойдёт. Один на клетке — без отметки и счёта: выбирать не из кого. */
export function forceBook(book: ForceBook, key: Key, list: readonly (Ship | Regiment)[]): HTMLElement[] {
  const alone = list.length === 1;
  const line = el('div', { className: key === 'ships' ? 'fb-line sea' : 'fb-line' }, ...list.map((item) => soldier(book, key, item, alone)));
  line.style.setProperty('--n', String(Math.min(list.length, 6)));
  line.style.setProperty('--ph', String(Math.min(list.length, 3)));
  return alone || !book.going.length ? [line] : [line, el('b', { className: 'fb-count', textContent: goingText(book.going.length, list.length) })];
}
