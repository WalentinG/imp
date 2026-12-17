// Карточка справа на карте, на телефоне под картой: выбранный отряд и его работа касанием, очередь ждущих, полки и корабли клетки, сведения о клетке.
// Панель отряда — `unitPanel.ts`, строки о полках и кораблях — `forceCard.ts`.
import type { Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import type { Chosen } from './atlas.ts';
import { cellInfo, civilians, placeOf } from './cellInfo.ts';
import { brass, button, el, fill } from './dom.ts';
import { check, drop, orderOf, put, seenOf, type Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { forceCard, type Aim } from './forceCard.ts';
import { forceStops, waitingAt, type Stop } from './forceQueue.ts';
import { apart, byZone, forcesAt, whole, type Key, type Point } from './forceOrders.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Marks } from './mapMarks.ts';
import { powerName, unitName } from './names.ts';
import { plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { inRhythm } from './rhythm.ts';
import { canAim, hiddenCells } from './unknown.ts';
import { aimed, barrenFor, specOf, targets, waiting, workAt } from './unitOrders.ts';
import { unitPanel } from './unitPanel.ts';
import { services, signOf, type Service } from './unitServices.ts';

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
  /** `ship` — коснулись своего корабля: он нарисован рядом со своей клеткой; `who` — фигуры отряда или полка, она заходит на соседние. Касание клетки на карте: приказ выбранному отряду, выбор отряда или сведения о клетке. */
  pick(x: number, y: number, ship?: Point, who?: Chosen): void;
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
  /** Работа из списка, чьи клетки сейчас на карте; нет — подсвечены все. */
  let only: Service | null = null;
  let started = false;

  const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });
  /** Без координат и без своих на клетке: это видно на карте и плитками ниже. */
  function short(text: string): string {
    const [head, stand] = text.replace(/ · \(\d+, \d+\)$/, '').split(' · стоит: ');
    const strangers = [...(stand ?? '').matchAll(/\(([^,)]+)/g)].some(([, who]) => who !== powerName(party.me));
    return strangers ? `${head} · ${stand}` : head!;
  }
  const own = (): Unit[] => civilians(seen).units.filter((u) => u.power === party.me);
  const unitOf = (id: string | null): Unit | undefined => own().find((u) => u.id === id);
  const queue = (): Unit[] => waiting(seen, party.draft, party.me).filter((u) => !resting.has(u.id));
  const idle = (unit: Unit): boolean => waiting(seen, party.draft, party.me).some((u) => u.id === unit.id);
  /** Где отряд на карте: с приказом — уже на новой клетке. */
  const cellOf = (unit: Unit): Point => placeOf(seen, draftMarks(seen, party.me, party.draft), unit);

  /** `move`: 'near' — сдвинуть карту, если отряда не видно, 'centre' — поставить его посередине. */
  function choose(unit: Unit | undefined, move: 'near' | 'centre' | null = 'near'): void {
    [chosen, aim, offer, note, only] = [unit?.id ?? null, null, null, '', null];
    if (unit) picked = { x: cellOf(unit).x, y: cellOf(unit).y };
    render();
    if (unit && move) actions.focus(picked!.x, picked!.y, move === 'near');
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
  function visit({ key, at }: Stop, move: 'near' | 'centre' = 'near'): void {
    troops = key;
    picked = at;
    choose(undefined);
    actions.focus(at.x, at.y, move === 'near');
  }
  const current = (): string | undefined => chosen ?? stopHere()?.id;
  type Move = Parameters<typeof visit>[1];
  /** Все, кому можно дать приказ, в порядке прошлого хода игрока; новые — в конце: отряды, полки, корабли. */
  const everyone = (): { id: string; names: readonly string[]; go(move?: Move): void }[] =>
    inRhythm([...own().map((u) => ({ id: u.id, names: [u.id], go: (move?: Move) => choose(u, move) })), ...stops.map((s) => ({ id: s.id, names: s.names, go: (move?: Move) => visit(s, move) }))], party.rhythm);
  /** Кто ждёт приказа. */
  const ready = (): string[] => [...queue(), ...stops.filter(waits)].map(({ id }) => id);
  /** Сколько ждут, кроме того, кто в карточке. */
  const others = (): number => ready().filter((id) => id !== current()).length;
  /** Следующий ждущий после названного, по кругу. */
  const next = (): void => nextAfter(current());
  function nextAfter(now: string | undefined): void {
    const all = everyone();
    const list = ready();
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
  /** Приказ полкам или кораблям отдан или отменён. Остановка с приказом — очередь идёт дальше. Ждать некому, а на клетке карточки их больше нет — она идёт за ними: там виден приказ и его отмена. */
  function orderForces(draft: Draft): void {
    const stop = stopHere();
    const given = draft.some((o) => !party.draft.includes(o));
    const cell = picked && cellAt(seen.board, picked.x, picked.y);
    if (cell) {
      const { regiments, ships } = forcesAt(seen, party.me, cell, draft);
      const touched = (from: Draft, to: Draft) => draftMarks(seen, party.me, from.filter((o) => !to.includes(o))).at(-1);
      const [now, was] = [touched(draft, party.draft), touched(party.draft, draft)];
      if (!regiments.length && !ships.length) picked = now?.to ?? was?.from ?? picked;
    }
    actions.draft(draft);
    if (given && stop && !waits(stop) && others()) return nextAfter(stop.id);
    if (picked) actions.focus(picked.x, picked.y, true);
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

  /** Клетки одной работы: сперва ближняя, каждое новое касание строки — следующая. */
  function spot(service: Service): void {
    const far = ({ x, y }: Point): number => (picked ? Math.hypot(x - picked.x, y - picked.y) : 0);
    const cells = service.works.map((o) => ({ x: Number(o.x), y: Number(o.y) })).sort((a, b) => far(a) - far(b));
    goal = only?.key === service.key && cells.length ? (goal + 1) % cells.length : 0;
    only = service;
    note = '';
    render();
    if (cells.length) actions.focus(cells[goal]!.x, cells[goal]!.y, true);
  }

  function body(): (HTMLElement | null)[] {
    if (aim) {
      const show = (): void => (actions.focus(goals[goal]!.x, goals[goal]!.y), (goal = (goal + 1) % goals.length), render());
      return [line(aim.ask), note ? line(note, 'warn') : null, el('div', { className: 'acts' }, button('Отмена', () => choose(undefined)), goals.length > 0 && button(`Цель ${goal + 1} из ${goals.length} ›`, show))];
    }
    const unit = unitOf(chosen);
    if (unit) {
      const works = idle(unit) ? targets(seen, unit) : [];
      const away = picked && (picked.x !== cellOf(unit).x || picked.y !== cellOf(unit).y) ? picked : null;
      const go = away && idle(unit) ? aimed(unit, 'move', away.x, away.y) : null;
      const here = picked && !away ? forcesAt(seen, party.me, cellAt(seen.board, picked.x, picked.y)!, party.draft) : null;
      const panel = unitPanel(seen, unit, party.draft, services(seen, unit, works), only?.key ?? null, others(), note, {
        give,
        spot: (service) => spot(service),
        next,
        cancel: (u) => (actions.draft(drop(party.draft, u.id)), choose(u)),
        skip: () => (rest([unit.id]), others() ? next() : choose(undefined)),
        close,
        troops: here && (here.regiments.length || here.ships.length) ? { sign: icon(here.ships.length ? `ship:${SHIPS[here.ships[0]!.kind].class}` : `arm:${REGIMENTS[here.regiments[0]!.kind].arm}`), go: () => ((chosen = null), render()) } : null,
      });
      return [
        panel,
        offer && el('div', { className: 'acts' }, button('Купить', () => give(offer!), 'main'), button('Нет', () => choose(unit))),
        away && line(cellInfo(party.game, seen, party.me, away.x, away.y).lines[0]!.replace(/ · \(.*/, ''), 'note'),
        go && check(seen, go).ok ? el('div', { className: 'acts' }, button('Просто перейти сюда', () => give(go))) : null,
      ];
    }
    const [left, stop] = [others(), stopHere()];
    const still = stop ? force.marked(party, waitingAt(stop, party.draft, resting)) : [];
    // Над списком войск: у большого флота он длиннее карточки.
    const call = left || still.length ? el('div', { className: 'does' },
      still.length > 0 && brass('stay', 'Отмеченные пусть стоят до конца хода', () => stay(stop!, still)),
      left > 0 && brass('next', `Следующий, ждут приказа: ${left}`, next, left)) : null;
    // Выбирать нечего и никто не ждёт — карточки нет, карта вся видна.
    if (!picked) return [call];
    const info = cellInfo(party.game, seen, party.me, picked.x, picked.y, party.draft);
    const faces = info.units.map((u) => {
      const b = button('', () => choose(u), 'tile');
      b.title = b.ariaLabel = unitName(u.kind);
      b.append(figure('units', u.kind));
      return b;
    });
    const shut = button('✕', close, 'x');
    shut.title = shut.ariaLabel = 'Закрыть';
    const [title, ...about] = short(info.lines[0]!).split(' · ');
    const head = el('div', { className: 'about' }, el('h3', { textContent: titled(title!) }), about.length > 0 && line(about.join(' · ')), ...info.lines.slice(1).map((text) => line(short(text))));
    return [el('div', { className: 'place' }, head, call, shut), faces.length ? el('div', { className: 'tiles' }, ...faces) : null, ...troopRows(picked)];
  }

  function render(): void {
    const unit = unitOf(chosen);
    const hidden = hiddenCells(seen, party.me);
    const hints = aim ? aim.hints.map((h) => ({ ...h, dark: hidden.has(cellAt(seen.board, h.x, h.y)!.id) })) : unit && idle(unit) ? (only?.works ?? targets(seen, unit)).map((o) => ({ x: Number(o.x), y: Number(o.y), sign: signOf(seen, unit, o) })) : [];
    // Светится выбранный отряд, а без него — полки или флот, о которых говорит карточка.
    const { board } = seen;
    const cell = !unit && picked ? cellAt(board, picked.x, picked.y) : undefined;
    const here = cell && forcesAt(seen, party.me, cell, party.draft);
    const key: Key | null = !here ? null : here.ships.length && (!here.regiments.length || troops === 'ships') ? 'ships' : here.regiments.length ? 'regiments' : null;
    const stop = key ? stopHere() : undefined;
    const spot = stop && stop.key === key && draftMarks(seen, party.me, party.draft).every((m) => m.names.every((name) => !stop.names.includes(name))) ? stop.at : picked;
    const chosenNow = unit ? { ...cellOf(unit), owner: party.me, kind: unit.kind } : key ? { ...spot!, owner: party.me, kind: key === 'ships' ? 'fleet' : 'army' } : null;
    const orders = draftMarks(seen, party.me, party.draft);
    // Куда плывут корабли — вся зона; пока выбирают — граница каждой зоны, до которой доплыть.
    const zones = [...byZone(seen, aim?.hints ?? []).map((cells) => ({ cells })), ...orders.filter((o) => o.sign === 'sail').flatMap((o) => byZone(seen, whole(seen, party.me, [o.to]))).map((cells) => ({ cells, goal: true }))];
    const sent = orders.filter((o) => o.key === 'ships' && hidden.has(cellAt(board, o.to.x, o.to.y)!.id)).map((o) => ({ ...o.to, owner: party.me, kind: 'fleet' }));
    // Выбран тот, кому приказ уже дан: показать, откуда он уходит.
    const past = !chosenNow ? [] : orders.filter((o) => (unit ? o.names.includes(unit.id) : o.key === key && o.to.x === chosenNow.x && o.to.y === chosenNow.y) && (o.from.x !== o.to.x || o.from.y !== o.to.y)).map((o) => o.from);
    const queued: Chosen[] = [...queue().map((u) => ({ ...cellOf(u), owner: party.me, kind: u.kind })), ...stops.filter(waits).map((s) => ({ ...s.at, owner: party.me, kind: s.key === 'ships' ? 'fleet' : 'army' }))];
    const idleNow = queued.filter((w) => !(chosenNow && w.x === chosenNow.x && w.y === chosenNow.y && w.kind === chosenNow.kind));
    actions.mark({ past, waiting: idleNow, chosen: chosenNow, picked: picked && `${picked.x},${picked.y}`, hints, orders, barren: unit ? barrenFor(seen, unit).map(({ x, y }) => ({ x, y })) : [], zones, sent });
    // Говорить не о чем: на телефоне «Следующий» висит на карте, а не занимает под ней полосу.
    root.classList.toggle('lone', !picked && !chosen && !aim);
    fill(root, ...body());
    actions.waiting(ready().length);
  }

  function pickForAim({ make, put: place, hints }: Aim, x: number, y: number): void {
    const hidden = hiddenCells(seen, party.me);
    const dark = (p: Point): boolean => hidden.has(cellAt(seen.board, p.x, p.y)?.id ?? -1);
    // Касание темноты — к ближней её клетке, куда можно войти.
    if (dark({ x, y })) {
      const to = { x, y };
      ({ x, y } = hints.filter(dark).sort((a, b) => apart(seen.board, a, to) - apart(seen.board, b, to))[0] ?? to);
    }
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
    pick(x, y, ship, who) {
      const unit = unitOf(chosen);
      // Клетка, где ждут приказа, важнее фигуры над ней. Полк закрывает лишь край соседней, поэтому уступает только цели похода.
      const work = aim?.hints ?? (who?.kind !== 'army' && unit && idle(unit) ? targets(seen, unit) : []);
      const body = work.some((h) => Number(h.x) === x && Number(h.y) === y) ? undefined : who;
      if (body) ({ x, y } = body);
      if (aim) return pickForAim(aim, x, y);
      if (ship) {
        [troops, picked] = ['ships', { x: ship.x, y: ship.y }];
        return choose(undefined);
      }
      // Полк или чужой отряд: речь о нём, а не о работе выбранного на его клетке.
      if (body && (body.kind === 'army' || body.owner !== party.me)) {
        [troops, picked] = ['regiments', { x, y }];
        return choose(undefined);
      }
      const cell = cellAt(seen.board, x, y);
      const here = own().filter((u) => cellOf(u).x === x && cellOf(u).y === y);
      const touched = body && here.find((u) => u.kind === body.kind);
      if (touched && unit?.kind !== touched.kind) return choose(touched, null);
      if (here.length) return choose(here[(here.findIndex((u) => u.id === chosen) + 1) % here.length], null);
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
      const turned = started && now.game !== party.game;
      const fresh = !started || turned;
      started = true;
      party = now;
      seen = seenOf(now);
      resting = new Set(now.resting);
      if (!fresh) return render();
      // Новый ход: первый ждущий уже выбран, как в оригинале, — тот, с кого игрок начал прошлый ход; карта сразу на нём.
      stops = forceStops(now.game, now.me);
      picked = null;
      const list = ready();
      const start = everyone().find(({ id }) => list.includes(id));
      if (start) start.go(turned ? 'centre' : 'near');
      else choose(undefined);
    },
  };
}
