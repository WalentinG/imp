// Строки карточки клетки о своих полках и кораблях: кого послать, кнопки приказов, отмена. Правила — в `forceOrders.ts`.
import type { Game, Order, Verdict } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { isBroken, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { brass, button, el } from './dom.ts';
import { check, seenOf, type Draft } from './draft.ts';
import { attack, attackReach, dropForce, forceOrderOf, forcesAt, landingReach, march, marchReach, mission, putForce, sail, sailReach, type Key, type Point, type Reach } from './forceOrders.ts';
import { figure } from './economyParts.ts';
import { orderText, plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';
import { word } from './words.ts';

/** Приказ ждёт клетку на карте. */
export interface Aim {
  readonly ask: string;
  readonly hints: readonly Point[];
  make(x: number, y: number): Order;
  put(draft: Draft, order: Order): Draft;
}

export interface ForceActions {
  draft(next: Draft): void;
  aim(aim: Aim): void;
  /** Вернуть стоящего в очередь. */
  wake(name: string): void;
  redraw(): void;
}

/** Щ42: что карточка корабля говорит о высадке. */
export const LANDING_NOTE = 'Высадка идёт три хода: выйти в море, встать на задание «высадка», атаковать.';

const regimentLabel = (r: Regiment): string => `${word('regiment', r.kind)}${isBroken(r) ? ', разбит' : r.losses ? `, потери ${r.losses}` : ''}`;
const shipLabel = (s: Ship): string => `${word('ship', s.kind)}${s.damage ? `, урон ${s.damage}` : ''}`;
const duty = (seen: Game, s: Ship): string => (s.mission ? `${word('task', s.mission.kind)}${s.mission.to ? ` у области ${provinceName(seen, s.owner, s.mission.to)}` : ''}` : 'в порту столицы');

export interface ForceCard {
  rows(party: Party, x: number, y: number, only?: Key): HTMLElement[];
  /** Кто из названных отмечен: им и приказ, и «Пусть стоят». */
  marked(party: Party, names: readonly string[]): string[];
  /** Отметить названных снова. */
  mark(names: readonly string[]): void;
}

export function forceCard(actions: ForceActions): ForceCard {
  /** С кого игрок снял отметку: по умолчанию отмечены все свободные, кроме оставленных стоять. С новым ходом отметки сбрасываются. */
  const off = new Set<string>();
  let turn: Party['game'] | null = null;

  function marked(party: Party, names: readonly string[]): string[] {
    if (party.game !== turn) off.clear();
    turn = party.game;
    return names.filter((name) => !off.has(name) && !party.resting.includes(name));
  }

  function rows(party: Party, x: number, y: number, only?: Key): HTMLElement[] {
    const seen = seenOf(party);
    const { me, draft } = party;
    const cell = cellAt(seen.board, x, y);
    if (!cell) return [];
    const here = forcesAt(seen, me, cell, draft);
    /** Кнопка приказа; чего сейчас нельзя — мелкой строкой с причиной, а не серой кнопкой. */
    const act = (label: string, verdict: Verdict, go: () => void): HTMLElement =>
      verdict.ok ? button(label, go) : el('small', { className: 'no', textContent: `${label.replace('…', '')}: ${plain(verdict.reason)}` });
    const now = (order: Order): HTMLElement => act(labelOf(order), check(seen, order), () => actions.draft(putForce(draft, order)));
    const far = (label: string, ask: string, { open, verdict }: Reach, make: Aim['make']): HTMLElement =>
      act(`${label}…`, verdict, () => actions.aim({ ask: `${ask}.`, hints: open, make, put: putForce }));
    const province = (px: number, py: number): number => cellAt(seen.board, px, py)?.province ?? 0;

    /** Строки одного рода войск: приказы из черновика с отменой, потом свободные и их кнопки. */
    function group<T extends { id: string }>(key: Key, all: readonly T[], picture: (item: T) => Node, label: (item: T) => string, buttons: (free: readonly T[]) => HTMLElement[]): HTMLElement[] {
      if (!all.length) return [];
      const given = [...new Set(all.map((item) => forceOrderOf(draft, key, item.id)).filter((o): o is Order => !!o))];
      const ordered = given.map((order) => {
        const who = tally(all.filter((item) => (order[key] as string[]).includes(item.id)).map(label));
        return el('div', { className: 'acts' }, el('b', { textContent: `${who}: ${orderText(seen, order)}` }), brass('undo', 'Отменить приказ', () => actions.draft(dropForce(draft, order))));
      });
      const free = all.filter((item) => !forceOrderOf(draft, key, item.id));
      if (!free.length) return ordered;
      const going = marked(party, free.map(({ id }) => id));
      const chips = free.map((item) => {
        const on = going.includes(item.id);
        const stands = party.resting.includes(item.id);
        const toggle = (): void => {
          if (on) off.add(item.id);
          else off.delete(item.id);
          if (stands) actions.wake(item.id);
          else actions.redraw();
        };
        // Золотой ободок — кому пойдёт приказ; имя и состояние — в подсказке.
        const chip = button('', toggle, on ? 'tile on' : 'tile off');
        chip.title = chip.ariaLabel = `${label(item)}${stands ? ', стоит' : ''}`;
        chip.ariaPressed = String(on);
        chip.append(picture(item));
        return chip;
      });
      const orders = going.length ? buttons(free.filter(({ id }) => going.includes(id))) : [];
      const can = orders.filter((node) => node instanceof HTMLButtonElement);
      // Чего нельзя, не показываем; нельзя ничего — первая причина.
      return [...ordered, el('div', { className: 'tiles' }, ...chips), el('div', { className: 'acts' }, ...(can.length ? can : orders.slice(0, 1)))];
    }

    const regiments = group('regiments', only === 'ships' ? [] : here.regiments, (r) => figure('regiments', r.kind), regimentLabel, (going) => {
      const ids = going.map((r) => r.id);
      return [
        far('Поход', 'Полки: в какую свою область идти — коснитесь её клетки', marchReach(seen, me, going), (px, py) => march(me, ids, province(px, py))),
        far('Атаковать', 'Полки: какую область атаковать — коснитесь её клетки', attackReach(seen, me, going), (px, py) => attack(me, ids, province(px, py))),
      ];
    });
    const ships = group('ships', only === 'regiments' ? [] : here.ships, (s) => figure('ships', s.kind, `ship:${SHIPS[s.kind].class}`), (s) => `${shipLabel(s)} (${duty(seen, s)})`, (going) => {
      const ids = going.map((s) => s.id);
      return [
        far('Плыть', 'Корабли: куда плыть — коснитесь клетки моря; корабль откроет тёмные воды и берега по соседству', sailReach(seen, me, going), (px, py) => sail(me, ids, { x: px, y: py })),
        ...(going[0]!.at === undefined ? [] : [now(sail(me, ids, 'home'))]),
        now(mission(me, ids, 'anchor')),
        now(mission(me, ids, 'patrol')),
        far('Высадка', 'Корабли: у какой области держать высадку — коснитесь её клетки', landingReach(seen, me, going), (px, py) => mission(me, ids, 'landing', province(px, py))),
      ];
    });
    return [...regiments, ...ships, ...(here.ships.some((s) => s.at !== undefined) && only !== 'regiments' ? [el('p', { className: 'note', textContent: LANDING_NOTE })] : [])];
  }

  const mark = (names: readonly string[]): void => names.forEach((name) => off.delete(name));
  return { rows, marked, mark };
}

/** «мушкетёры × 3, пикинёры». */
function tally(labels: readonly string[]): string {
  const count = new Map<string, number>();
  for (const label of labels) count.set(label, (count.get(label) ?? 0) + 1);
  return [...count].map(([label, n]) => (n > 1 ? `${label} × ${n}` : label)).join(', ');
}

const labelOf = (order: Order): string => (order.order === 'sail' ? 'Домой' : order.kind === 'anchor' ? 'Стоянка' : 'Дозор');
