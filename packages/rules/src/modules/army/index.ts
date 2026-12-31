// army — полки держав и малых стран (Ш1–Ш14, Э6, Э12), атаки и бой (Ч1–Ч29, Ю5).
//
// Фаза 0: просит у склада материалы на полки и улучшения и деньги на атаки, у industry — крестьян. Производство: полки
// павших стран остаются гарнизонами в её ничьих областях (Э6), оплаченные встают в столицу. Победа: гарнизоны присоединённых стран и полки присоединённых держав (Ы32) переходят державам. Суша: переходы, атаки.
// Фаза гражданских: полки держав едят то, что осталось после рабочих и кораблей.
//
// Настройки: modules.army = { start: ['bowmen'], extra: { spain: ['pikemen'] } } — полки на старте, в столице: `start` у каждой
// державы (Ь37; без настройки их нет), `extra` — у отдельных (Ъ30, Ъ31).
//
// Наём — enlist.ts, улучшение — upgrade.ts, роспуск — demob.ts, приказы полкам — march.ts, кому еда последним — ration.ts, плата за атаку — expense.ts, атаки через море — landing.ts, атаки хода — campaign.ts, один бой — battle.ts, гарнизоны стран — garrison.ts, еда — feed.ts.

import type { GameEvent, PowerId } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { REGIMENTS, type RegimentKind } from '../../content/index.ts';
import { defineModule, extras } from '../../engine/index.ts';
import type { Joined } from '../diplomacy/api.ts';
import { draft } from '../industry/api.ts';
import { eatenBy } from '../navy/api.ts';
import { POLITICS, UNITED, capitalOf, fallenIn, goneWhy, ifPlaying, minorsLeft, minorsOnMap, playing, startingPolitics, tribesOnMap, unitedIn, type Fallen, type Freed, type PoliticsState } from '../politics/api.ts';
import { STOCK, claim, granted, type StockState } from '../stock/api.ts';
import { ARMY, eatsLast, type ArmyState, type Battle, type Died, type Enlisted, type Fed, type GarrisonJoined, type Marched, type Regiment } from './api.ts';
import { campaign } from './campaign.ts';
import { paid, payAttacks } from './expense.ts';
import { embark } from './landing.ts';
import { checkEnlist, musters, newRegiment } from './enlist.ts';
import { checkDemob, demob } from './demob.ts';
import { feed } from './feed.ts';
import { checkRation, rations } from './ration.ts';
import { settleMinor, settlePower } from './garrison.ts';
import { joining, settleTribe, tendTribe } from './tribes.ts';
import { assign, checkAttack, checkMarch } from './march.ts';
import { checkUpgrade, payUpgrades, upgrade } from './upgrade.ts';

export interface ArmySettings {
  readonly start?: readonly RegimentKind[];
  readonly extra?: Readonly<Record<PowerId, readonly RegimentKind[]>>;
}

export const army = defineModule<ArmyState>({
  id: ARMY,

  init: ({ board, settings }) => {
    const politics = startingPolitics(board, settings);
    const state: ArmyState = { regiments: [] };
    for (const minor of minorsOnMap(settings)) if (!tribesOnMap(settings).includes(minor)) settleMinor(state.regiments as Regiment[], board, politics, minor);
    for (const tribe of tribesOnMap(settings)) state.regiments = settleTribe(state.regiments, board, politics, tribe);
    const start = (settings.modules[ARMY] as ArmySettings | undefined)?.start ?? [];
    for (const [power, kinds] of [...settings.powers.map((p) => [p, start] as const), ...extras<readonly RegimentKind[]>(settings, ARMY)]) settlePower(state.regiments as Regiment[], board, politics, power, kinds);
    return state;
  },

  orders: ifPlaying({ enlist: checkEnlist, march: checkMarch, attack: checkAttack, upgrade: checkUpgrade, demob: checkDemob, ration: checkRation }),

  phases: {
    orders: (ctx) => ({
      events: [
        ...musters(ctx.orders, ctx)
          .filter((m) => !m.short)
          .flatMap((m) => [claim(m.claim, m.order.power, REGIMENTS[m.kind].cost), draft(m.claim, m.order.power)]),
        ...rations(ctx.orders),
        ...payUpgrades(ctx.orders, ctx),
        ...payAttacks(ctx.orders, ctx),
      ],
    }),

    victory: ({ self, events, board, settings, read }) => {
      const out: GameEvent[] = [];
      let regiments = self.regiments as Regiment[];
      for (const event of events) {
        if (event.type !== 'diplomacy/joined') continue;
        const { power, minor } = event.data as Joined;
        const guards = regiments.filter((r) => r.owner === minor);
        const tribe = tribesOnMap(settings).includes(minor);
        const moved = (tribe ? joining(guards, board.cells[capitalOf(read<PoliticsState>(POLITICS), minor)]!.province) : guards);
        out.push({ type: 'army/joined', data: { power, minor, regiments: moved.map((r) => r.id) } satisfies GarrisonJoined });
        regiments = regiments.flatMap((r) => (r.owner === minor ? moved.filter((m) => m.id === r.id).map((m) => ({ ...m, owner: power })) : r));
      }
      return { state: { regiments }, events: out };
    },

    // Ш11: сначала переходы, потом атаки.
    land: (ctx) => {
      const events: GameEvent[] = [];
      let regiments = ctx.self.regiments as Regiment[];
      // Ы32: полки присоединённой державы уже чужие, её приказы отпадают.
      const united = unitedIn(ctx.events);
      const { marches, attacks, dropped } = assign(ctx.orders.filter((o) => !united.includes(o.power)));
      for (const order of ctx.orders) if (united.includes(order.power) && ['march', 'attack'].includes(order.order)) events.push({ type: 'army/orderDropped', data: { order, reason: UNITED } });
      for (const order of dropped) events.push({ type: 'army/orderDropped', data: { order, reason: 'полку уже отдан приказ' } });
      for (const { power, names, to } of marches) {
        const walking = regiments.filter((r) => names.includes(r.id));
        for (const from of new Set(walking.map((r) => r.province)))
          events.push({ type: 'army/marched', data: { power, regiments: walking.filter((r) => r.province === from).map((r) => r.id), from, to } satisfies Marched });
        regiments = regiments.map((r) => (names.includes(r.id) ? { ...r, province: to } : r));
      }
      // Ч29: не оплачена — полки остались и обороняются.
      const funded = attacks.filter((move) => paid(ctx.events, move));
      for (const move of attacks) if (!funded.includes(move)) events.push({ type: 'army/orderDropped', data: { order: move.order, reason: 'не хватило денег на атаку' } });
      const landed = embark(ctx, regiments, funded);
      const fought = campaign(ctx, landed.regiments, landed.attacks);
      return { state: { regiments: fought.regiments }, events: [...events, ...landed.events, ...fought.events] };
    },

    production: (ctx) => {
      const fallen = fallenIn(ctx.events);
      // Э6: полки павшей страны остаются в её ничьих областях под её именем, прочие исчезают. Й43: полки живого хозяина в павшей колонии гибнут.
      const nobodys = ctx.events.filter((e) => e.type === 'politics/fallen').flatMap((e) => (e.data as Fallen).provinces);
      const alive = ctx.self.regiments.filter((r) => !fallen.includes(r.owner) || nobodys.includes(r.province));
      const stranded = alive.filter((r) => !fallen.includes(r.owner) && nobodys.includes(r.province));
      const { regiments: better, events } = upgrade(alive.filter((r) => !stranded.includes(r)), ctx.orders, ctx); // Ш12
      const { regiments: kept, events: released } = demob(better, ctx.orders); // Ш15
      let regiments = kept;
      events.push(...released);
      events.unshift(...stranded.map((r) => ({ type: 'army/died', data: { power: r.owner, regiment: r.id, reason: 'некуда вернуться' } satisfies Died })));
      // Й44: хозяин пал — у освобождённого племени снова гарнизон Й15.
      for (const { data } of ctx.events.filter((e) => e.type === 'politics/freed')) regiments = settleTribe(regiments, ctx.board, ctx.read<PoliticsState>(POLITICS), (data as Freed).tribe, ctx.turn);
      const capital = (power: string): ProvinceId => ctx.board.cells[capitalOf(ctx.read<PoliticsState>(POLITICS), power)]!.province;
      for (const { order, kind, claim: id, short } of musters(ctx.orders, ctx)) {
        const { power } = order;
        const reason = goneWhy(ctx.events, power) ?? (short ? 'не хватает крестьян' : granted(ctx.events, id) ? null : 'не хватило материалов');
        if (reason) {
          events.push({ type: 'army/orderDropped', data: { order, reason } });
          continue;
        }
        const regiment = newRegiment(regiments, power, kind, capital(power));
        regiments.push(regiment);
        events.push({ type: 'army/enlisted', data: { power, regiment: regiment.id, kind } satisfies Enlisted });
      }
      return { state: { regiments }, events };
    },

    civilians: ({ self, board, settings, turn, events: before, read }) => {
      // Э12: в ход присоединения гарнизон не ест и не голодает.
      const joined = new Set(before.filter((e) => e.type === 'army/joined').flatMap((e) => (e.data as GarrisonJoined).regiments));
      const fought = new Set(before.filter((e) => e.type === 'army/battle').flatMap((e) => (e.data as Battle).losses.map((l) => l.regiment)));
      const fresh = new Set(before.filter((e) => e.type === 'army/enlisted').map((e) => (e.data as Enlisted).regiment));
      const eats = (r: Regiment, power: string): boolean => r.owner === power && !joined.has(r.id);
      const events: GameEvent[] = [];
      let regiments = self.regiments as Regiment[];
      for (const power of playing(board, settings, read<PoliticsState>(POLITICS))) { // Э7: гарнизон павшей державы не ест, как у малой страны (Ш7)
        const own = regiments.filter((r) => eats(r, power));
        if (!own.length) continue;
        // Щ6: полки едят то, что осталось после кораблей.
        const left: Record<string, number> = { ...read<StockState>(STOCK)[power]! };
        for (const [good, n] of Object.entries(eatenBy(before, power))) left[good] = left[good]! - n;
        const meal = feed(own, left, fought, eatsLast(before, power), fresh);
        if (Object.keys(meal.eaten).length) events.push(claim(`${ARMY}:food:${power}`, power, meal.eaten));
        events.push({ type: 'army/fed', data: { power, eaten: meal.eaten, hungry: meal.hungry } satisfies Fed });
        for (const regiment of meal.died) events.push({ type: 'army/died', data: { power, regiment, reason: 'голод' } satisfies Died });
        const after = new Map(meal.regiments.map((r) => [r.id, r]));
        regiments = regiments.flatMap((r) => (eats(r, power) ? (after.get(r.id) ?? []) : r));
      }
      // Й52–Й54: колония — уже войска хозяина, а павшее племя (Э6) не растёт.
      const politics = read<PoliticsState>(POLITICS);
      for (const tribe of tribesOnMap(settings).filter((t) => minorsLeft(settings, politics).includes(t) && !(t in politics.colonies))) regiments = tendTribe(regiments, board, politics, tribe, turn, fought);
      return { state: { regiments }, events };
    },
  },
});
