// civilians — строитель, инженер, старатель, путеец, купец и их работа на земле (К1–К8, Г1–Г32, Ж1–Ж5, Ж8–Ж10), форты (Г25–Г27), покупка отрядов (О1–О5) и земли (Й20–Й24).
//
// Ход: в фазе 0 модуль объявляет складу расход по принятым приказам; в фазе победы пропадают покупки в новых колониях и присоединённых странах; в сухопутной фазе форты теряют уровни (Ч21), столицы павших держав становятся городами с портом (Э5), столицы павших племён — улучшенными городами (Й55), форты свободных племён исчезают (Й12); в фазе гражданских
// пропадают покупки на земле, сменившей хозяина (lots.ts), отряды на потерянной земле гибнут или возвращаются (access.ts), оплаченные приказы исполняются, стройки продвигаются
// на ход (works.ts), появляются купленные отряды (hire.ts), последними открываются земли Нового Света (explore.ts).

import type { GameEvent } from '../../core/index.ts';
import type { CellId } from '../../board/index.ts';
import { DEPOSITS, NEW_WORLD_DEPOSITS, START_FORT, START_UNITS, UNIT_COST, type Ore } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import type { Battle, Captured } from '../army/api.ts';
import { POLITICS, capitalOf, cellsOf, fallenIn, ifPlaying, minorsOnMap, newWorld, ownerOf, startingPolitics, tribesOnMap, type PoliticsState } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { CIVILIANS, unitAt, type CiviliansState } from './api.ts';
import { evict } from './access.ts';
import { check, envOf } from './checks.ts';
import { explore } from './explore.ts';
import { checkHire, freePlaces, hires, newUnit } from './hire.ts';
import { buy, inherit, lapse } from './lots.ts';
import { forUnits, plan } from './plan.ts';
import { byWater, raise, settleMinor } from './start.ts';
import { advance, inspect } from './works.ts';

const claimId = (unit: string): string => `${CIVILIANS}:${unit}`;

function pickOre(kinds: readonly (readonly [Ore, number])[], roll: number): Ore {
  let left = roll * kinds.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [ore, weight] of kinds) if ((left -= weight) < 0) return ore;
  return kinds[kinds.length - 1]![0];
}

export const civilians = defineModule<CiviliansState>({
  id: CIVILIANS,

  init: ({ board, settings, rng }) => {
    const state: CiviliansState = { units: [], works: [], levels: {}, roads: [], rails: [], ports: [], towns: [], forts: {}, deposits: {}, surveys: {}, lots: {}, seen: {} };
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
      state.seen[power] = [];
      const capital = board.cells[capitalOf(politics, power)]!;
      const ring = capital.neighbors.filter((n) => ownerOf(board, politics, n) === power);
      raise(state, board, ring, false);
      const land = (id: CellId): boolean => !board.cells[id]!.terrain!.water && !unitAt(state, id, power);
      const places = [capital.id, ...ring, ...cellsOf(board, politics, power)];
      START_UNITS.forEach((kind) => {
        const cell = places.find(land);
        if (cell === undefined) throw new Error(`civilians: державе ${power} негде поставить отряд`);
        state.units.push(newUnit(state, power, kind, cell));
      });
    }
    for (const minor of minorsOnMap(settings)) settleMinor(state, board, politics, minor, tribesOnMap(settings).includes(minor));
    return state;
  },

  orders: ifPlaying({ move: check, improve: check, road: check, rail: check, port: check, town: check, fort: check, prospect: check, buy: check, sleep: check, wake: check, disband: check, hire: checkHire }),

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

    // Й44: покупки присоединённой державы — у новой. Й42: чужие покупки в новой колонии пропадают сразу: ни прибыли, ни защиты (Й17) они в этот ход уже не дают.
    victory: (ctx) => {
      if (!Object.keys(ctx.self.lots).length) return {};
      const state = structuredClone(ctx.self) as CiviliansState;
      inherit(state, ctx.events);
      return { state, events: lapse({ ...envOf(ctx, state, false), state }) };
    },

    // Ч21: в бою разбиты все пушки — форт теряет уровень. Э5: столица павшей державы — обычный город, порт в ней остаётся (П3).
    land: ({ self, board, settings, events, read }) => {
      const politics = read<PoliticsState>(POLITICS);
      const fallen = fallenIn(events);
      const tribes = tribesOnMap(settings);
      const lost = fallen.filter((c) => settings.powers.includes(c)).map((c) => capitalOf(politics, c));
      // Й58: взятый в Новом Свете город у воды — сразу порт: груз оттуда ждёт только трюмов.
      const overseas = newWorld(settings);
      const taken = events.filter((e) => e.type === 'politics/captured').map((e) => (e.data as Captured).province).filter((province) => overseas.has(province));
      const docks = taken.map((province) => board.provinces.get(province)!.town).filter((c): c is number => c !== null && !self.ports.includes(c) && !lost.includes(c) && byWater(board, c));
      const ports = [...self.ports, ...lost, ...docks].sort((a, b) => a - b);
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
      // Й12: свободное племя форта не держит — ни оставшегося от павшего хозяина, ни из партий, начатых до этого правила.
      const free = tribes.filter((tribe) => !(tribe in politics.colonies));
      const stale = board.towns.filter(({ cell }) => forts[cell] && free.includes(ownerOf(board, politics, cell) ?? '')).map(({ cell }) => cell);
      for (const cell of stale) delete forts[cell];
      // Й55: взятая столица племени — улучшенный город. Записи о ней в politics уже нет, место — с начала партии.
      const seats = fallen.filter((c) => tribes.includes(c)).map((c) => capitalOf(startingPolitics(board, settings), c)).filter((cell) => !self.towns.includes(cell));
      const towns = [...self.towns, ...seats].sort((a, b) => a - b);
      return out.length || lost.length || docks.length || stale.length || seats.length ? { state: { ...(self as CiviliansState), forts, ports, towns }, events: out } : {};
    },

    civilians: (ctx) => {
      const politics = ctx.read<PoliticsState>(POLITICS);
      const state = structuredClone(ctx.self) as CiviliansState;
      const events: GameEvent[] = [];
      const remove = (unit: string): void => {
        state.units = state.units.filter((u) => u.id !== unit);
        state.works = state.works.filter((w) => w.unit !== unit);
      };

      const env = { ...envOf(ctx, state, false), state };
      events.push(...lapse(env), ...evict(env, ctx.events));

      const { tasks, dropped } = plan(forUnits(ctx.orders), env);
      for (const task of tasks) {
        const unit = state.units.find((u) => u.id === task.unit.id)!;
        if (task.cost && !granted(ctx.events, claimId(unit.id))) {
          dropped.push({ order: task.order, reason: task.order.order === 'buy' ? 'не хватило денег' : 'не хватило материалов' });
          continue;
        }
        unit.asleep = task.order.order === 'sleep';
        // Г4, Г15: переход или работа на другой клетке — отряд сначала оказывается там.
        if (task.site !== unit.cell) {
          events.push({ type: 'civilians/moved', data: { unit: unit.id, power: unit.power, from: unit.cell, to: task.site } });
          unit.cell = task.site;
        }
        if (task.order.order === 'disband') {
          remove(unit.id);
          events.push({ type: 'civilians/disbanded', data: { unit: unit.id, power: unit.power } });
        } else if (task.order.order === 'buy') {
          events.push(buy(state, unit, task.cost!.money!));
        } else if (task.work) {
          const section = task.work.kind === 'road' || task.work.kind === 'rail';
          state.works.push({ unit: unit.id, power: unit.power, kind: task.work.kind, cell: unit.cell, to: section ? task.target : null, turnsLeft: task.work.turns });
        }
      }
      events.push(...advance(state, ctx.board, politics));
      events.push(...inspect(state, ctx.board, politics, ctx.settings.powers));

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
      events.push(...explore(state, ctx));
      for (const { order, reason } of dropped) events.push({ type: 'civilians/orderDropped', data: { order, reason } });
      return { state, events };
    },
  },
});
