// Карточка под картой: выбранный отряд и его работа касанием, очередь ждущих, полки и корабли клетки, сведения о клетке.
// Панель отряда — `unitPanel.ts`, строки о полках и кораблях — `forceCard.ts`.
import type { Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import type { Unit } from '@imp/rules/modules/civilians';
import { cellInfo, civilians } from './cellInfo.ts';
import { button, el, fill } from './dom.ts';
import { check, drop, orderOf, put, seenOf, type Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { forceCard, type Aim } from './forceCard.ts';
import { forcesAt, whole, type Key, type Point } from './forceOrders.ts';
import { icon } from './icons.ts';
import type { Marks } from './mapMarks.ts';
import { unitName } from './names.ts';
import { plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { canAim, hiddenCells } from './unknown.ts';
import { aimed, specOf, targets, waiting, workAt } from './unitOrders.ts';
import { unitPanel } from './unitPanel.ts';

export interface CardActions {
  /** Записать новый черновик; экран в ответ зовёт `show`. */
  draft(next: Draft): void;
  mark(next: Partial<Marks>): void;
  focus(x: number, y: number, onlyHidden?: boolean): void;
}

export interface CellCard {
  readonly root: HTMLElement;
  /** Касание клетки на карте: приказ выбранному отряду, выбор отряда или сведения о клетке. */
  pick(x: number, y: number): void;
  /** Только показать клетку: выбор отряда снимается, приказа не будет. */
  look(x: number, y: number): void;
  show(party: Party): void;
}

export function cellCard(first: Party, actions: CardActions): CellCard {
  const root = el('section', { className: 'card' });
  let party = first;
  let seen = seenOf(first);
  let picked: Point | null = null;
  /** Выбранный отряд. */
  let chosen: string | null = null;
  /** Что показывать о войсках клетки, если там и полки, и корабли. */
  let troops: Key = 'regiments';
  /** Кого игрок оставил стоять в этот ход. */
  let resting = new Set<string>();
  let aim: Aim | null = null;
  /** Покупка земли ждёт согласия с ценой. */
  let offer: Order | null = null;
  /** Цели приказа войскам, ближние первыми, и какую показать следующей. */
  let goals: readonly Point[] = [];
  let goal = 0;
  let note = '';
  let started = false;

  const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });
  const own = (): Unit[] => civilians(seen).units.filter((u) => u.power === party.me);
  const unitOf = (id: string | null): Unit | undefined => own().find((u) => u.id === id);
  const queue = (): Unit[] => waiting(seen, party.draft, party.me).filter((u) => !resting.has(u.id));
  const idle = (unit: Unit): boolean => waiting(seen, party.draft, party.me).some((u) => u.id === unit.id);
  const cellOf = (unit: Unit): Point => seen.board.cells[unit.cell]!;

  function choose(unit: Unit | undefined, move = true): void {
    [chosen, aim, offer, note] = [unit?.id ?? null, null, null, ''];
    if (unit) picked = { x: cellOf(unit).x, y: cellOf(unit).y };
    render();
    if (unit && move) actions.focus(picked!.x, picked!.y, true);
  }
  /** Следующий ждущий после выбранного, по кругу. */
  function next(): void {
    const all = own();
    const from = all.findIndex((u) => u.id === chosen);
    const ready = new Set(queue().map((u) => u.id));
    choose([...all.slice(from + 1), ...all.slice(0, from + 1)].find((u) => ready.has(u.id) && u.id !== chosen) ?? unitOf(chosen));
  }
  /** Приказ отдан — очередь идёт к следующему; никого не осталось — выбор снимается. */
  function give(order: Order): void {
    actions.draft(put(party.draft, order));
    if (queue().length) return next();
    picked = null;
    choose(undefined);
  }

  const takeAim = (to: Aim): void => {
    const far = ({ x, y }: Point): number => (picked ? Math.hypot(x - picked.x, y - picked.y) : 0);
    goals = [...to.hints].sort((a, b) => far(a) - far(b));
    goal = 0;
    aim = { ...to, hints: whole(seen, party.me, to.hints) };
    render();
  };
  const force = forceCard({ draft: (to) => actions.draft(to), aim: takeAim, redraw: () => render() });

  /** Войска клетки: если там и полки, и корабли — сперва выбор, о ком речь. */
  function troopRows({ x, y }: Point): HTMLElement[] {
    const cell = cellAt(seen.board, x, y);
    if (!cell) return [];
    const { regiments, ships } = forcesAt(seen, party.me, cell);
    if (!regiments.length || !ships.length) return force.rows(party, x, y);
    const tab = (key: Key, label: string): HTMLButtonElement => button(label, () => ((troops = key), render()), troops === key ? 'chip on' : 'chip');
    return [el('div', { className: 'acts' }, tab('regiments', `Полки: ${regiments.length}`), tab('ships', `Корабли: ${ships.length}`)), ...force.rows(party, x, y, troops)];
  }

  function body(): (HTMLElement | null)[] {
    if (aim) {
      const show = (): void => (actions.focus(goals[goal]!.x, goals[goal]!.y), (goal = (goal + 1) % goals.length), render());
      return [line(aim.ask), note ? line(note, 'warn') : null, el('div', { className: 'acts' }, button('Отмена', () => choose(undefined)), goals.length > 0 && button(`Цель ${goal + 1} из ${goals.length} ›`, show))];
    }
    const unit = unitOf(chosen);
    if (unit) {
      const works = idle(unit) ? targets(seen, unit) : [];
      const panel = unitPanel(seen, unit, party.draft, works, queue().length, note, {
        give,
        next,
        cancel: (u) => (actions.draft(drop(party.draft, u.id)), choose(u)),
        skip: () => (resting.add(unit.id), queue().length ? next() : choose(undefined)),
        close: () => choose(undefined),
      });
      const away = picked && (picked.x !== cellOf(unit).x || picked.y !== cellOf(unit).y) ? picked : null;
      const go = away && idle(unit) ? aimed(unit, 'move', away.x, away.y) : null;
      const here = picked && !away ? forcesAt(seen, party.me, seen.board.cells[unit.cell]!) : null;
      return [
        panel,
        offer && el('div', { className: 'acts' }, button('Купить', () => give(offer!), 'main'), button('Нет', () => choose(unit))),
        away && line(cellInfo(party.game, seen, party.me, away.x, away.y).lines[0]!, 'note'),
        go && check(seen, go).ok ? el('div', { className: 'acts' }, button('Просто перейти сюда', () => give(go))) : null,
        here && (here.regiments.length || here.ships.length) ? el('div', { className: 'acts' }, button('Войска здесь ›', () => ((chosen = null), render()), 'chip')) : null,
      ];
    }
    const ready = queue();
    const call = ready.length ? el('div', { className: 'acts' }, button(`Ждут приказа: ${ready.length} ›`, next, 'main')) : null;
    if (!picked) return [line(ready.length ? 'Коснитесь клетки или отряда.' : 'Все отряды при деле. Коснитесь клетки.'), call];
    const info = cellInfo(party.game, seen, party.me, picked.x, picked.y);
    const faces = info.units.map((u) => {
      const b = button('', () => choose(u), 'chip');
      b.append(icon(u.kind) ?? '', unitName(u.kind));
      return b;
    });
    return [...info.lines.map((text) => line(text)), faces.length ? el('div', { className: 'acts' }, ...faces) : null, ...troopRows(picked), call];
  }

  function render(): void {
    const unit = unitOf(chosen);
    const hints = aim ? aim.hints : unit && idle(unit) ? targets(seen, unit).map((o) => ({ x: Number(o.x), y: Number(o.y), sign: o.order })) : [];
    actions.mark({ picked: picked && `${picked.x},${picked.y}`, hints, orders: draftMarks(seen, party.me, party.draft) });
    fill(root, ...body());
  }

  function pickForAim({ make, put: place, hints }: Aim, x: number, y: number): void {
    if (!canAim(seen, party.me, hints, x, y)) {
      note = 'Нельзя: место не открыто.';
      return render();
    }
    const order = make(x, y);
    const verdict = check(seen, order);
    if (!verdict.ok) {
      note = `Нельзя: ${plain(verdict.reason)}.`;
      return render();
    }
    // Карточка остаётся на клетке полков или кораблей: там виден приказ и его отмена.
    [aim, note] = [null, ''];
    actions.draft(place(party.draft, order));
  }

  /** Касание клетки, когда отряд выбран и ждёт приказа. */
  function command(unit: Unit, x: number, y: number): void {
    const work = workAt(seen, unit, x, y);
    if (work.verdict.ok && work.order.order !== 'buy') return give(work.order);
    const step = aimed(unit, 'move', x, y);
    // Инженеру дальняя клетка — переход (Г22): порт, форт и дорогу он начнёт оттуда.
    if (unit.kind === 'engineer' && check(seen, step).ok) return give(step);
    picked = { x, y };
    offer = work.verdict.ok ? work.order : null;
    note = work.verdict.ok ? `Купить эту землю за ${specOf(seen, work.order)?.cost.money}?` : `Здесь не получится: ${plain(work.verdict.reason)}.`;
    render();
  }

  return {
    root,
    pick(x, y) {
      if (aim) return pickForAim(aim, x, y);
      const cell = cellAt(seen.board, x, y);
      const here = own().filter((u) => u.cell === cell?.id);
      const unit = unitOf(chosen);
      if (here.length) return choose(here[(here.findIndex((u) => u.id === chosen) + 1) % here.length], false);
      // Закрытая клетка не отвечает ни приказом, ни причиной: суша там или море — тайна.
      const closed = !!cell && hiddenCells(seen, party.me).has(cell.id);
      if (unit && idle(unit) && cell?.terrain && !cell.terrain.water && !closed) return command(unit, x, y);
      picked = { x, y };
      choose(undefined);
    },
    look(x, y) {
      picked = { x, y };
      choose(undefined);
      actions.focus(x, y);
    },
    show(now) {
      const fresh = !started || now.game !== party.game;
      started = true;
      party = now;
      seen = seenOf(now);
      if (!fresh) return render();
      // Новый ход: первый ждущий отряд уже выбран, как в оригинале.
      resting = new Set();
      picked = null;
      choose(queue()[0]);
    },
  };
}
