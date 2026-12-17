// Карточка справа на карте, на телефоне под картой: выбранный отряд и его работа касанием, очередь ждущих, полки и корабли клетки, сведения о клетке.
// Панель отряда — `unitPanel.ts`, строки о полках и кораблях — `forceCard.ts`.
import type { Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import type { Unit } from '@imp/rules/modules/civilians';
import { cellInfo, civilians, placeOf } from './cellInfo.ts';
import { button, el, fill } from './dom.ts';
import { check, drop, orderOf, put, seenOf, type Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { forceCard, type Aim } from './forceCard.ts';
import { forceStops, waitingAt, type Stop } from './forceQueue.ts';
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
  /** Записать, кто в этот ход стоит без приказа; экран в ответ зовёт `show`. */
  rest(names: readonly string[]): void;
  mark(next: Partial<Marks>): void;
  focus(x: number, y: number, onlyHidden?: boolean): void;
  /** Сколько отрядов и остановок с полками и кораблями ещё ждут. */
  waiting(count: number): void;
}

export interface CellCard {
  readonly root: HTMLElement;
  /** `ship` — коснулись своего корабля: он нарисован рядом со своей клеткой. Касание клетки на карте: приказ выбранному отряду, выбор отряда или сведения о клетке. */
  pick(x: number, y: number, ship?: Point): void;
  /** Только показать клетку: выбор отряда снимается, приказа не будет. */
  look(x: number, y: number): void;
  show(party: Party): void;
}

export function cellCard(first: Party, actions: CardActions): CellCard {
  const root = el('section', { className: 'card framed' });
  let party = first;
  let seen = seenOf(first);
  let picked: Point | null = null;
  /** Выбранный отряд. */
  let chosen: string | null = null;
  /** Что показывать о войсках клетки, если там и полки, и корабли. */
  let troops: Key = 'regiments';
  /** Кого игрок оставил стоять в этот ход: `party.resting`. */
  let resting: ReadonlySet<string> = new Set(first.resting);
  /** Где в этот ход стоят свои полки и корабли. */
  let stops: readonly Stop[] = [];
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
  /** Где отряд на карте: с приказом — уже на новой клетке. */
  const cellOf = (unit: Unit): Point => placeOf(seen, draftMarks(seen, party.me, party.draft), unit);

  function choose(unit: Unit | undefined, move = true): void {
    [chosen, aim, offer, note] = [unit?.id ?? null, null, null, ''];
    if (unit) picked = { x: cellOf(unit).x, y: cellOf(unit).y };
    render();
    if (unit && move) actions.focus(picked!.x, picked!.y, true);
  }
  /** Закрыть карточку: ни отряда, ни клетки. */
  const close = (): void => ((picked = null), choose(undefined));
  const waits = (stop: Stop): boolean => waitingAt(stop, party.draft, resting).length > 0;
  /** Остановка, чьи полки или корабли сейчас в карточке. */
  function stopHere(): Stop | undefined {
    const cell = !chosen && picked ? cellAt(seen.board, picked.x, picked.y) : undefined;
    if (!cell) return undefined;
    const here = forcesAt(seen, party.me, cell);
    const key = here.regiments.length && here.ships.length ? troops : here.ships.length ? 'ships' : 'regiments';
    return stops.find((s) => s.key === key && here[key].some(({ id }) => s.names.includes(id)));
  }
  /** Карточка — на полках или кораблях остановки. */
  function visit({ key, at }: Stop): void {
    troops = key;
    picked = at;
    choose(undefined);
    actions.focus(at.x, at.y, true);
  }
  const current = (): string | undefined => chosen ?? stopHere()?.id;
  /** Кто ждёт приказа: отряды, потом остановки полков и кораблей. */
  const ready = (): string[] => [...queue(), ...stops.filter(waits)].map(({ id }) => id);
  /** Сколько ждут, кроме того, кто в карточке. */
  const others = (): number => ready().filter((id) => id !== current()).length;
  /** Следующий ждущий после того, кто в карточке, по кругу. */
  function next(): void {
    const all = [...own().map((u) => ({ id: u.id, go: () => choose(u) })), ...stops.map((s) => ({ id: s.id, go: () => visit(s) }))];
    const [now, list] = [current(), ready()];
    const from = all.findIndex(({ id }) => id === now);
    [...all.slice(from + 1), ...all.slice(0, from + 1)].find(({ id }) => id !== now && list.includes(id))?.go();
  }
  /** Приказ отдан — очередь идёт к следующему; никого не осталось — выбор снимается. */
  function give(order: Order): void {
    actions.draft(put(party.draft, order));
    if (others()) return next();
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
  /** Приказ полкам или кораблям отдан или отменён. Если на клетке карточки их больше нет, она идёт за ними: там виден приказ и его отмена. */
  function orderForces(next: Draft): void {
    const cell = picked && cellAt(seen.board, picked.x, picked.y);
    if (cell) {
      const { regiments, ships } = forcesAt(seen, party.me, cell, next);
      const touched = (from: Draft, to: Draft) => draftMarks(seen, party.me, from.filter((o) => !to.includes(o))).at(-1);
      const [now, was] = [touched(next, party.draft), touched(party.draft, next)];
      if (!regiments.length && !ships.length) picked = now?.to ?? was?.from ?? picked;
    }
    actions.draft(next);
  }
  const force = forceCard({ draft: orderForces, aim: takeAim, wake: (name) => actions.rest(party.resting.filter((id) => id !== name)), redraw: () => render() });
  const rest = (names: readonly string[]): void => actions.rest([...party.resting, ...names]);
  /** Отмеченные стоят до конца хода. Кто ещё ждёт на этой остановке, отмечен заново; никого — очередь идёт дальше. */
  function stay(stop: Stop, names: readonly string[]): void {
    force.mark(stop.names);
    rest(names);
    if (!waits(stop) && others()) next();
  }

  /** Войска клетки: если там и полки, и корабли — сперва выбор, о ком речь. */
  function troopRows({ x, y }: Point): HTMLElement[] {
    const cell = cellAt(seen.board, x, y);
    if (!cell) return [];
    const { regiments, ships } = forcesAt(seen, party.me, cell, party.draft);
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
      const panel = unitPanel(seen, unit, party.draft, works, others(), note, {
        give,
        next,
        cancel: (u) => (actions.draft(drop(party.draft, u.id)), choose(u)),
        skip: () => (rest([unit.id]), others() ? next() : choose(undefined)),
        close,
      });
      const away = picked && (picked.x !== cellOf(unit).x || picked.y !== cellOf(unit).y) ? picked : null;
      const go = away && idle(unit) ? aimed(unit, 'move', away.x, away.y) : null;
      const here = picked && !away ? forcesAt(seen, party.me, cellAt(seen.board, picked.x, picked.y)!, party.draft) : null;
      return [
        panel,
        offer && el('div', { className: 'acts' }, button('Купить', () => give(offer!), 'main'), button('Нет', () => choose(unit))),
        away && line(cellInfo(party.game, seen, party.me, away.x, away.y).lines[0]!, 'note'),
        go && check(seen, go).ok ? el('div', { className: 'acts' }, button('Просто перейти сюда', () => give(go))) : null,
        here && (here.regiments.length || here.ships.length) ? el('div', { className: 'acts' }, button('Войска здесь ›', () => ((chosen = null), render()), 'chip')) : null,
      ];
    }
    const [left, stop] = [others(), stopHere()];
    const still = stop ? force.marked(party, waitingAt(stop, party.draft, resting)) : [];
    // Над списком войск: у большого флота он длиннее карточки.
    const call = left || still.length ? el('div', { className: 'acts' },
      still.length > 0 && button(still.length > 1 ? 'Пусть стоят' : 'Пусть стоит', () => stay(stop!, still)),
      left > 0 && button(stop ? `Следующий › ${left}` : `Ждут приказа: ${left} ›`, next, 'main')) : null;
    // Выбирать нечего и никто не ждёт — карточки нет, карта вся видна.
    if (!picked) return [call];
    const info = cellInfo(party.game, seen, party.me, picked.x, picked.y, party.draft);
    const faces = info.units.map((u) => {
      const b = button('', () => choose(u), 'chip');
      b.append(icon(u.kind) ?? '', unitName(u.kind));
      return b;
    });
    const shut = button('✕', close, 'x');
    shut.title = shut.ariaLabel = 'Закрыть';
    return [el('div', { className: 'place' }, el('div', {}, ...info.lines.map((text) => line(text))), shut), faces.length ? el('div', { className: 'acts' }, ...faces) : null, call, ...troopRows(picked)];
  }

  function render(): void {
    const unit = unitOf(chosen);
    const hints = aim ? aim.hints : unit && idle(unit) ? targets(seen, unit).map((o) => ({ x: Number(o.x), y: Number(o.y), sign: o.order })) : [];
    // Светится выбранный отряд, а без него — полки или флот, о которых говорит карточка.
    const { board } = seen;
    const cell = !unit && picked ? cellAt(board, picked.x, picked.y) : undefined;
    const here = cell && forcesAt(seen, party.me, cell, party.draft);
    const key: Key | null = !here ? null : here.ships.length && (!here.regiments.length || troops === 'ships') ? 'ships' : here.regiments.length ? 'regiments' : null;
    const stop = key ? stopHere() : undefined;
    const spot = stop && stop.key === key && draftMarks(seen, party.me, party.draft).every((m) => m.names.every((name) => !stop.names.includes(name))) ? stop.at : picked;
    const chosenNow = unit ? { ...cellOf(unit), owner: party.me, kind: unit.kind } : key ? { ...spot!, owner: party.me, kind: key === 'ships' ? 'fleet' : 'army' } : null;
    actions.mark({ chosen: chosenNow, picked: picked && `${picked.x},${picked.y}`, hints, orders: draftMarks(seen, party.me, party.draft) });
    fill(root, ...body());
    actions.waiting(ready().length);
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
    [aim, note] = [null, ''];
    orderForces(place(party.draft, order));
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
    pick(x, y, ship) {
      if (aim) return pickForAim(aim, x, y);
      if (ship) {
        [troops, picked] = ['ships', { x: ship.x, y: ship.y }];
        return choose(undefined);
      }
      const cell = cellAt(seen.board, x, y);
      const here = own().filter((u) => cellOf(u).x === x && cellOf(u).y === y);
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
      resting = new Set(now.resting);
      if (!fresh) return render();
      // Новый ход: первый ждущий отряд уже выбран, как в оригинале.
      stops = forceStops(now.game, now.me);
      picked = null;
      const [unit, stop] = [queue()[0], stops.find(waits)];
      if (!unit && stop) visit(stop);
      else choose(unit);
    },
  };
}
