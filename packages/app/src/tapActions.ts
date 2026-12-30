// Что даст касание местности тем, кто выбран: один приказ — сразу, несколько — выбор у клетки, ни одного — причина. DOM здесь нет, меню рисует `tapMenu.ts`.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { borders, cellAt, coastTouches, portZone, seaZones, type Cell } from '@imp/rules/board';
import type { Good } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { levelOf, type Unit } from '@imp/rules/modules/civilians';
import type { Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, ownerOf, rulerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { civilians } from './cellInfo.ts';
import { check, type Draft } from './draft.ts';
import { apart, attack, attackReach, blockade, landingReach, march, marchReach, mission, sail, sailReach, whole, type Point } from './forceOrders.ts';
import { plain } from './orderWords.ts';
import { provinceName } from './places.ts';
import { portSpots, shoreAt } from './portSpots.ts';
import { SHORT, needOf, type Lack } from './shortage.ts';
import { attackPrice } from './turnCosts.ts';
import { leftOf } from './economyLimits.ts';
import { roadAims, roadless } from './supply.ts';
import { shortFor, shortWhy, stuck } from './workShort.ts';
import { aimed, choices, specOf, targets, workAt } from './unitOrders.ts';
import { hiddenCells } from './unknown.ts';
import { word } from './words.ts';

export interface Act {
  /** Иконка листа или `sign:` — значок карты. */
  readonly sign: string;
  readonly label: string;
  readonly order: Order;
  /** Что это даст: одной фразой под названием. */
  readonly note?: string;
  /** Подъём уровня: какой будет и из скольких — точками, как в карточке клетки, вместо слов. */
  readonly level?: readonly [next: number, max: number];
}

/** Ответ клетки. Спросить надо, если приказов несколько, если `ask` или если есть только причина. */
export interface Answer {
  readonly acts: readonly Act[];
  readonly why?: string;
  readonly ask?: boolean;
  /** Область, на которую нападают: у клетки сперва её защита и шанс. */
  readonly fight?: number;
  /** Работа есть, но товар на неё уже взяли другие приказы хода: значок работы перечёркнут, касание говорит, чего нет. */
  readonly blocked?: string;
  /** Чего не хватает на эту работу и кто даст — кнопками в меню у клетки. */
  readonly need?: readonly Lack[];
}

/** Выбранные полки или корабли одного места: те, кому пойдёт приказ. */
export type Troops = { readonly key: 'regiments'; readonly list: readonly Regiment[] } | { readonly key: 'ships'; readonly list: readonly Ship[] };

/** Клетка, куда можно нажать; `sign` — что там будет, `dark` — она не открыта, `far` — работа там ничего не даст: товар не доедет, дорога не ведёт к товару; `goods` — к чему ведёт дорога инженера (карта их не рисует: такая дорога просто ярче). */
export interface Hint extends Point {
  readonly sign?: string;
  readonly dark?: boolean;
  readonly far?: boolean;
  readonly goods?: readonly Good[];
}

const politics = (seen: Game): PoliticsState => seen.state.modules[POLITICS] as PoliticsState;
const act = (sign: string, label: string, order: Order, note?: string): Act => ({ sign, label, order, ...(note && { note }) });
const reason = (order: Order, seen: Game): string => {
  const verdict = check(seen, order);
  return verdict.ok ? '' : plain(verdict.reason);
};

/** Что даёт клетка: товар или разведанная руда. */
const goodAt = (seen: Game, unit: Unit, cell: Cell): Good | null =>
  ((cell.terrain?.needsSurvey ? civilians(seen).surveys[unit.power]?.[cell.id] : cell.terrain?.resource) as Good | null | undefined) ?? null;

/** Значок работы на карте: у строителя и купца — товар клетки. */
export function signOf(seen: Game, unit: Unit, order: Order): string {
  if (order.order !== 'improve' && order.order !== 'buy') return order.order;
  // Приказ без клетки — работа там, где отряд стоит.
  const cell = typeof order.x === 'number' && typeof order.y === 'number' ? cellAt(seen.board, order.x, order.y) : seen.board.cells[unit.cell];
  return (cell && goodAt(seen, unit, cell)) || order.order;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
/** Работа в меню: картинка та же, что на карте. */
function workAct(seen: Game, unit: Unit, order: Order, label: string): Act {
  const cell = cellAt(seen.board, Number(order.x), Number(order.y))!;
  const good = goodAt(seen, unit, cell);
  const name = good && order.order === 'improve' ? `${word('good', good)} ${ROMAN[levelOf(civilians(seen), cell.id) + 1]}` : good && order.order === 'buy' ? `Купить: ${word('good', good)}` : label;
  const sign = signOf(seen, unit, order);
  const made = act(['road', 'rail', 'prospect'].includes(sign) ? `sign:${sign}` : sign, name, order);
  return good && order.order === 'improve' ? { ...made, level: [levelOf(civilians(seen), cell.id) + 1, cell.terrain!.maxLevel] } : made;
}

/** Касание клетки выбранным отрядом; `null` — отряду там делать нечего и сказать нечего. `draft` — приказы хода: на что товар уже взят. */
export function unitAnswer(seen: Game, unit: Unit, x: number, y: number, draft: Draft = []): Answer | null {
  const cell = cellAt(seen.board, x, y);
  if (!cell?.terrain || cell.terrain.water || hiddenCells(seen, unit.power).has(cell.id)) return null;
  const work = workAt(seen, unit, x, y);
  // Своя клетка: одна работа — сразу, как и на чужой; порт и форт вместе — выбор (Г21, Г22). Купец сперва называет цену.
  if (cell.id === unit.cell) {
    const here = choices(seen, unit).map((c) => (stuck(c.verdict) && shortFor(seen, draft, c.order) ? { ...c, verdict: { ok: false as const, reason: shortWhy(seen, draft, c.order) } } : c));
    const mineWork = work.verdict.ok && work.order.order !== 'move' && !shortFor(seen, draft, work.order);
    const acts = [...(mineWork ? [workAct(seen, unit, work.order, work.label)] : []), ...here.filter((c) => c.verdict.ok).map((c) => act(c.order.order, c.label, c.order))];
    const why = here.flatMap(({ label, verdict }) => (verdict.ok ? [] : [`${label}: ${plain(verdict.reason)}`])).join('. ');
    const short = acts.length ? undefined : here.find((c) => !c.verdict.ok && c.verdict.reason.startsWith('не хватает:'));
    return acts.length || why ? { acts, ask: unit.kind === 'merchant', ...(why && { why }), ...(short && { blocked: short.order.order, need: needOf(seen, draft, short.order) }) } : null;
  }
  // Товара на работу нет на складе или его уже взяли другие приказы хода: значок перечёркнут, касание говорит, чего нет и кто даст, а не ведёт отряд.
  const short = stuck(work.verdict) ? shortWhy(seen, draft, work.order) : '';
  if (short) return { acts: [], ask: true, why: short, blocked: workAct(seen, unit, work.order, work.label).sign, need: needOf(seen, draft, work.order) };
  // Покупка тратит казну разом: сперва цена.
  if (work.verdict.ok) return { acts: [workAct(seen, unit, work.order, work.label)], ask: work.order.order === 'buy' };
  const step = aimed(unit, 'move', x, y);
  const go = check(seen, step).ok ? [act('sign:move', 'Идти сюда', step)] : [];
  // Г21: берег, где инженер потом поставит порт, — переход с якорем; на порт нет материалов — идти можно, но сперва сказано, чего нет.
  const shore = go.length ? shoreAt(seen, unit, cell) : null;
  if (shore && !shore.short && !shortFor(seen, draft, shore.port)) return { acts: [act('port', 'Идти ставить порт', step)] };
  if (shore) return { acts: go, ask: true, why: `порт: ${shortWhy(seen, draft, shore.port)}`, blocked: 'port', need: needOf(seen, draft, shore.port) };
  // Инженер и путеец работают только рядом с собой: дальняя клетка — переход.
  if (go.length && (unit.kind === 'engineer' || unit.kind === 'railBuilder')) return { acts: go };
  const mine = ownerOf(seen.board, politics(seen), cell.id) === unit.power;
  return mine || go.length || unit.kind === 'merchant' || unit.kind === 'explorer' ? { acts: go, ask: true, why: plain(work.verdict.reason) } : null;
}

const ids = (list: readonly { id: string }[]): string[] => list.map(({ id }) => id);

/** Что корабли могут, не сходя с места. */
const staying = (seen: Game, me: PowerId, ships: readonly Ship[]): Act[] =>
  ships[0]?.at === undefined ? [] : [act('ship:battle', 'Дозор', mission(me, ids(ships), 'patrol'), 'ищет врагов в этом море'), act('sign:anchor', 'Стоянка', mission(me, ids(ships), 'anchor'), 'никого не трогает')].filter(({ order }) => check(seen, order).ok);

/** Щ20: порт врага на этой клетке, который корабли могут запереть. */
const siege = (seen: Game, me: PowerId, ships: readonly string[], cell: Point, name = 'порта'): Act[] =>
  [act('sign:blockade', `Блокада ${name}`, blockade(me, ships, cell), 'ловит грузы и суда порта')].filter(({ order }) => check(seen, order).ok);

/** Приказы, которые движок примет; ни один не годится — причина первого. */
function pickOk(seen: Game, acts: readonly Act[], tell: boolean): Answer | null {
  const open = acts.filter(({ order }) => check(seen, order).ok);
  if (open.length) return { acts: open };
  return tell && acts.length ? { acts: [], why: reason(acts[0]!.order, seen) } : null;
}

/** Касание клетки выбранными полками или кораблями; `hints` — ответ `troopHints`. */
export function troopAnswer(seen: Game, me: PowerId, troops: Troops, hints: readonly Hint[], x: number, y: number, draft: Draft = []): Answer | null {
  const { board } = seen;
  const cell = cellAt(board, x, y);
  if (!cell || !troops.list.length) return null;
  const dark = hiddenCells(seen, me);
  const names = ids(troops.list);
  const { zoneOf } = seaZones(board);
  if (troops.key === 'regiments') {
    if (dark.has(cell.id) || !cell.province || zoneOf.has(cell.id) || troops.list.every((r) => r.province === cell.province)) return null;
    const mine = rulerOf(politics(seen), cell.province) === me;
    const go = act('sign:march', 'Поход', march(me, names, cell.province));
    const fight = act('sign:attack', 'Атаковать', attack(me, names, cell.province));
    const answer = pickOk(seen, mine ? [go, fight] : [fight, go], mine || troops.list.some((r) => borders(board, r.province, cell.province)));
    // Ч29: казна уже роздана другим приказам — перечёркнутые сабли и сколько не хватает.
    const price = attackPrice(seen, me, troops.list);
    if (answer?.acts.includes(fight) && price > leftOf(seen, draft, me, 'money')) return { acts: [], ask: true, fight: cell.province, blocked: 'attack', why: `на атаку нужно ${price}, в казне свободно ${Math.max(0, leftOf(seen, draft, me, 'money'))}` };
    return answer?.acts.some((a) => a === fight) ? { ...answer, ask: true, fight: cell.province } : answer;
  }
  const at = troops.list[0]!.at;
  // Касание темноты — к ближней её клетке, куда можно войти: что под ней, игрок не знает.
  if (dark.has(cell.id)) {
    const to = hints.filter((h) => h.dark).sort((a, b) => apart(board, a, cell) - apart(board, b, cell))[0];
    return to ? { acts: [act('sign:sail', 'Плыть', sail(me, names, to))] } : null;
  }
  const zone = zoneOf.get(cell.id);
  if (zone !== undefined) {
    if (zone !== at) return pickOk(seen, [act('sign:sail', 'Плыть', sail(me, names, cell))], true);
    // Столица врага у этого моря: блокаду предлагает и вода, и корабль в порту — сам он в бой не идёт (Щ22), достать можно только его груз.
    const gates = Object.values(politics(seen).capitals).flatMap((id) => (id == null || dark.has(id) || portZone(board, id) !== zone ? [] : siege(seen, me, names, board.cells[id]!, `столицы: ${provinceName(seen, me, board.cells[id]!.province)}`)));
    const acts = [...staying(seen, me, troops.list), ...gates];
    return acts.length ? { acts, ask: true } : null;
  }
  if (at === undefined || !cell.province) return null;
  const home = board.cells[capitalOf(politics(seen), me) ?? -1]?.province === cell.province;
  const land = act('sign:landing', 'Высадка', mission(me, names, 'landing', cell.province), 'через ход отсюда ударят полки');
  return pickOk(seen, [...(home ? [act('sign:home', 'Домой', sail(me, names, 'home'))] : []), land, ...siege(seen, me, names, cell)], home || (rulerOf(politics(seen), cell.province) !== me && coastTouches(board, cell.province, at)));
}

/** Где отряду есть дело: соседние или дальние клетки, а у инженера и своя. */
export function unitHints(seen: Game, unit: Unit): Hint[] {
  const here = choices(seen, unit).find((c) => c.verdict.ok);
  const { x, y } = seen.board.cells[unit.cell]!;
  const orders = targets(seen, unit);
  const cellOf = (o: Order): number => cellAt(seen.board, Number(o.x), Number(o.y))!.id;
  const far = unit.kind === 'builder' ? roadless(seen, unit.power) : new Set<number>();
  // П5: дорога, что свяжет товар или ведёт к нему, — со значком товара; остальные бледные.
  const aims = unit.kind === 'engineer' ? roadAims(seen, unit.power, unit.cell, orders.filter((o) => o.order === 'road').map(cellOf)) : new Map<number, Good[]>();
  const hint = (o: Order): Hint => {
    const at = { x: Number(o.x), y: Number(o.y), sign: signOf(seen, unit, o) };
    if (o.order === 'improve' && far.has(cellOf(o))) return { ...at, far: true };
    if (o.order !== 'road' || !aims.size) return at;
    const goods = aims.get(cellOf(o));
    return goods ? { ...at, goods } : { ...at, far: true };
  };
  const near = [...orders.map(hint), ...blockedNear(seen, unit), ...stepsNear(seen, unit)];
  // Г21: дальние берега под порт — якорем, чтобы было видно, куда вести инженера.
  const shores = portSpots(seen, unit).map(({ step, short }) => ({ x: Number(step.x), y: Number(step.y), ...(short ? { sign: 'no:port', far: true } : { sign: 'port' }) }))
    .filter((o) => !near.some((h) => h.x === o.x && h.y === o.y));
  return [...near, ...shores, ...(here ? [{ x, y, sign: here.order.order }] : [])];
}

/** Г20: соседние клетки, где инженер или путеец работал бы, будь на складе товар, — бледный перечёркнутый значок: касание скажет, чего нет. */
function blockedNear(seen: Game, unit: Unit): Hint[] {
  if (unit.kind !== 'engineer' && unit.kind !== 'railBuilder') return [];
  const { cells } = seen.board;
  return cells[unit.cell]!.neighbors.map((id) => cells[id]!).filter((c) => c.terrain && !c.terrain.water).flatMap(({ x, y }) => {
    const work = workAt(seen, unit, x, y);
    return !work.verdict.ok && work.verdict.reason === SHORT ? [{ x, y, sign: `no:${signOf(seen, unit, work.order)}`, far: true }] : [];
  });
}

/** Соседние клетки, куда дорога или рельсы уже лежат: инженер и путеец туда просто идут, даже если там стоит свой отряд. */
function stepsNear(seen: Game, unit: Unit): Hint[] {
  if (unit.kind !== 'engineer' && unit.kind !== 'railBuilder') return [];
  const { cells } = seen.board;
  return cells[unit.cell]!.neighbors.map((id) => cells[id]!).flatMap(({ x, y }) => {
    const [only, ...more] = unitAnswer(seen, unit, x, y)?.acts ?? [];
    return only?.sign === 'sign:move' && !more.length ? [{ x, y, sign: 'move', far: true }] : [];
  });
}

/** Куда полкам или кораблям можно сейчас: области и зоны моря целиком, по списку на каждую, и значки того, что там будет. */
export function troopHints(seen: Game, me: PowerId, troops: Troops, spot: Point): { areas: Hint[][]; signs: Hint[] } {
  const { board } = seen;
  const dark = hiddenCells(seen, me);
  const goals: Hint[] = [];
  const signs: Hint[] = [];
  if (troops.key === 'regiments') {
    const fights = attackReach(seen, me, troops.list).open.map((p) => ({ ...p, sign: 'attack' }));
    goals.push(...marchReach(seen, me, troops.list).open, ...fights);
    signs.push(...fights);
  } else {
    goals.push(...sailReach(seen, me, troops.list).open);
    const at = troops.list[0]?.at;
    if (at !== undefined) {
      const landing = landingReach(seen, me, troops.list).open.map((p) => ({ ...p, sign: 'landing' }));
      const port = board.cells[capitalOf(politics(seen), me) ?? -1];
      const home = port && check(seen, sail(me, ids(troops.list), 'home')).ok ? [{ x: port.x, y: port.y, sign: 'home' }] : [];
      // Порт врага: на клетке города высадка и блокада вместе, выбор — у клетки.
      const ports = [...new Set([...Object.values(politics(seen).capitals), ...civilians(seen).ports])].flatMap((id) => (id == null || dark.has(id) ? [] : [board.cells[id]!]))
        .filter((c) => siege(seen, me, ids(troops.list), c).length).map(({ x, y }) => ({ x, y, sign: 'blockade' }));
      goals.push(...landing, ...home, ...ports);
      signs.push(...ports.filter((p) => !landing.some((l) => l.x === p.x && l.y === p.y)), ...landing.filter((l) => !home.some((h) => h.x === l.x && h.y === l.y)), ...home);
      // Своя зона — тоже место для касания: дозор или стоянка.
      if (staying(seen, me, troops.list).length) signs.push({ ...spot, sign: 'anchor' }), goals.push(spot);
    }
  }
  const { zoneOf } = seaZones(board);
  const areas = new Map<string, Hint[]>();
  for (const { x, y } of whole(seen, me, goals)) {
    const cell = cellAt(board, x, y)!;
    const key = zoneOf.has(cell.id) ? `z${zoneOf.get(cell.id)}` : `p${cell.province}`;
    areas.set(key, [...(areas.get(key) ?? []), { x, y, ...(dark.has(cell.id) && { dark: true }) }]);
  }
  return { areas: [...areas.values()], signs };
}

/** П5: строитель поднял клетку, с которой товар не доедет, — сказать после приказа. Дорогу к ней уже ведут в этот ход — молчим. */
export function warnOf(seen: Game, { order, power, x, y }: Order, draft: Draft): string | null {
  const cell = order === 'improve' && typeof x === 'number' && typeof y === 'number' ? cellAt(seen.board, x, y) : undefined;
  if (!cell || !roadless(seen, power).has(cell.id)) return null;
  return draft.some((o) => o.order === 'road' && o.x === x && o.y === y) ? null : 'Нет дороги: товар не доедет';
}

/** Значки ответа для курсора: что сделает нажатие. */
export const aimOf = (answer: Answer | null): string[] => {
  if (!answer) return [];
  if (!answer.acts.length && answer.blocked) return [`no:${answer.blocked.replace(/^sign:/, '')}`];
  return answer.acts.map(({ sign }) => sign.replace(/^sign:/, ''));
};

/** Цена и срок приказа из меню. */
export const costOf = (seen: Game, { order }: Act) => (order.unit ? specOf(seen, order) : null);
