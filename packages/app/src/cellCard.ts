// Карточка справа на карте, на телефоне под картой: выбранный отряд, очередь ждущих, полки и корабли клетки, сведения о клетке. Приказ дают касанием карты: что оно значит, решает `tapActions.ts`.
// Панель отряда — `unitPanel.ts`, строки о полках и кораблях — `forceCard.ts`.
import type { Order } from '@imp/rules';
import { play } from './soundPlayer.ts';
import { cellAt } from '@imp/rules/board';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { warMode } from './warMode.ts';
import { REGIMENTS, SHIPS, type Courage } from '@imp/rules/content';
import { isBroken } from '@imp/rules/modules/army';
import type { Unit } from '@imp/rules/modules/civilians';
import type { Chosen, Spot } from './atlas.ts';
import { cellInfo, civilians, placeOf } from './cellInfo.ts';
import { brass, button, el, fill } from './dom.ts';
import { drop, put, rouse, seenOf, type Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { courageOf, withCourage } from './courage.ts';
import { forceCard, holdsText } from './forceCard.ts';
import { disbandForce } from './forceDisband.ts';
import { fleetHead, fleetRows, foreignFleet, type Stranger } from './foreignFleet.ts';
import { foreignGuard, guardRows } from './foreignGuard.ts';
import { forceBook } from './forceWindow.ts';
import { regimentHealth, shipHealth } from './forceHealth.ts';
import { newcomers } from './forceSleep.ts';
import { forceStops, waitingAt, type Stop } from './forceQueue.ts';
import { braved, byZone, forceOrderOf, forcesAt, putForce, whole, type Key, type Point } from './forceOrders.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Marks } from './mapMarks.ts';
import { unitName } from './names.ts';
import type { Party } from './party.ts';
import { inRhythm } from './rhythm.ts';
import { forecastRow } from './forecastRow.ts';
import { provinceName } from './places.ts';
import { hiddenCells } from './unknown.ts';
import { barrenFor, dozers, sleeping, waiting } from './unitOrders.ts';
import { troopPanel } from './troopPanel.ts';
import { unitPanel } from './unitPanel.ts';
import { unitWindow, type UnitWindow } from './unitWindow.ts';
import { yieldRow } from './yieldRow.ts';
import { waitList, type Waiter } from './waitList.ts';
import { carryRows, growthRows, levelTail, type FactActions } from './cellFacts.ts';
import { leftOf } from './economyLimits.ts';
import { powerName, word } from './words.ts';
import { townHead } from './townHead.ts';
import { aimOf, troopAnswer, troopHints, unitAnswer, unitHints, warnOf, type Answer, type Hint, type Troops } from './tapActions.ts';
import type { Source } from './shortage.ts';
import type { Goal } from './cellYield.ts';
import { tapMenu, type Menu } from './tapMenu.ts';

export interface CardActions {
  /** Кнопки разделов «Книги», если клетка — своя столица; иначе `null`. */
  realm(x: number, y: number): HTMLElement | null;
  /** Записать новый черновик; экран в ответ зовёт `show`. */
  draft(next: Draft): void;
  /** Записать, кто в этот ход стоит без приказа; экран в ответ зовёт `show`. */
  rest(names: readonly string[]): void;
  /** Записать спящих полков и корабли (`party.asleep`); экран в ответ зовёт `show`. */
  sleep(names: readonly string[]): void;
  mark(next: Partial<Marks>): void;
  focus(x: number, y: number, onlyHidden?: boolean): void;
  /** Ждать приказа больше некому: карта — к столице; отдалял корабль — в масштабе, что был до него. */
  home(): void;
  /** Выбор у клетки; `null` — убрать. */
  menu(next: Menu | null): void;
  /** Короткая строка поверх карты: гаснет сама. */
  hint(text: string): void;
  /** Сколько отрядов и остановок с полками и кораблями ещё ждут. */
  waiting(count: number): void;
  /** Открыть вкладку, где дадут недостающий отряду товар. */
  supply(where: 'make' | 'buy'): void;
  /** Значок «куда идёт» в карточке клетки: вкладка и подсвеченное место товара на ней. */
  goTo(goal: Goal): void;
  /** «Нанять ›» в своём городе: «Найм», раздел армии или флота. */
  hire(key: Key): void;
}

export interface CellCard {
  readonly root: HTMLElement;
  /** `ship` — коснулись корабля, своего или чужого: он нарисован рядом со своей клеткой; `who` — фигуры отряда или полка, она заходит на соседние. Касание клетки на карте: приказ выбранному отряду, выбор отряда или сведения о клетке. */
  pick(x: number, y: number, ship?: Stranger, who?: Chosen, far?: boolean): void;
  /** Только показать клетку: выбор отряда снимается, приказа не будет. */
  look(x: number, y: number): void;
  /** Выбрать свой отряд этого вида — сперва ждущего приказа — и поставить карту на нём; нет такого — ничего. */
  call(kind: string): void;
  /** Кто ждёт приказа — лицами, в порядке ходов: касание выбирает его и ставит карту на нём. */
  waiters(): Waiter[];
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
  /** Спящие полки и корабли: `party.asleep`. */
  let asleep: ReadonlySet<string> = new Set(first.asleep);
  /** Где в этот ход стоят свои полки и корабли. */
  let stops: readonly Stop[] = [];
  /** Полки или корабли клетки выбраны: касание местности — приказ им. Клетку просто смотрят — `false`. */
  let armed = false;
  /** Ответ клетки, ждущий выбора игрока. */
  let question: { at: Point; answer: Answer; foe?: Stranger } | null = null;
  /** Чужой флот, о котором карточка: до следующего выбора. */
  let stranger: Stranger | null = null;
  let started = false;
  /** Спрашиваем, точно ли распустить отряд. */
  let asking = false;
  /** Смелость, выбранная кораблям в порту: уйдёт с приказом плыть. */
  const berth = new Map<string, Courage>();
  /** Причина бледной кнопки в карточке плитки: на телефоне подсказки нет. */
  let said = '';

  const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });
  const own = (): Unit[] => civilians(seen).units.filter((u) => u.power === party.me);
  const unitOf = (id: string | null): Unit | undefined => own().find((u) => u.id === id);
  const queue = (): Unit[] => waiting(seen, party.draft, party.me).filter((u) => !resting.has(u.id));
  const idle = (unit: Unit): boolean => waiting(seen, party.draft, party.me).some((u) => u.id === unit.id);
  /** Где отряд на карте: с приказом — уже на новой клетке. */
  const cellOf = (unit: Unit): Point => placeOf(seen, draftMarks(seen, party.me, party.draft), unit);

  /** `move`: 'near' — сдвинуть карту, если отряда не видно, 'centre' — поставить его посередине. */
  function choose(unit: Unit | undefined, move: 'near' | 'centre' | null = 'near'): void {
    [chosen, question, said, asking, stranger] = [unit?.id ?? null, null, '', false, null];
    if (unit) armed = false;
    if (unit) picked = { x: cellOf(unit).x, y: cellOf(unit).y };
    // Г6: выбрали спящего — он проснулся и ждёт приказа; новый черновик сам перерисует карточку.
    const woke = unit && rouse(party.draft, unit);
    if (woke) actions.draft(woke);
    else render();
    if (unit && move) actions.focus(picked!.x, picked!.y, move === 'near');
  }
  /** Закрыть карточку: ни отряда, ни клетки. */
  const close = (): void => ((picked = null), (armed = false), choose(undefined));
  /** Кто на остановке ждёт: не спит, не оставлен стоять и без приказа. */
  const idleAt = (stop: Stop): string[] => waitingAt(stop, party.draft, new Set([...asleep, ...resting]));
  const waits = (stop: Stop): boolean => idleAt(stop).length > 0;
  /** Остановка, чьи полки или корабли сейчас в карточке. */
  function stopHere(): Stop | undefined {
    const cell = !chosen && armed && picked ? cellAt(seen.board, picked.x, picked.y) : undefined;
    if (!cell) return undefined;
    const here = forcesAt(seen, party.me, cell);
    const key = here.regiments.length && here.ships.length ? troops : here.ships.length ? 'ships' : 'regiments';
    return stops.find((s) => s.key === key && here[key].some(({ id }) => s.names.includes(id)));
  }
  /** Карточка — на полках или кораблях остановки. */
  function visit({ key, at }: Stop, move: 'near' | 'centre' = 'near'): void {
    [troops, picked, armed] = [key, at, true];
    choose(undefined);
    actions.focus(at.x, at.y, move === 'near');
  }
  /** Своя столица или свой город: у них карточка с плитками войск. */
  const ownTown = (id: number): boolean => seen.board.towns.some((t) => t.cell === id) && (seen.state.modules[POLITICS] as PoliticsState).owners[seen.board.cells[id]!.province] === party.me;
  const current = (): string | undefined => chosen ?? stopHere()?.id;
  type Move = Parameters<typeof visit>[1];
  /** Все, кому можно дать приказ, по видам, см. `rhythm.ts`: отряды, полки, корабли. */
  const everyone = (): { id: string; names: readonly string[]; go(move?: Move): void }[] =>
    inRhythm([...own().map((u) => ({ id: u.id, kind: u.kind, names: [u.id], go: (move?: Move) => choose(u, move) })), ...stops.map((s) => ({ id: s.id, kind: s.key === 'ships' ? 'fleet' : 'army', names: s.names, go: (move?: Move) => visit(s, move) }))], party.rhythm);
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
  /** Приказ отдан — очередь идёт к следующему. */
  function give(order: Order): void {
    const warn = warnOf(seen, order, party.draft);
    actions.draft(put(party.draft, order));
    onward();
    if (warn) actions.hint(warn);
  }
  /** К следующему ждущему; никого не осталось — выбор снимается, карта возвращается к столице. */
  const onward = (): void => (others() ? next() : (close(), actions.home()));

  /** Приказ полкам или кораблям отдан или отменён; `linger` — из книги: очередь ждёт, пока её закроют. Остановка с приказом — очередь идёт дальше. Приказ отменён или из книги, а на клетке карточки их больше нет — она идёт за ними. */
  function orderForces(draft: Draft, linger = false): void {
    question = null;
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
    if (!linger && given && stop && !waits(stop)) return others() ? nextAfter(stop.id) : onward();
    if (picked) actions.focus(picked.x, picked.y, true);
  }
  const force = forceCard({
    draft: orderForces,
    wake: (name) => actions.sleep(party.asleep.filter((id) => id !== name)),
    sleep: (name) => actions.sleep([...party.asleep, name]),
    // Плитка своего города: войска выбраны, касание карты — приказ им.
    choose: (key) => (([troops, armed, question, said] = [key, true, null, '']), render()),
    hire: actions.hire,
    say: (text) => ((said = text), render()),
    redraw: () => ((question = null), render()),
  });
  const rest = (names: readonly string[]): void => actions.rest([...party.resting, ...names]);
  /** Отмеченные спят, пока их не разбудят. Кто ещё ждёт на этой остановке, отмечен заново. */
  function stay(stop: Stop, names: readonly string[]): void {
    force.mark(stop.names);
    // Уснули все — спят и разбитые: оправятся и гарнизон не разбудят.
    const all = idleAt(stop).every((name) => names.includes(name));
    const broken = all && stop.key === 'regiments' ? here()?.regiments.list.filter(isBroken).map(({ id }) => id) ?? [] : [];
    actions.sleep([...new Set([...party.asleep, ...names, ...broken])]);
    if (!waits(stop)) onward();
  }

  /** Готовы: отмеченные стоят этот ход, а в новом снова ждут. */
  function done(stop: Stop, names: readonly string[]): void {
    force.mark(stop.names);
    if (names.some((name) => asleep.has(name))) actions.sleep(party.asleep.filter((name) => !names.includes(name)));
    rest(names);
    if (!waits(stop)) onward();
  }

  /** Кому кнопки панели: ждущие, а если выбрали спящих или готовых — они: их можно снова уложить или послать. */
  const handled = (stop: Stop): string[] => {
    const idle = idleAt(stop);
    return force.marked(party, idle.length ? idle : stop.names.filter((name) => !forceOrderOf(party.draft, stop.key, name)));
  };

  /** Войска клетки разделами: корабли, потом полки; свой город — и пустые разделы с «Нанять ›». */
  function troopRows({ x, y }: Point, town: { port: boolean } | undefined): HTMLElement[] {
    return [...force.rows(party, x, y, { armed, key: here()?.key ?? troops, town }), said ? line(said, 'note') : null].filter((n): n is HTMLElement => !!n);
  }

  /** Чьи войска в карточке: если на клетке и полки, и корабли — выбранный род. */
  function here(): { key: Key; regiments: Troops & { key: 'regiments' }; ships: Troops & { key: 'ships' } } | null {
    const cell = !chosen && armed && picked ? cellAt(seen.board, picked.x, picked.y) : undefined;
    if (!cell) return null;
    const { regiments, ships } = forcesAt(seen, party.me, cell, party.draft);
    if (!regiments.length && !ships.length) return null;
    return { key: ships.length && (!regiments.length || troops === 'ships') ? 'ships' : 'regiments', regiments: { key: 'regiments', list: regiments }, ships: { key: 'ships', list: ships } };
  }
  /** Кому пойдёт приказ с карты: отмеченные и ещё без приказа. */
  function going(): Troops | null {
    const all = here();
    if (!all) return null;
    const free = (key: Key, list: readonly { id: string }[]): Set<string> => new Set(force.marked(party, list.map(({ id }) => id).filter((id) => !forceOrderOf(party.draft, key, id))));
    // Разбитому приказа не дать: с ним движок отказал бы и целым.
    const names = free(all.key, all.key === 'ships' ? all.ships.list : all.regiments.list.filter((r) => !isBroken(r)));
    if (!names.size) return null;
    return all.key === 'ships' ? { key: 'ships', list: all.ships.list.filter(({ id }) => names.has(id)) } : { key: 'regiments', list: all.regiments.list.filter(({ id }) => names.has(id)) };
  }
  /** Куда можно нажать сейчас. Счёт по всем областям, поэтому ответ живёт, пока не сменились ход, черновик или выбор. */
  let known: { seen: unknown; key: string; hints: { areas: Hint[][]; signs: Hint[] } } | null = null;
  function reachOf(now: Troops): { areas: Hint[][]; signs: Hint[] } {
    const key = JSON.stringify([now.key, now.list.map(({ id }) => id), picked]);
    if (known?.seen !== seen || known.key !== key) known = { seen, key, hints: troopHints(seen, party.me, now, picked!) };
    return known.hints;
  }

  /** Полки или корабли остановки с этими именами. */
  function troopsOf(stop: Stop, names: readonly string[]): { id: string; kind: string }[] {
    const here = forcesAt(seen, party.me, cellAt(seen.board, stop.at.x, stop.at.y)!);
    return (stop.key === 'ships' ? here.ships : here.regiments).filter(({ id }) => names.includes(id));
  }
  const troopArt = (key: Key, kind: string): HTMLElement =>
    key === 'ships' ? figure('ships', kind, `ship:${SHIPS[kind as keyof typeof SHIPS].class}`) : figure('regiments', kind, `arm:${REGIMENTS[kind as keyof typeof REGIMENTS].arm}`);
  const troopName = (key: Key, kind: string): string => word(key === 'ships' ? 'ship' : 'regiment', kind);
  /** Свободный режим: кто ждёт приказа — фигурами в порядке ходов, кто спит или стоит — строкой. */
  function waiters(): Waiter[] {
    const list = ready();
    return everyone().filter(({ id }) => list.includes(id)).map(({ id, go }) => {
      const unit = unitOf(id);
      if (unit) return { id, art: figure('units', unit.kind), pen: unit.kind, name: unitName(unit.kind), count: 1, go: () => go('centre') };
      const stop = stops.find((s) => s.id === id)!;
      const troops = troopsOf(stop, idleAt(stop));
      return { id, art: troopArt(stop.key, troops[0]!.kind), pen: troops[0]!.kind, name: troopName(stop.key, troops[0]!.kind), count: troops.length, go: () => go('centre') };
    });
  }
  /** Окно «Детали» выбранных войск: открыто, пока они выбраны, и перерисовывается с карточкой. */
  let win: UnitWindow | null = null;
  /** Отметить или снять в книге. Спящий среди бодрых сперва просыпается: иначе он не пойдёт. */
  function tick(name: string): void {
    said = '';
    const now = going()?.list.map(({ id }) => id) ?? [];
    if (!now.includes(name) && asleep.has(name) && now.some((id) => !asleep.has(id))) {
      force.mark([name]);
      return actions.sleep(party.asleep.filter((id) => id !== name));
    }
    force.toggle(name);
    render();
  }
  const cross = (): HTMLElement => {
    const b = button('✕', close, 'sh-x x');
    b.title = b.ariaLabel = 'Закрыть';
    return b;
  };
  /** Панель выбранных войск. `still` — отмеченные, кто ждёт приказа, `left` — сколько ждут кроме них. */
  function panel(stop: Stop | undefined, still: readonly string[], left: number): HTMLElement {
    const all = here()!;
    const { key } = all;
    const power = new Map<string, number>([...all.ships.list.map((s) => [s.id, shipHealth(s).strength] as const), ...all.regiments.list.map((r) => [r.id, regimentHealth(r).strength] as const)]);
    const now = going();
    const list = now?.list ?? all[key].list;
    const kind = list[0]!.kind;
    const strength = Math.round(list.reduce((sum, { id }) => sum + power.get(id)!, 0) / list.length);
    const fleet = key === 'ships' ? (now?.key === 'ships' ? now.list : all.ships.list) : [];
    const levels = new Set(fleet.map((s) => courageOf(party.draft, s, berth)));
    const book = (): void => {
      win = unitWindow(key === 'ships' ? 'Флот' : 'Гарнизон', null, 'fb-win');
      said = '';
      document.body.append(win.root);
      render();
    };
    return troopPanel({
      art: troopArt(key, kind), title: key === 'ships' ? 'Флот' : 'Гарнизон',
      sure: asking && now ? { text: `Распустить${list.length > 1 ? ` всех отмеченных: ${list.length}` : ''}? Затраты не вернут`, yes: () => ((asking = false), actions.draft(disbandForce(party.draft, party.me, key, list.map(({ id }) => id)))), no: () => ((asking = false), render()) } : null,
      names: list.map((t) => troopName(key, t.kind)), all: all[key].list.length, strength, shut: cross(),
      buttons: [
        { name: 'tome', label: key === 'ships' ? 'Книга флота: каждый корабль, кто пойдёт' : 'Книга гарнизона: каждый полк, кто пойдёт', go: book },
        { name: 'disband', label: list.length > 1 ? `Распустить: ${list.length}` : 'Распустить', go: now ? () => ((asking = true), render()) : null },
        { name: 'next', label: left ? `Следующий, ждут приказа: ${left}` : 'Больше никто не ждёт', go: left ? next : null, count: left },
        { name: 'done', label: 'Готовы: стоят этот ход', go: stop && still.length ? () => done(stop, still) : null },
        { name: 'stay', label: still.length && still.every((name) => asleep.has(name)) ? 'Спать дальше' : 'Спать: обороняют место и не ждут приказа, пока не разбудят', go: stop && still.length ? () => stay(stop, still) : null },
      ],
      ...(fleet.length && { room: holdsText(fleet.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0)) }),
      ...(fleet.length && {
        courage: {
          now: levels.size === 1 ? [...levels][0]! : null,
          set: (next: Courage) => {
            // Порт один на всех: смелость берут все, кто там стоит, — добавленный стрелкой не разойдётся с остальными.
            for (const s of all.ships.list) if (s.at === undefined) berth.set(s.id, next);
            const draft = withCourage(seen, party.draft, party.me, fleet, next);
            play('tick');
            if (draft.length !== party.draft.length || draft.some((o, i) => o !== party.draft[i])) actions.draft(draft);
            else render();
          },
        },
      }),
    }, key === 'ships' ? 'корабли' : 'полки');
  }
  function waitBlock(call: HTMLElement | null): HTMLElement {
    const dozing = [
      ...sleeping(seen, party.draft, party.me).map((u) => unitName(u.kind)),
      ...stops.flatMap((s) => troopsOf(s, s.names.filter((name) => asleep.has(name) && !forceOrderOf(party.draft, s.key, name))).map((t) => troopName(s.key, t.kind))),
    ];
    const standing = [
      ...own().filter((u) => resting.has(u.id) && idle(u)).map((u) => unitName(u.kind)),
      ...stops.flatMap((s) => troopsOf(s, s.names.filter((name) => resting.has(name) && !asleep.has(name) && !forceOrderOf(party.draft, s.key, name))).map((t) => troopName(s.key, t.kind))),
    ];
    const wake = (): void => {
      if (party.asleep.length) actions.sleep([]);
      const roused = sleeping(seen, party.draft, party.me).reduce<Draft>((draft, u) => rouse(draft, u) ?? draft, party.draft);
      if (roused !== party.draft) actions.draft(roused);
    };
    return waitList(waiters(), dozing, standing, call, wake);
  }

  function body(): (HTMLElement | null)[] {
    const unit = unitOf(chosen);
    if (unit) {
      const { x, y } = cellOf(unit);
      const here = forcesAt(seen, party.me, cellAt(seen.board, x, y)!, party.draft);
      const panel = unitPanel(seen, unit, party.draft, others(), asking, {
        next,
        cancel: (u) => (actions.draft(drop(party.draft, u.id)), choose(u)),
        skip: resting.has(unit.id) ? null : () => (rest([unit.id]), onward()),
        sleep: () => give({ power: party.me, order: 'sleep', unit: unit.id }),
        disband: () => give({ power: party.me, order: 'disband', unit: unit.id }),
        ask: (on) => ((asking = on), render()),
        close,
        troops: here.regiments.length || here.ships.length ? { sign: icon(here.ships.length ? `ship:${SHIPS[here.ships[0]!.kind].class}` : `arm:${REGIMENTS[here.regiments[0]!.kind].arm}`), go: () => ((chosen = null), (troops = here.ships.length ? 'ships' : 'regiments'), (armed = true), (picked = { x, y }), (question = null), render()) } : null,
      });
      return [panel];
    }
    const [left, stop] = [others(), stopHere()];
    const still = stop ? handled(stop) : [];
    // Над списком войск: у большого флота он длиннее карточки.
    const calls = (): HTMLElement | null => (left || still.length ? el('div', { className: 'does' },
      still.length > 0 && brass('stay', 'Спать: не ждать приказа, пока не разбудят', () => stay(stop!, still)),
      left > 0 && brass('next', `Следующий, ждут приказа: ${left}`, next, left)) : null);
    const call = calls();
    // Выбраны свои войска: панель — о них, а не о клетке.
    if (armed && here()) return [panel(stop, still, left), ...force.rows(party, picked!.x, picked!.y, { armed, key: here()!.key, kinds: true }), said ? line(said, 'note') : null];
    // Клетка не выбрана: кто ждёт приказа и кто спит.
    if (!picked) return [waitBlock(call)];
    const foe = stranger && foreignFleet(seen, party.me, stranger);
    if (foe) return [waitBlock(null), el('div', { className: 'place' }, fleetHead(foe), call, cross()), ...fleetRows(foe)];
    const info = cellInfo(party.game, seen, party.me, picked.x, picked.y, party.draft);
    const faces = info.units.map((u) => {
      const b = button('', () => choose(u), 'tile');
      const state = sleeping(seen, party.draft, party.me).some((d) => d.id === u.id) ? 'спит' : idle(u) ? 'ждёт' : '';
      b.title = b.ariaLabel = `${unitName(u.kind)}${state ? `, ${state}` : ''}`;
      b.append(figure('units', u.kind), info.home && state ? el('small', { className: 'tstate', textContent: state }) : '');
      return b;
    });
    const shut = cross();
    const [title, ...about] = info.notes[0]!.split(' · ');
    const act: FactActions = { has: (kind) => own().some((u) => u.kind === kind), call: callKind, left: (good) => leftOf(seen, party.draft, party.me, good) };
    const { growth, carry } = info;
    // Выбраны свои войска — речь о них: сведения о клетке не нужны.
    const { home } = info;
    // В шапке города форт и порт уже есть, местность — в подписи.
    const plain = home ? [] : about;
    const head = home
      ? el('div', { className: 'about town' }, ...townHead(seen, party.me, party.draft, home, about.filter((part) => part !== 'порт' && !part.startsWith('форт'))))
      : el('div', { className: 'about' }, el('h3', { textContent: titled(title!) }), info.where && line(info.where, 'where'), !here() && info.gives && yieldRow(info.gives, actions.goTo, levelTail(growth)));
    // Под шапкой во всю ширину: что делать с клеткой и прочие сведения.
    const facts = here() && !home ? null : el('div', { className: 'cellfacts' },
      ...(growth ? growthRows(growth, act) : []),
      ...(carry ? carryRows(carry, growth?.good ?? null, growth ? growth.now : null, act) : []),
      plain.length > 0 && line(plain.join(' · ')),
      ...info.notes.slice(1).map((text) => line(text)));
    // Свой город: войска плитками всегда, отряды — подписью «ждёт» или «спит».
    const units = faces.length ? el('div', { className: 'tiles' }, ...faces) : null;
    const crew = home && units ? [el('div', { className: 'fsec' }, el('span', { textContent: 'Отряды в городе' }), el('small', { textContent: String(faces.length) })), units] : [units];
    return [waitBlock(null), el('div', { className: 'place' }, head, call, shut), facts, ...guardRows(foreignGuard(seen, party.me, picked.x, picked.y)), actions.realm(picked.x, picked.y), ...(home ? [...troopRows(picked, { port: home.capital }), ...crew] : [...crew, ...(armed ? troopRows(picked, undefined) : [])])];
  }

  function render(): void {
    const unit = unitOf(chosen);
    const hidden = hiddenCells(seen, party.me);
    const go = going();
    const reach = go && reachOf(go);
    const hints: Hint[] = unit ? (idle(unit) ? unitHints(seen, unit) : []) : reach ? [...reach.signs, ...reach.areas.flat().filter((h) => !reach.signs.some((p) => p.x === h.x && p.y === h.y))] : [];
    // Светится выбранный отряд, а без него — полки или флот, о которых говорит карточка.
    const { board } = seen;
    const key = here()?.key ?? null;
    const stop = key ? stopHere() : undefined;
    const spot = stop && stop.key === key && draftMarks(seen, party.me, party.draft).every((m) => m.names.every((name) => !stop.names.includes(name))) ? stop.at : picked;
    const chosenNow = unit ? { ...cellOf(unit), owner: party.me, kind: unit.kind } : key ? { ...spot!, owner: party.me, kind: key === 'ships' ? 'fleet' : 'army' } : null;
    const orders = draftMarks(seen, party.me, party.draft);
    // Куда плывут корабли — вся зона; пока выбирают — граница каждой зоны, до которой доплыть.
    const zones = [...(reach?.areas ?? []).map((cells) => ({ cells })), ...orders.filter((o) => o.sign === 'sail').flatMap((o) => byZone(seen, whole(seen, party.me, [o.to]))).map((cells) => ({ cells, goal: true }))];
    const sent = orders.filter((o) => o.key === 'ships' && hidden.has(cellAt(board, o.to.x, o.to.y)!.id)).map((o) => ({ ...o.to, owner: party.me, kind: 'fleet' }));
    // Выбран тот, кому приказ уже дан: показать, откуда он уходит.
    const past = !chosenNow ? [] : orders.filter((o) => (unit ? o.names.includes(unit.id) : o.key === key && o.to.x === chosenNow.x && o.to.y === chosenNow.y) && (o.from.x !== o.to.x || o.from.y !== o.to.y)).map((o) => o.from);
    const queued: Chosen[] = [...queue().map((u) => ({ ...cellOf(u), owner: party.me, kind: u.kind })), ...stops.filter(waits).map((s) => ({ ...s.at, owner: party.me, kind: s.key === 'ships' ? 'fleet' : 'army' }))];
    const idleNow = queued.filter((w) => !(chosenNow && w.x === chosenNow.x && w.y === chosenNow.y && w.kind === chosenNow.kind));
    // Спит остановка, где все спят и приказа никому нет: её фигура приглушена, как у спящего отряда.
    const napping = stops.filter((s) => s.names.every((name) => asleep.has(name) && !forceOrderOf(party.draft, s.key, name)));
    const dozing = [...dozers(seen, party.draft, party.me).map((u) => ({ ...cellOf(u), owner: party.me, kind: u.kind })), ...napping.map((s) => ({ ...s.at, owner: party.me, kind: s.key === 'ships' ? 'fleet' : 'army' }))];
    const war = warMode((seen.state.modules[DIPLOMACY] as DiplomacyState).wars, party.me, chosenNow?.kind, !unit && !!picked && cellAt(board, picked.x, picked.y)?.id === capitalOf(seen.state.modules[POLITICS] as PoliticsState, party.me));
    // Чужой флот в порту: речь о корабле, город под ним не выбран.
    const harboured = !!stranger && !!foreignFleet(seen, party.me, stranger)?.port;
    actions.mark({ war, past, waiting: idleNow, sleeping: dozing, chosen: chosenNow, tool: unit ? (idle(unit) ? unit.kind : null) : go ? (go.key === 'ships' ? 'fleet' : 'army') : null, picked: picked && !harboured ? `${picked.x},${picked.y}` : null, hints, aim, orders, barren: unit ? barrenFor(seen, unit).map(({ x, y }) => ({ x, y })) : [], zones, sent });
    // Говорить не о чем: на телефоне «Следующий» висит на карте, а не занимает под ней полосу.
    root.classList.toggle('lone', !picked && !chosen);
    fill(root, ...body());
    if (win && !(win.root.isConnected && key && picked)) (win.close(), (win = null));
    const book = win && here();
    if (book) win!.show(...forceBook({ party, seen, going: going()?.list.map(({ id }) => id) ?? [], draft: (next) => ((said = ''), orderForces(next, true)), toggle: tick, say: (text) => ((said = text), render()) }, book.key, book[book.key].list), said ? line(said, 'note') : null);
    actions.menu(question && tapMenu(seen, party.draft, party.me, question.at, question.answer, order, supply, question.foe ? facing(question.foe) : foretold(question.answer)));
    actions.waiting(ready().length);
  }

  /** Касание земли клетки, где стоит свой отряд, а не его фигуры: выбранный идёт туда же. Издали фигур нет, и такое касание выбирает отряд, если там не ждёт работа. */
  const onGround = ({ x, y, who, far }: Spot, hinted: boolean, answer: Answer | null): boolean => (hinted || (!far && !!answer?.acts.length)) && !(who && who.x === x && who.y === y);

  /** Что сделает касание клетки — значки у курсора. Решает так же, как `pick`, но ничего не меняет: пусто — касание выберет отряд или ничего не прикажет. */
  function aim({ x, y, ship, who, far }: Spot): string[] {
    const unit = unitOf(chosen);
    if (unit && idle(unit)) {
      const hinted = unitHints(seen, unit).some((h) => h.x === x && h.y === y);
      const body = who && !(who.kind !== 'army' && hinted) ? who : undefined;
      // На фигуре: свой отряд выбирается, а сам выбранный отвечает работой своей клетки.
      if (body) return body.x === cellOf(unit).x && body.y === cellOf(unit).y && body.kind === unit.kind ? aimOf(unitAnswer(seen, unit, body.x, body.y, party.draft)) : [];
      const units = own().filter((u) => cellOf(u).x === x && cellOf(u).y === y);
      const answer = unitAnswer(seen, unit, x, y, party.draft);
      return !units.length || units.includes(unit) || onGround({ x, y, who, far }, hinted, answer) ? aimOf(answer) : [];
    }
    const go = unit ? null : going();
    if (!go) return [];
    const same = (key: Key, at: Point): boolean => go.key === key && picked?.x === at.x && picked.y === at.y;
    if (ship && (ship.owner !== party.me || !same('ships', ship))) return ship.owner === party.me ? [] : aimOf(troopAnswer(seen, party.me, go, reachOf(go).areas.flat(), x, y, party.draft));
    if (who?.owner === party.me && who.kind === 'army' && !same('regiments', who)) return [];
    const at = ship ?? who ?? { x, y };
    return aimOf(troopAnswer(seen, party.me, go, reachOf(go).areas.flat(), at.x, at.y, party.draft));
  }

  /** Перед атакой: куда нападаем, чем кончится бой и кто там стоит. */
  function foretold({ fight }: Answer): HTMLElement[] {
    const go = going();
    return fight === undefined || !go ? [] : [el('p', { textContent: provinceName(seen, party.me, fight) }), ...forecastRow(party, fight, go.list.map(({ id }) => id))];
  }

  /** Свой флот у чужого: перед приказом — кто там стоит. */
  function facing(at: Stranger): HTMLElement[] {
    const foe = foreignFleet(seen, party.me, at);
    return foe ? [el('p', { textContent: `Флот: ${powerName(foe.owner)}` }), ...fleetRows(foe)] : [];
  }

  /** Приказ с карты или из меню у клетки. */
  const order = (what: Order): void => (what.unit ? give(what) : orderForces(putForce(party.draft, brave(what))));
  /** Щ24: приказ кораблям уходит с их смелостью; у кораблей разная — с той, что у первого. */
  function brave(what: Order): Order {
    const ship = here()?.ships.list.find(({ id }) => Array.isArray(what.ships) && (what.ships as string[]).includes(id));
    return ship ? braved(what, courageOf(party.draft, ship, berth)) : what;
  }
  /** Один приказ — сразу, выбор или отказ — меню у клетки. */
  function reply(answer: Answer, at: Point): void {
    // Нельзя — тихое «нет»; выбор у клетки — щелчок; приказ звучит сам, когда ляжет в черновик.
    if (!answer.acts.length || answer.blocked) play('nope');
    else if (answer.acts.length > 1 || answer.ask) play('tick');
    if (answer.acts.length === 1 && !answer.ask) return order(answer.acts[0]!.order);
    question = { at, answer };
    render();
  }

  /** Касание недостающего товара: «Хозяйство», «Рынок» или отряд, который даст сырьё. */
  function supply(source: Source): void {
    question = null;
    actions.menu(null);
    if (source === 'make' || source === 'buy') actions.supply(source);
    else callKind(source);
  }

  function callKind(kind: string): void {
    const list = own().filter((u) => u.kind === kind);
    const unit = list.find(idle) ?? list[0];
    if (unit) choose(unit, 'centre');
  }

  return {
    root,
    pick(x, y, touched, who, far) {
      const ship = touched?.owner === party.me ? touched : undefined;
      const unit = unitOf(chosen);
      const free = unit && idle(unit) ? unit : null;
      const go = going();
      const asked = question;
      question = null;
      // Атака: второе касание той же области — приказ.
      const sure = asked?.answer.fight;
      if (asked?.answer.acts.length && sure !== undefined && cellAt(seen.board, x, y)?.province === sure) return order(asked.answer.acts[0]!.order);
      // Меню открыто, и той же клетки коснулись снова — закрыть.
      if (asked && asked.at.x === x && asked.at.y === y) return render();
      const select = (key: Key, at: Point): void => {
        play('tick');
        [troops, picked, armed] = [key, { x: at.x, y: at.y }, true];
        choose(undefined);
      };
      const same = (key: Key, at: Point): boolean => go?.key === key && picked?.x === at.x && picked.y === at.y;
      if (ship && !same('ships', ship)) return select('ships', ship);
      // Чужой корабль: своему флоту — приказ, но сперва кто там стоит; иначе — карточка чужого флота.
      const foe = touched && !ship && !who && foreignFleet(seen, party.me, touched) ? touched : null;
      if (foe) {
        const answer = go?.key === 'ships' ? troopAnswer(seen, party.me, go, reachOf(go).areas.flat(), x, y, party.draft) : null;
        play('tick');
        if (answer?.acts.length) return ((question = { at: { x, y }, answer, foe }), render());
        [picked, armed] = [{ x: foe.x, y: foe.y }, false];
        choose(undefined);
        stranger = foe;
        return render();
      }
      const mine = who?.owner === party.me ? who : undefined;
      if (mine?.kind === 'army' && !same('regiments', mine)) return select('regiments', mine);
      // Клетка, где ждёт работа, важнее фигуры отряда над ней. Полк закрывает лишь край соседней и ей не уступает.
      const hinted = !!free && unitHints(seen, free).some((h) => h.x === x && h.y === y);
      const work = who && who.kind !== 'army' && hinted;
      const body = work ? undefined : who;
      if (body) ({ x, y } = body);
      if (ship) ({ x, y } = ship);
      const at = { x, y };
      const cell = cellAt(seen.board, x, y);
      const units = own().filter((u) => cellOf(u).x === x && cellOf(u).y === y);
      // Чужой полк или отряд: отряду с ним делать нечего, полку — атаковать его область.
      const answer = free ? (body && !mine ? null : unitAnswer(seen, free, x, y, party.draft)) : go ? troopAnswer(seen, party.me, go, reachOf(go).areas.flat(), x, y, party.draft) : null;
      // У полков и кораблей место приказа важнее фигуры отряда на нём: корабль идёт домой, даже если в столице стоит инженер. Так же решает и курсор (`aim`).
      if (go && answer?.acts.length) return reply(answer, at);
      // Город со своими войсками: касание — сам город с полками и кораблями, если отряду там делать нечего; отряд выбирают его плиткой в карточке.
      const garrison = !go && !answer?.acts.length && !!cell && stops.some((s) => s.at.x === x && s.at.y === y);
      if (garrison) {
        const { regiments } = forcesAt(seen, party.me, cell, party.draft);
        // Свой город: карточка с плитками, войска выбирает касание плитки — корабли в порту спят, пока их не тронут.
        [troops, picked, armed] = [regiments.length ? 'regiments' : 'ships', at, !ownTown(cell.id)];
        return choose(undefined);
      }
      // Двое одного вида стоят вместе: касание фигуры берёт второго.
      const kin = body && mine ? units.filter((u) => u.kind === body.kind) : [];
      const second = kin[(kin.findIndex((u) => u.id === chosen) + 1) % kin.length];
      if (second && second.id !== chosen) return (play('tick'), choose(second, null));
      const self = free && units.includes(free);
      // Земля клетки с работой — приказ, даже если там стоит свой отряд; его фигура — выбрать его.
      const ground = !body && onGround({ x, y, who, far }, hinted, answer);
      if (answer && (self || !units.length || go || ground)) return reply(answer, at);
      // Того же корабля или полка коснулись снова, а сказать нечего: выбор прежний.
      if (ship || (mine?.kind === 'army' && go)) return render();
      if (units.length) return (play('tick'), choose(units[(units.findIndex((u) => u.id === chosen) + 1) % units.length], null));
      if (answer) return reply(answer, at);
      // Войска выбирает и клетка, где карта их рисует: издали фигур не видно. Прочие клетки области — только сведения.
      const seat = !!cell && stops.some((s) => s.at.x === x && s.at.y === y) && !ownTown(cell.id);
      const sea = !!cell?.terrain?.water || !cell?.terrain;
      armed = seat || (sea && !!cell && forcesAt(seen, party.me, cell, party.draft).ships.length > 0) || draftMarks(seen, party.me, party.draft).some((m) => m.key !== 'unit' && m.to.x === x && m.to.y === y) || body?.kind === 'army';
      if (body?.kind === 'army') troops = 'regiments';
      picked = at;
      choose(undefined);
    },
    call: (kind) => callKind(kind),
    waiters,
    look(x, y) {
      [picked, armed] = [{ x, y }, false];
      choose(undefined);
      actions.focus(x, y);
    },
    show(now) {
      const turned = started && now.game !== party.game;
      const fresh = !started || turned;
      const born = turned ? newcomers(party.game, now.game, now.me) : new Set<string>();
      started = true;
      party = now;
      seen = seenOf(now);
      resting = new Set(now.resting);
      asleep = new Set(now.asleep);
      if (!fresh) return render();
      // Новый ход: первый ждущий уже выбран, как в оригинале; карта сразу на нём. Только что нанятый — раньше всех.
      stops = forceStops(now.game, now.me);
      [picked, armed, question] = [null, false, null];
      const list = ready();
      const able = everyone().filter(({ id }) => list.includes(id));
      const start = able.find(({ names }) => names.some((name) => born.has(name))) ?? able[0];
      if (start) start.go('centre');
      else choose(undefined);
    },
  };
}
