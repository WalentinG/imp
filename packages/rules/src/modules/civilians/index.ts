// civilians — строитель, инженер, старатель, путеец и их работа на земле (К1–К8, Г1–Г32, Ж1–Ж5, Ж8–Ж10), форты (Г25–Г27), покупка отрядов (О1–О5).
//
// Ход: в фазе 0 модуль объявляет складу расход по принятым приказам; в сухопутной фазе форты теряют уровни (Ч21), столицы павших держав становятся городами с портом (Э5); в фазе гражданских
// отряды на потерянной земле гибнут, оплаченные приказы исполняются, стройки продвигаются
// на ход, законченные вступают в силу, последними появляются купленные отряды.

import type { GameEvent } from '../../core/index.ts';
import type { CellId } from '../../board/index.ts';
import { DEPOSITS, NEW_WORLD_DEPOSITS, START_FORT, START_UNITS, UNIT_COST, type Ore } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import type { Battle } from '../army/api.ts';
import { POLITICS, capitalOf, cellsOf, fallenIn, ifPlaying, minorsOnMap, newWorld, ownerOf, startingPolitics, type PoliticsState } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { CIVILIANS, fortOf, levelOf, unitAt, type CiviliansState, type Work } from './api.ts';
import { check, envOf, forUnits, plan } from './checks.ts';
import { checkHire, freePlaces, hires, newUnit } from './hire.ts';
import { raise, settleMinor } from './start.ts';

const claimId = (unit: string): string => `${CIVILIANS}:${unit}`;

/** Кладёт участок в список: меньший номер клетки первым, список по порядку. */
function lay(sections: [CellId, CellId][], a: CellId, b: CellId): void {
  sections.push(a < b ? [a, b] : [b, a]);
  sections.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

function pickOre(kinds: readonly (readonly [Ore, number])[], roll: number): Ore {
  let left = roll * kinds.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [ore, weight] of kinds) if ((left -= weight) < 0) return ore;
  return kinds[kinds.length - 1]![0];
}

export const civilians = defineModule<CiviliansState>({
  id: CIVILIANS,

  init: ({ board, settings, rng }) => {
    const state: CiviliansState = { units: [], works: [], levels: {}, roads: [], rails: [], ports: [], towns: [], forts: {}, deposits: {}, surveys: {} };
    // Г25, Й12: у городов Нового Света фортов нет.
    const overseas = newWorld(settings);
    for (const { cell, province } of board.towns) if (!overseas.has(province)) state.forts[cell] = START_FORT;

    // К6, Й4: месторождения по всей карте, от номера партии.
    for (const cell of board.cells) {
      const table = (overseas.has(cell.province) ? NEW_WORLD_DEPOSITS : DEPOSITS)[cell.code];
      if (!table) continue;
      const lies = rng.float() < table.chance;
      const roll = rng.float();
      if (lies) state.deposits[cell.id] = pickOre(table.kinds, roll);
    }

    // К8 и Г1: клетки вокруг столицы уже с постройкой; первый отряд в столице, остальные рядом.
    const politics = startingPolitics(board, settings);
    for (const power of settings.powers) {
      state.surveys[power] = {};
      const capital = board.cells[capitalOf(politics, power)]!;
      const ring = capital.neighbors.filter((n) => ownerOf(board, politics, n) === power);
      raise(state, board, ring, false);
      const land = (id: CellId): boolean => !board.cells[id]!.terrain!.water && !unitAt(state, id);
      const places = [capital.id, ...ring, ...cellsOf(board, politics, power)];
      START_UNITS.forEach((kind) => {
        const cell = places.find(land);
        if (cell === undefined) throw new Error(`civilians: державе ${power} негде поставить отряд`);
        state.units.push(newUnit(state, power, kind, cell));
      });
    }
    for (const minor of minorsOnMap(settings)) settleMinor(state, board, politics, minor);
    return state;
  },

  orders: ifPlaying({ move: check, improve: check, road: check, rail: check, port: check, town: check, fort: check, prospect: check, sleep: check, disband: check, hire: checkHire }),

  phases: {
    orders: (ctx) => {
      const { tasks } = plan(forUnits(ctx.orders), envOf(ctx, ctx.self, false));
      const bought = hires(ctx.orders, ctx.board, ctx.read<PoliticsState>(POLITICS), ctx.self);
      return {
        events: [
          ...tasks.flatMap((t) => (t.cost ? [claim(claimId(t.unit.id), t.unit.power, t.cost)] : [])),
          ...bought.filter((h) => !h.crowded).map((h) => claim(h.claim, h.order.power, UNIT_COST)),
        ],
      };
    },

    // Ч21: в бою разбиты все пушки — форт теряет уровень. Э5: столица павшей державы — обычный город, порт в ней остаётся (П3).
    land: ({ self, board, settings, events, read }) => {
      const lost = fallenIn(events).filter((c) => settings.powers.includes(c)).map((c) => capitalOf(read<PoliticsState>(POLITICS), c));
      const ports = [...self.ports, ...lost].sort((a, b) => a - b);
      const forts = { ...self.forts };
      const out: GameEvent[] = [];
      for (const { type, data } of events) {
        if (type !== 'army/battle') continue;
        const { province, fort } = data as Battle;
        if (fort.to === fort.from) continue;
        const cell = board.provinces.get(province)!.town!;
        if (fort.to) forts[cell] = fort.to;
        else delete forts[cell];
        out.push({ type: 'civilians/fortBroken', data: { province, cell, level: fort.to } });
      }
      return out.length || lost.length ? { state: { ...(self as CiviliansState), forts, ports }, events: out } : {};
    },

    civilians: (ctx) => {
      const politics = ctx.read<PoliticsState>(POLITICS);
      const state = structuredClone(ctx.self) as CiviliansState;
      const events: GameEvent[] = [];
      const remove = (unit: string): void => {
        state.units = state.units.filter((u) => u.id !== unit);
        state.works = state.works.filter((w) => w.unit !== unit);
      };

      // Г5: область захвачена — гражданские в ней погибают.
      for (const unit of [...state.units])
        if (ownerOf(ctx.board, politics, unit.cell) !== unit.power) {
          remove(unit.id);
          events.push({ type: 'civilians/died', data: { unit: unit.id, power: unit.power, cell: unit.cell } });
        }

      const { tasks, dropped } = plan(forUnits(ctx.orders), envOf(ctx, state, false));
      for (const task of tasks) {
        const unit = state.units.find((u) => u.id === task.unit.id)!;
        if (task.cost && !granted(ctx.events, claimId(unit.id))) {
          dropped.push({ order: task.order, reason: 'не хватило материалов' });
          continue;
        }
        unit.asleep = task.order.order === 'sleep';
        if (task.order.order === 'disband') {
          remove(unit.id);
          events.push({ type: 'civilians/disbanded', data: { unit: unit.id, power: unit.power } });
        } else if (task.order.order === 'move') {
          events.push({ type: 'civilians/moved', data: { unit: unit.id, power: unit.power, from: unit.cell, to: task.target } });
          unit.cell = task.target!;
        } else if (task.work) {
          const section = task.work.kind === 'road' || task.work.kind === 'rail';
          state.works.push({ unit: unit.id, power: unit.power, kind: task.work.kind, cell: unit.cell, to: section ? task.target : null, turnsLeft: task.work.turns });
        }
      }
      // Стройки продвигаются на ход; законченные вступают в силу.
      const going: Work[] = [];
      for (const work of state.works) {
        if (work.turnsLeft > 1) {
          going.push({ ...work, turnsLeft: work.turnsLeft - 1 });
          continue;
        }
        const { power, cell } = work;
        if (work.kind === 'level') {
          state.levels[cell] = levelOf(state, cell) + 1;
          events.push({ type: 'civilians/improved', data: { power, cell, level: state.levels[cell] } });
        } else if (work.kind === 'road') {
          lay(state.roads, cell, work.to!);
          events.push({ type: 'civilians/roadBuilt', data: { power, from: cell, to: work.to } });
        } else if (work.kind === 'rail') {
          const to = work.to!;
          lay(state.rails, cell, to);
          events.push({ type: 'civilians/railBuilt', data: { power, from: cell, to } });
          // Ж5: путеец идёт на дальний конец участка, если там никого нет; на захваченную землю не идёт (Э2).
          if (!unitAt(state, to) && ownerOf(ctx.board, politics, to) === power) {
            state.units.find((u) => u.id === work.unit)!.cell = to;
            events.push({ type: 'civilians/moved', data: { unit: work.unit, power, from: cell, to } });
          }
        } else if (work.kind === 'port') {
          state.ports = [...state.ports, cell].sort((a, b) => a - b);
          events.push({ type: 'civilians/portBuilt', data: { power, cell } });
        } else if (work.kind === 'town') {
          state.towns = [...state.towns, cell].sort((a, b) => a - b);
          events.push({ type: 'civilians/townUpgraded', data: { power, cell } });
        } else if (work.kind === 'fort') {
          state.forts[cell] = fortOf(state, cell) + 1;
          events.push({ type: 'civilians/fortBuilt', data: { power, province: ctx.board.cells[cell]!.province, cell, level: state.forts[cell] } });
        } else {
          const found = state.deposits[cell] ?? null;
          (state.surveys[power] ??= {})[cell] = found;
          events.push({ type: 'civilians/surveyed', data: { power, cell, found } });
        }
      }
      state.works = going;

      // О3, О4: купленные отряды встают после всех переходов этого хода.
      for (const hire of hires(ctx.orders, ctx.board, politics, ctx.self)) {
        const { order, kind } = hire;
        const { power } = order;
        const cell = freePlaces(ctx.board, politics, state, power)[0];
        if (hire.crowded || cell === undefined) dropped.push({ order, reason: 'нет свободной своей клетки' });
        else if (!granted(ctx.events, hire.claim)) dropped.push({ order, reason: 'не хватило денег или бумаги' });
        else {
          const unit = newUnit(state, power, kind, cell);
          state.units.push(unit);
          events.push({ type: 'civilians/hired', data: { unit: unit.id, power, kind, cell } });
        }
      }
      for (const { order, reason } of dropped) events.push({ type: 'civilians/orderDropped', data: { order, reason } });
      return { state, events };
    },
  },
});
