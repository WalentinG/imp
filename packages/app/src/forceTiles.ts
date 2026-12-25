// Плитки полков и кораблей в карточке клетки и карточка выбранной плитки: свойства, сила, медали, улучшение, сон.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { refitToggle, upgradeToggle, type Toggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, figure, titled } from './economyParts.ts';
import { regimentLock, regimentState, regimentStats, shipLock, shipStats, type Stat } from './forceFacts.ts';
import { disbandButton, disbandForce } from './forceDisband.ts';
import { healthTone } from './forceHealth.ts';
import { plain } from './orderWords.ts';
import { word } from './words.ts';

/** Сила полоской. */
export function hpBar(strength: number): HTMLElement {
  const bar = el('i', { className: `hp ${healthTone(strength)}` }, el('span'));
  bar.style.setProperty('--hp', `${strength}%`);
  return bar;
}

export interface TileFace {
  readonly art: HTMLElement;
  readonly name: string;
  readonly strength: number;
  readonly medals: number;
  /** Под полосой: «огонь 2 · трюм 3» или «сила 82». */
  readonly sub: string;
  readonly asleep: boolean;
  readonly broken?: boolean;
  /** Кому пойдёт приказ с карты — золотая рамка. */
  readonly on: boolean;
  /** Чья карточка открыта под плитками. */
  readonly focus: boolean;
  readonly label: string;
}

/** Плитка: картинка, имя, сила полосой, медали, сон «z». */
export function forceTile(face: TileFace, tap: () => void): HTMLButtonElement {
  const b = button('', tap, ['ftile', face.on && 'on', face.focus && 'focus', face.asleep && 'asleep', face.broken && 'broken'].filter(Boolean).join(' '));
  b.title = b.ariaLabel = `${face.label}${face.asleep ? ', спит' : ''}`;
  b.ariaPressed = String(face.on);
  b.append(face.art, el('b', { textContent: face.name }), hpBar(face.strength), el('small', { textContent: face.sub }),
    face.asleep ? el('i', { className: 'zz', textContent: 'z' }) : '',
    face.medals ? el('em', { className: 'fmed', textContent: '★'.repeat(face.medals) }) : '');
  return b;
}

const stats = (list: readonly Stat[]): HTMLElement =>
  el('div', { className: 'fstats' }, ...list.map((s) => el('span', {}, el('b', { textContent: String(s.n) }), el('small', { textContent: s.name }))));

/** Цена иконками; чего на складе не хватит — красное. */
function cost(seen: Game, me: PowerId, draft: Draft, toggle: Toggle): HTMLElement {
  return el('span', { className: 'bk-cost' }, ...Object.entries(toggle.cost).map(([good, n]) => amount(good, n ?? 0, !toggle.on && leftOf(seen, draft, me, good) < (n ?? 0))));
}

export interface DetailActions {
  draft(next: Draft): void;
  sleep(): void;
  wake(): void;
  say(text: string): void;
}

/** Кнопка улучшения: «▲ в …» с ценой; нельзя — бледная, касание говорит причину. Нет кнопки — строка, почему. */
export function better(seen: Game, me: PowerId, draft: Draft, toggle: Toggle | undefined, lock: string, kind: 'regiment' | 'ship', act: Pick<DetailActions, 'draft' | 'say'>): HTMLElement {
  if (!toggle) return el('small', { className: 'flock', textContent: `▲ ${lock}` });
  const able = toggle.on || toggle.verdict.ok;
  const why = toggle.verdict.ok ? '' : plain(toggle.verdict.reason);
  const title = `${kind === 'ship' ? 'Переоснастить' : 'Улучшить'} в ${word(kind, toggle.to)}`;
  const b = button(`▲ в ${word(kind, toggle.to)}`, () => (able ? act.draft(toggle.next) : act.say(`${title}: ${why}`)), `bk-act${toggle.on ? ' on' : ''}${able ? '' : ' pale'}`);
  b.title = b.ariaLabel = toggle.on ? `${title} — отменить` : able ? title : `${title}: ${why}`;
  b.ariaPressed = String(toggle.on);
  return el('span', { className: 'fup' }, b, cost(seen, me, draft, toggle));
}

const sleepButton = (asleep: boolean, act: DetailActions): HTMLButtonElement =>
  asleep ? button('Разбудить', act.wake, 'bk-act') : button('ᶻ Спать', act.sleep, 'bk-act');

/** Карточка полка под плитками. */
export function regimentDetail(seen: Game, me: PowerId, draft: Draft, r: Regiment, asleep: boolean, act: DetailActions): HTMLElement {
  const s = regimentState(r);
  const state = isBroken(r) ? 'разбит' : asleep ? 'спит' : 'ждёт приказа';
  return el('div', { className: 'fcard' },
    el('div', { className: 'fhead' }, el('b', { textContent: titled(word('regiment', r.kind)) }), el('small', { textContent: `${word('arm', REGIMENTS[r.kind].arm)} · ${state}` }), el('span', { className: 'fhp' }, `сила ${s.strength}%`)),
    stats(regimentStats(r.kind)),
    el('small', { className: 'fnote' }, `потери ${s.losses} · разбит при ${s.breaks} · медали `, el('em', { className: 'fmed', textContent: '★'.repeat(s.medals) || '—' }), ` из 4`),
    el('div', { className: 'fdo' }, sleepButton(asleep, act), better(seen, me, draft, upgradeToggle(seen, me, draft, [r]), regimentLock(seen, me, r.kind), 'regiment', act), disbandButton(() => act.draft(disbandForce(draft, me, 'regiments', [r.id])))));
}

/** Карточка корабля под плитками; куда плыть — касанием карты. */
export function shipDetail(seen: Game, me: PowerId, draft: Draft, ship: Ship, duty: string, asleep: boolean, act: DetailActions): HTMLElement {
  const state = asleep ? 'спит' : 'ждёт приказа';
  return el('div', { className: 'fcard' },
    el('div', { className: 'fhead' }, el('b', { textContent: titled(word('ship', ship.kind)) }), el('small', { textContent: `${word('shipClass', SHIPS[ship.kind].class)} · ${state}` }), el('span', { className: 'fhp' }, `корпус ${Math.max(0, 100 - ship.damage)}%`)),
    stats(shipStats(ship.kind)),
    el('small', { className: 'fnote', textContent: duty }),
    el('div', { className: 'fdo' }, sleepButton(asleep, act), better(seen, me, draft, refitToggle(seen, me, draft, ship), shipLock(seen, me, ship), 'ship', act), disbandButton(() => act.draft(disbandForce(draft, me, 'ships', [ship.id])))));
}
