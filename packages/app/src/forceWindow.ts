// Книга флота или гарнизона: строка на корабль или полк — картинка, сила, свойства, улучшение и роспуск; отметкой выбирают, кому пойдёт приказ с карты.
import type { Game } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { refitToggle, upgradeToggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { regimentLock, regimentStats, shipLock, shipStats, type Stat } from './forceFacts.ts';
import { disbandButton, disbandForce } from './forceDisband.ts';
import { regimentHealth, shipHealth } from './forceHealth.ts';
import { dropForce, forceOrderOf, putForce, type Key } from './forceOrders.ts';
import { better, hpBar } from './forceTiles.ts';
import { orderText } from './orderWords.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

export interface ForceBook {
  readonly party: Party;
  readonly seen: Game;
  /** Кому пойдёт приказ с карты. */
  readonly going: readonly string[];
  draft(next: Draft): void;
  /** Отметить или снять; последнего не снять. */
  toggle(name: string): void;
  say(text: string): void;
}

interface Face { readonly id: string; readonly kind: string; readonly art: HTMLElement; readonly sort: string; readonly strength: number; readonly medals: number; readonly stats: readonly Stat[]; readonly up: HTMLElement | null; readonly broken: boolean }

/** Приказ без одного имени: прочие в нём остаются. */
function without(draft: Draft, key: Key, id: string): Draft {
  const order = forceOrderOf(draft, key, id)!;
  const left = (order[key] as string[]).filter((name) => name !== id);
  return left.length ? putForce(dropForce(draft, order), { ...order, [key]: left }) : dropForce(draft, order);
}

function row(book: ForceBook, key: Key, f: Face, alone: boolean): HTMLElement {
  const { party, seen, going } = book;
  const { draft, me } = party;
  const order = forceOrderOf(draft, key, f.id);
  const on = going.includes(f.id);
  const name = titled(word(key === 'ships' ? 'ship' : 'regiment', f.kind));
  const state = order ? orderText(seen, order) : f.broken ? 'разбит' : party.asleep.includes(f.id) ? 'спит' : 'ждёт приказа';
  const mark = button(on ? '✓' : '', () => book.toggle(f.id), `fb-mark${on ? ' on' : ''}`);
  mark.title = mark.ariaLabel = `${name}: ${on ? 'пойдёт по приказу; коснитесь — останется' : 'останется; коснитесь — пойдёт'}`;
  mark.ariaPressed = String(on);
  return el('div', { className: `fb-row${on && !alone ? ' on' : ''}${f.broken ? ' broken' : ''}` },
    alone || order ? null : mark,
    f.art,
    el('div', { className: 'fb-who' },
      el('b', {}, name, f.medals > 0 && el('em', { textContent: ` ${'★'.repeat(f.medals)}` })),
      el('small', { textContent: `${f.sort} · ${state}` }),
      el('span', { className: 'fb-hp' }, hpBar(f.strength), el('b', { textContent: `${f.strength}%` }))),
    el('div', { className: 'fb-stats' }, ...f.stats.map((s) => el('span', {}, el('b', { textContent: String(s.n) }), el('small', { textContent: s.name })))),
    el('div', { className: 'fb-do' }, ...(order ? [button('Отменить приказ', () => book.draft(without(draft, key, f.id)), 'bk-act')] : [f.up, disbandButton(() => book.draft(disbandForce(draft, me, key, [f.id])))])));
}

/** Строки окна. Один — без отметки: выбирать не из кого. */
export function forceBook(book: ForceBook, key: Key, list: readonly (Ship | Regiment)[]): HTMLElement[] {
  const { party: { me, draft }, seen } = book;
  const act = { draft: book.draft, say: book.say };
  const face = (item: Ship | Regiment): Face => {
    if (key === 'ships') {
      const s = item as Ship;
      const toggle = refitToggle(seen, me, draft, s);
      return { id: s.id, kind: s.kind, art: figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`), sort: word('shipClass', SHIPS[s.kind].class), ...shipHealth(s), stats: shipStats(s.kind), up: toggle ? better(seen, me, draft, toggle, shipLock(seen, me, s), 'ship', act) : null, broken: false };
    }
    const r = item as Regiment;
    const toggle = upgradeToggle(seen, me, draft, [r]);
    return { id: r.id, kind: r.kind, art: figure('regiments', r.kind, `arm:${REGIMENTS[r.kind].arm}`), sort: word('arm', REGIMENTS[r.kind].arm), ...regimentHealth(r), stats: regimentStats(r.kind), up: toggle ? better(seen, me, draft, toggle, regimentLock(seen, me, r.kind), 'regiment', act) : null, broken: isBroken(r) };
  };
  const alone = list.length === 1;
  return [
    ...(alone ? [] : [el('p', { className: 'fb-hint', textContent: 'Отмеченные ✓ пойдут по приказу с карты, остальные останутся' })]),
    el('div', { className: 'fb-rows' }, ...list.map((item) => row(book, key, face(item), alone))),
  ];
}
