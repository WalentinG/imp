// Строки карточки клетки о своих полках и кораблях: кого послать и отмена. Куда — касанием карты (`tapActions.ts`).
import type { Game, Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { attackForecast } from './attackForecast.ts';
import { battleSheet } from './battleSheet.ts';
import { brass, button, el } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { dropForce, forceOrderOf, forcesAt, type Key } from './forceOrders.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import { healthTone, regimentHealth, shipHealth, type Health } from './forceHealth.ts';
import { orderText } from './orderWords.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';
import { word } from './words.ts';

export interface ForceActions {
  draft(next: Draft): void;
  /** Разбудить спящего: он снова ждёт приказа. */
  wake(name: string): void;
  redraw(): void;
}

/** Щ42: что карточка корабля говорит о высадке. */
export const LANDING_NOTE = 'Высадка идёт три хода: выйти в море, встать на задание «высадка», атаковать.';

const medals = (n: number): string => (n ? `, медалей ${n}` : '');
const regimentLabel = (r: Regiment): string => `${word('regiment', r.kind)}${isBroken(r) ? ', разбит' : `, сила ${regimentHealth(r).strength}%`}${medals(regimentHealth(r).medals)}`;
const shipLabel = (s: Ship): string => `${word('ship', s.kind)}, корпус ${shipHealth(s).strength}%${medals(shipHealth(s).medals)}`;
const duty = (seen: Game, s: Ship): string => (s.mission ? `${word('task', s.mission.kind)}${s.mission.to ? ` у области ${provinceName(seen, s.owner, s.mission.to)}` : ''}` : 'в порту столицы');

export interface ForceCard {
  rows(party: Party, x: number, y: number, only?: Key): HTMLElement[];
  /** Кто из названных отмечен: им и приказ, и «Пусть стоят». */
  marked(party: Party, names: readonly string[]): string[];
  /** Отметить названных снова. */
  mark(names: readonly string[]): void;
}

export function forceCard(actions: ForceActions): ForceCard {
  /** С кого игрок снял отметку: по умолчанию отмечены все свободные, кроме спящих. С новым ходом отметки сбрасываются. */
  const off = new Set<string>();
  let turn: Party['game'] | null = null;

  /** Совсем без отмеченных не бывает: после раздела оставшиеся снова отмечены все — свободные, а если свободных нет, то и спящие. */
  function marked(party: Party, names: readonly string[]): string[] {
    if (party.game !== turn) off.clear();
    turn = party.game;
    const going = names.filter((name) => !off.has(name) && !party.asleep.includes(name));
    if (going.length || !names.length) return going;
    const free = names.filter((name) => !party.asleep.includes(name));
    if (!free.length) {
      const picked = names.filter((name) => !off.has(name));
      if (picked.length) return picked;
    }
    const back = free.length ? free : [...names];
    back.forEach((name) => off.delete(name));
    return back;
  }

  function rows(party: Party, x: number, y: number, only?: Key): HTMLElement[] {
    const seen = seenOf(party);
    const { me, draft } = party;
    const cell = cellAt(seen.board, x, y);
    if (!cell) return [];
    const here = forcesAt(seen, me, cell, draft);
    /** Строки одного рода войск: приказы из черновика с отменой, потом свободные. Куда им — решает касание карты (`tapActions.ts`). */
    function group<T extends { id: string; kind: string }>(key: Key, all: readonly T[], picture: (item: T) => Node, label: (item: T) => string, health: (item: T) => Health): HTMLElement[] {
      if (!all.length) return [];
      const given = [...new Set(all.map((item) => forceOrderOf(draft, key, item.id)).filter((o): o is Order => !!o))];
      const ordered = given.map((order) => {
        const who = tally(all.filter((item) => (order[key] as string[]).includes(item.id)).map(label));
        const act = el('div', { className: 'acts' }, el('b', { textContent: `${who}: ${orderText(seen, order)}` }), brass('undo', 'Отменить приказ', () => actions.draft(dropForce(draft, order))));
        return order.order === 'attack' ? [act, ...forecastRow(party, Number(order.to))] : [act];
      }).flat();
      const free = all.filter((item) => !forceOrderOf(draft, key, item.id));
      if (!free.length) return ordered;
      const going = marked(party, free.map(({ id }) => id));
      const chips = free.map((item) => {
        const on = going.includes(item.id);
        const stands = party.asleep.includes(item.id);
        const toggle = (): void => {
          // Последнего отмеченного не снять: приказ всегда кому-то идёт.
          if (on && going.length === 1) return;
          if (on) off.add(item.id);
          else off.delete(item.id);
          if (stands && !on) actions.wake(item.id);
          else actions.redraw();
        };
        // Строка: фигура, имя, сила полоской и числом, медали. Золотой ободок — кому пойдёт приказ.
        const chip = button('', toggle, on ? 'troop on' : 'troop off');
        chip.title = chip.ariaLabel = `${label(item)}${stands ? ', спит' : ''}`;
        chip.ariaPressed = String(on);
        const name = el('span', { className: 'tn', textContent: word(key === 'ships' ? 'ship' : 'regiment', item.kind) }, stands && el('i', { className: 'zz', textContent: 'z' }));
        chip.append(picture(item), name, ...gauge(health(item)));
        return chip;
      });
      return [...ordered, el('div', { className: 'troops' }, ...chips)];
    }

    const regiments = group('regiments', only === 'ships' ? [] : here.regiments, (r) => figure('regiments', r.kind), regimentLabel, regimentHealth);
    const ships = group('ships', only === 'regiments' ? [] : here.ships, (s) => figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`), (s) => `${shipLabel(s)} (${duty(seen, s)})`, shipHealth);
    const landing = here.ships.some((s) => s.mission?.kind === 'landing' || forceOrderOf(draft, 'ships', s.id)?.kind === 'landing');
    return [...regiments, ...ships, ...(landing ? [el('p', { className: 'note', textContent: LANDING_NOTE })] : [])];
  }

  const mark = (names: readonly string[]): void => names.forEach((name) => off.delete(name));
  return { rows, marked, mark };
}

/** Сила полоской и числом, медали — точками. */
function gauge({ strength, medals }: Health): HTMLElement[] {
  const bar = el('i', { className: `hp ${healthTone(strength)}` }, el('span'));
  bar.style.setProperty('--hp', `${strength}%`);
  return [el('span', { className: 'hpw' }, bar, el('b', { textContent: `${strength}%` })), el('i', { className: 'medals' }, ...Array.from({ length: medals }, () => el('em')))];
}

/** «мушкетёры × 3, пикинёры». */
function tally(labels: readonly string[]): string {
  const count = new Map<string, number>();
  for (const label of labels) count.set(label, (count.get(label) ?? 0) + 1);
  return [...count].map(([label, n]) => (n > 1 ? `${label} × ${n}` : label)).join(', ');
}

/** Ч3, Ч17: под приказом атаки — чем кончится бой, если все посланные туда полки пойдут, а защита останется как сейчас. Касание — лист с обеими сторонами. */
function forecastRow(party: Party, to: number): HTMLElement[] {
  const plan = attackForecast(party, to);
  if (!plan) return [];
  const { view, won, why } = plan;
  const army = view.attacker.troops.length;
  const say = won ? 'Возьмёте' : why ? `Не возьмёте: ${why}` : 'Не возьмёте';
  const open = (): void => {
    const sheet = battleSheet(view, () => sheet.remove(), null, `Расчёт боя: идут все ${army} посланных сюда · по тому, что видно сейчас`);
    document.body.append(sheet);
  };
  const row = button('', open, `forecast ${won ? 'good' : 'bad'}`);
  row.title = row.ariaLabel = `${say}. В бою полков ${army}; защита: ${view.fort.from ? `форт уровня ${view.fort.from}, ` : ''}полков ${view.defender.troops.length}. Расчёт боя`;
  const count = (sign: string, n: number): HTMLElement => el('span', {}, icon(sign), el('b', { textContent: String(n) }));
  row.append(el('b', { textContent: won ? 'Возьмёте' : 'Не возьмёте' }), ...(why ? [el('small', { textContent: why })] : []),
    el('span', { className: 'fc-sides' }, count('arm:lineInfantry', army), el('i', { textContent: 'против' }), view.fort.from > 0 && count('fort', view.fort.from), count('arm:lineInfantry', view.defender.troops.length), el('i', { textContent: '›' })));
  return [row];
}
