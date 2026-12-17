// Вторые строитель и инженер (Ъ46): за морем поднимают клетки, ведут дороги от портов, ставят порты и форты — и на купленной земле, и на захваченной.
import type { Game, Order, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { FOODS, LEVEL_WORK, NO_PORT_TERRAIN, PORT_WORK, RICHES, UNIT_COST, isRich, type Good, type UnitKind } from '@imp/rules/content';
import { levelOf, lotOf, unitAt, type Unit } from '@imp/rules/modules/civilians';
import { cellsOf } from '@imp/rules/modules/politics';
import { levelCap } from '@imp/rules/modules/technology';
import { PURSE, abroad, estatesOf, hosts, idle, spot, type Estate } from './estates.ts';
import { fortify } from './forts.ts';
import { RAW } from './haul.ts';
import { hidden } from './overseas.ts';
import { civ, linksOf, outlands, pol, shelf, spend, tec } from './parts.ts';
import { goodAt } from './prospect.ts';
import { lay, section } from './routes.ts';
import { spares, worksCost } from './works.ts';

/** Что стоит везти с захваченной земли, кроме богатств. */
const CARGO: readonly Good[] = [...FOODS, ...RAW];
const worth = (good: Good): number => (isRich(good) ? RICHES[good] : 0);

/** Клетки захваченных областей, груз которых нужен державе. */
function conquests(game: Game, power: PowerId): Estate[] {
  const out = new Set(outlands(game, power));
  if (!out.size) return [];
  return [...linksOf(game, power)].flatMap(([cell, { water }]): Estate[] => {
    const good = out.has(game.board.cells[cell]!.province) ? goodAt(game, power, cell) : null;
    return good && (isRich(good) || CARGO.includes(good)) ? [{ cell, good, water }] : [];
  });
}

/** Строитель поднимает сперва богатства — низкое раньше высокого, дорогое раньше дешёвого, — потом еду и сырьё. */
function raise(game: Game, power: PowerId, unit: Unit, own: readonly Estate[]): Order[] {
  const wish = own
    .map((e) => ({ ...e, level: levelOf(civ(game), e.cell) }))
    .filter(({ cell, good, water, level }) => level < Math.min(water, game.board.cells[cell]!.terrain!.maxLevel, levelCap(tec(game), power, good)) && !civ(game).works.some((w) => w.cell === cell && w.kind !== 'survey') && (cell === unit.cell || !unitAt(civ(game), cell, power)))
    .sort((a, b) => Number(isRich(b.good)) - Number(isRich(a.good)) || a.level - b.level || worth(b.good) - worth(a.good) || CARGO.indexOf(a.good) - CARGO.indexOf(b.good) || a.cell - b.cell)[0];
  if (!wish) return [];
  if (wish.cell !== unit.cell) return [{ power, order: 'move', unit: unit.id, ...spot(game, wish.cell) }];
  return spares(game, power, null, LEVEL_WORK[wish.level + 1]!.cost) ? [{ power, order: 'improve', unit: unit.id }] : [];
}

/** Порт, когда дорогу вести неоткуда: у моря, где рядом больше нужных клеток — он сам возит всё, что вокруг. */
function harbour(game: Game, power: PowerId, unit: Unit, area: ReadonlySet<CellId>, dry: ReadonlySet<CellId>): Order[] {
  const { cells } = game.board;
  const gain = (c: CellId): number => [c, ...cells[c]!.neighbors].filter((n) => dry.has(n)).length;
  const site = [...area].filter((c) => !NO_PORT_TERRAIN.includes(cells[c]!.code) && !cells[c]!.terrain!.water && (cells[c]!.river || cells[c]!.neighbors.some((n) => cells[n]!.terrain!.water)) && gain(c) > 0 && (c === unit.cell || !unitAt(civ(game), c, power)))
    .sort((a, b) => gain(b) - gain(a) || a - b)[0];
  if (site === undefined || civ(game).works.some((w) => w.cell === site && w.kind !== 'survey')) return [];
  if (site !== unit.cell) return [{ power, order: 'move', unit: unit.id, ...spot(game, site) }];
  return spares(game, power, null, PORT_WORK.cost) ? [{ power, order: 'port', unit: unit.id }] : [];
}

/** Инженер связывает с портом клетки без пути: сперва те, где богатства. */
function connect(game: Game, power: PowerId, unit: Unit, own: readonly Estate[]): Order[] {
  const closed = hidden(game, power);
  const out = new Set(outlands(game, power));
  const lands = [
    ...hosts(game, power).map((tribe) => cellsOf(game.board, pol(game), tribe).filter((c) => !closed.has(c))),
    cellsOf(game.board, pol(game), power).filter((c) => out.has(game.board.cells[c]!.province)),
  ].filter((cells) => cells.length);
  for (const rich of [true, false]) {
    const dry = new Set(own.filter(({ water, good }) => !water && isRich(good) === rich).map(({ cell }) => cell));
    if (!dry.size) continue;
    for (const cells of lands) {
      const area = new Set(cells);
      const next = section(game, civ(game).ports.filter((p) => area.has(p)), area, (c) => dry.has(c) && area.has(c));
      if (next) return lay(game, power, unit, next);
      // На чужой земле бот портов не ставит: там он держит только купленные клетки.
      const orders = out.has(game.board.cells[cells[0]!]!.province) ? harbour(game, power, unit, area, dry) : [];
      if (orders.length) return orders;
    }
  }
  return [];
}

/** Кто работает за морем: второй, а пока на него нет денег — первый, но только ради богатств: они и дадут эти деньги. */
function hand(game: Game, power: PowerId, kind: UnitKind): { unit: Unit | undefined; lent: boolean } {
  const second = abroad(game, power, kind);
  const lent = !second.length && shelf(game, power).money < PURSE + UNIT_COST.money!;
  return { unit: (lent ? civ(game).units.filter((u) => u.id === `${power}-${kind}-1`) : second).find((u) => idle(game, u)), lent };
}

/** Ъ46: дела вторых строителя и инженера. Инженер сперва ставит первый форт в захваченных областях, потом ведёт дороги, потом поднимает форты. `game` — партия с остатком склада после дел дома. */
export function develop(game: Game, power: PowerId): Order[] {
  const own = [...estatesOf(game, power).filter(({ cell }) => lotOf(civ(game), cell) === power), ...conquests(game, power)];
  if (!own.length) return [];
  const riches = own.filter(({ good }) => isRich(good));
  const { unit: builder, lent } = hand(game, power, 'builder');
  const raised = builder ? raise(game, power, builder, lent ? riches : own) : [];
  const { unit: engineer, lent: borrowed } = hand(game, power, 'engineer');
  if (!engineer) return raised;
  const left = spend(game, power, worksCost(game, raised));
  if (borrowed) return [...raised, ...connect(left, power, engineer, riches)];
  for (const orders of [() => fortify(left, power, engineer, 'first'), () => connect(left, power, engineer, own), () => fortify(left, power, engineer, 'abroad')]) {
    const done = orders();
    if (done.length) return [...raised, ...done];
  }
  return raised;
}
