// Книга флота или гарнизона строем: фигуры в ряд, касание решает, кто пойдёт по приказу с карты; внизу — улучшить и распустить отмеченных. Характеристик здесь нет.
import type { Game, Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { betterToggles } from './forceBetter.ts';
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
  /** Разбитый, которого коснулись: приказа ему не дать, но кнопки внизу — о нём одном. */
  readonly fallen: string | null;
  fall(name: string | null): void;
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

function soldier(book: ForceBook, key: Key, item: Ship | Regiment, alone: boolean): HTMLElement {
  const { party: { draft }, seen, going, fallen } = book;
  const ship = key === 'ships';
  const { strength, medals } = ship ? shipHealth(item as Ship) : regimentHealth(item as Regiment);
  const broken = !ship && isBroken(item as Regiment);
  const order = forceOrderOf(draft, key, item.id);
  const on = fallen ? fallen === item.id : going.includes(item.id);
  const name = titled(word(ship ? 'ship' : 'regiment', item.kind));
  const tap = (): void => {
    if (order) return book.draft(without(draft, key, item.id));
    if (fallen || (broken && !alone)) return book.fall(broken && !on ? item.id : null);
    // Последнего не снять: приказ всегда кому-то идёт.
    if (!alone && !(on && going.length === 1)) book.toggle(item.id);
  };
  const b = button('', tap, `fb-one${order || broken || !(on || alone) ? ' pale' : ''}${on && !alone ? ' on' : ''}`);
  const state = order ? `${orderText(seen, order)}; коснитесь — отменить` : broken ? 'разбит' : alone || fallen ? '' : on ? 'пойдёт' : 'останется';
  b.title = b.ariaLabel = [name, strength < 100 && `сила ${strength}%`, medals && `медалей ${medals}`, state].filter(Boolean).join(', ');
  if (!alone && !order) b.ariaPressed = String(on);
  const note = order ? short(order) : broken ? 'разбит' : '';
  b.append(
    ship ? figure('ships', item.kind, `ship:${SHIPS[(item as Ship).kind].class}`) : figure('regiments', item.kind, `arm:${REGIMENTS[(item as Regiment).kind].arm}`),
    el('b', { textContent: name }),
    ...(medals ? [el('em', { textContent: '★'.repeat(medals) })] : []),
    ...(strength < 100 && !broken ? [hpBar(strength)] : []),
    ...(note ? [el('small', { textContent: note })] : []));
  return b;
}

/** «В алебардисты» с ценой, по кнопке на вид; не хватает — бледная, касание говорит причину. */
function betterButtons(book: ForceBook, key: Key, picked: readonly (Ship | Regiment)[]): HTMLElement[] {
  const { party: { draft, me }, seen } = book;
  return betterToggles(seen, me, draft, key, picked).map((toggle) => {
    const to = word(key === 'ships' ? 'ship' : 'regiment', toggle.to);
    const why = toggle.verdict.ok ? '' : `Не улучшить в ${to}: ${plain(toggle.verdict.reason)}`;
    const b = button(`В ${to}`, () => (why ? book.say(why) : book.draft(toggle.next)), `fb-act up${why ? ' pale' : ''}`);
    b.title = b.ariaLabel = why || `Улучшить отмеченных в ${to}`;
    b.append(costOf(seen, me, draft, toggle));
    return b;
  });
}

/** Строй и кнопки. Один на клетке — без отметки и счёта: выбирать не из кого. */
export function forceBook(book: ForceBook, key: Key, list: readonly (Ship | Regiment)[]): HTMLElement[] {
  const { party: { me, draft }, going, fallen } = book;
  const alone = list.length === 1;
  const picked = list.filter(({ id }) => !forceOrderOf(draft, key, id) && (alone || (fallen ? fallen === id : going.includes(id))));
  const line = el('div', { className: key === 'ships' ? 'fb-line sea' : 'fb-line' }, ...list.map((item) => soldier(book, key, item, alone)));
  line.style.setProperty('--n', String(Math.min(list.length, 6)));
  line.style.setProperty('--ph', String(Math.min(list.length, 3)));
  if (!picked.length) return [line];
  return [line, el('div', { className: 'fb-do' },
    alone || fallen ? null : el('b', { textContent: goingText(picked.length, list.length) }),
    ...betterButtons(book, key, picked),
    disbandButton(() => book.draft(disbandForce(draft, me, key, picked.map(({ id }) => id))), 'fb-act'))];
}
