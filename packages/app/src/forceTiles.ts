// Плитки полков и кораблей в карточке клетки и карточка выбранной плитки: состояние, сила, медали, сон, улучшение, роспуск. Характеристик нет: они в «Найме».
import type { Game, PowerId } from '@imp/rules';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { refitToggle, upgradeToggle, type Toggle } from './bookRows.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { amount, titled } from './economyParts.ts';
import { disbandButton, disbandForce } from './forceDisband.ts';
import { healthTone, regimentHealth, shipHealth, type Health } from './forceHealth.ts';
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
  b.append(face.art, el('b', { textContent: face.name }), hpBar(face.strength),
    face.broken ? el('small', { textContent: 'разбит' }) : '',
    face.asleep ? el('i', { className: 'zz', textContent: 'z' }) : '',
    face.medals ? el('em', { className: 'fmed', textContent: '★'.repeat(face.medals) }) : '');
  return b;
}

/** Цена иконками; чего на складе не хватит — красное. */
export function costOf(seen: Game, me: PowerId, draft: Draft, toggle: Toggle): HTMLElement {
  return el('span', { className: 'bk-cost' }, ...Object.entries(toggle.cost).map(([good, n]) => amount(good, n ?? 0, !toggle.on && leftOf(seen, draft, me, good) < (n ?? 0))));
}

export interface DetailActions {
  draft(next: Draft): void;
  sleep(): void;
  wake(): void;
  say(text: string): void;
}

/** Кнопка улучшения: «▲ в …» с ценой; нельзя — бледная, касание говорит причину. Новее вида нет — нет и кнопки. */
function better(seen: Game, me: PowerId, draft: Draft, toggle: Toggle | undefined, kind: 'regiment' | 'ship', act: DetailActions): HTMLElement | null {
  if (!toggle) return null;
  const able = toggle.on || toggle.verdict.ok;
  const why = toggle.verdict.ok ? '' : plain(toggle.verdict.reason);
  const title = `${kind === 'ship' ? 'Переоснастить' : 'Улучшить'} в ${word(kind, toggle.to)}`;
  const b = button(`▲ в ${word(kind, toggle.to)}`, () => (able ? act.draft(toggle.next) : act.say(`${title}: ${why}`)), `bk-act${toggle.on ? ' on' : ''}${able ? '' : ' pale'}`);
  b.title = b.ariaLabel = toggle.on ? `${title} — отменить` : able ? title : `${title}: ${why}`;
  b.ariaPressed = String(toggle.on);
  return el('span', { className: 'fup' }, b, costOf(seen, me, draft, toggle));
}

const sleepButton = (asleep: boolean, act: DetailActions): HTMLButtonElement =>
  asleep ? button('Разбудить', act.wake, 'bk-act') : button('ᶻ Спать', act.sleep, 'bk-act');

/** Имя, состояние, медали и сила, если неполная. */
const head = (name: string, state: string, { strength, medals }: Health, measure = 'сила'): HTMLElement =>
  el('div', { className: 'fhead' }, el('b', { textContent: titled(name) }), medals > 0 && el('em', { className: 'fmed', textContent: '★'.repeat(medals) }), el('small', { textContent: state }), strength < 100 && el('span', { className: 'fhp' }, `${measure} ${strength}%`));

/** Карточка полка под плитками. */
export function regimentDetail(seen: Game, me: PowerId, draft: Draft, r: Regiment, asleep: boolean, act: DetailActions): HTMLElement {
  return el('div', { className: 'fcard' },
    head(word('regiment', r.kind), isBroken(r) ? 'разбит' : asleep ? 'спит' : 'ждёт приказа', regimentHealth(r)),
    el('div', { className: 'fdo' }, sleepButton(asleep, act), better(seen, me, draft, upgradeToggle(seen, me, draft, [r]), 'regiment', act), disbandButton(() => act.draft(disbandForce(draft, me, 'regiments', [r.id])))));
}

/** Карточка корабля под плитками; `duty` — его задание, если есть. Куда плыть — касанием карты. */
export function shipDetail(seen: Game, me: PowerId, draft: Draft, ship: Ship, duty: string, asleep: boolean, act: DetailActions): HTMLElement {
  return el('div', { className: 'fcard' },
    head(word('ship', ship.kind), [duty, asleep ? 'спит' : 'ждёт приказа'].filter(Boolean).join(' · '), shipHealth(ship), 'корпус'),
    el('div', { className: 'fdo' }, sleepButton(asleep, act), better(seen, me, draft, refitToggle(seen, me, draft, ship), 'ship', act), disbandButton(() => act.draft(disbandForce(draft, me, 'ships', [ship.id])))));
}
