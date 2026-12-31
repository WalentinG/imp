// navy — корабли держав (Щ1, Щ2) и их трюмы (Щ12). У малых стран кораблей нет.
//
// Фаза 0: объявляет трюмы державы на ход, `transport` и `trade` берут их из события `navy/holds`; просит материалы и крестьян на корабли.
// Фаза `naval`: переходы и задания (voyage.ts), встречи (meet.ts) и бои (clash.ts), перехват (intercept.ts, prey.ts), места для десанта (landing.ts). Производство: корабли павших исчезают, оплаченные встают дома. Фаза гражданских: корабли едят и чинятся.
// Постройка — build.ts, еда — feed.ts.
// Модуль стоит первым в `MODULES`: корабли оплачиваются и едят раньше полков.
//
// Настройки: modules.navy = { start: ['carrack', 'carrack'], extra: { england: ['carrack'] } } — корабли каждой
// державы на старте и корабли отдельных держав сверх них (Ъ31).

import type { GameEvent, PowerId } from '../../core/index.ts';
import { SHIPS, START_SHIPS, isShip, type ShipKind } from '../../content/index.ts';
import { defineModule, extras } from '../../engine/index.ts';
import { ARMY, eatsLast, type ArmyState, type GarrisonJoined } from '../army/api.ts';
import { draft } from '../industry/api.ts';
import { POLITICS, UNITED, fallenIn, goneWhy, ifPlaying, playing, unitedIn, type PoliticsState } from '../politics/api.ts';
import { STOCK, claim, granted, type StockState } from '../stock/api.ts';
import { NAVY, holdsOf, type Battle, type Built, type Evaded, type Fed, type Hit, type Holds, type Lost, type NavyState, type Raided, type Refitted, type Ship } from './api.ts';
import { checkBuild, layings } from './build.ts';
import { feed } from './feed.ts';
import { intercept } from './intercept.ts';
import { checkRefit, refitCost, refits, refitted } from './refit.ts';
import { checkMission, checkSail } from './sail.ts';
import { checkScrap, scrap } from './scrap.ts';
import { newShip } from './ships.ts';
import { landings } from './landing.ts';
import { meetings } from './meet.ts';
import { arrive, lapse, leavers, voyage } from './voyage.ts';

export interface NavySettings {
  readonly start?: readonly ShipKind[];
  readonly extra?: Readonly<Record<PowerId, readonly ShipKind[]>>;
}

export const navy = defineModule<NavyState>({
  id: NAVY,

  init: ({ settings }) => {
    const start = (settings.modules[NAVY] as NavySettings | undefined)?.start ?? START_SHIPS;
    const fleets = [...settings.powers.map((p) => [p, start] as const), ...extras<readonly ShipKind[]>(settings, NAVY)];
    const ships: Ship[] = [];
    for (const [power, kinds] of fleets)
      for (const kind of kinds) {
        if (!isShip(kind)) throw new Error(`navy: нет корабля ${String(kind)}`);
        ships.push(newShip(ships, power, kind));
      }
    return { ships };
  },

  orders: ifPlaying({ build: checkBuild, refit: checkRefit, sail: checkSail, mission: checkMission, scrap: checkScrap }),

  phases: {
    orders: (ctx) => ({
      events: [
        ...playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS)).map((power): GameEvent => ({ type: 'navy/holds', data: { power, holds: holdsOf(ctx.self, power, leavers(ctx.orders, ctx.self.ships)) } satisfies Holds })),
        ...layings(ctx.orders, ctx)
          .filter((l) => !l.short)
          .flatMap((l) => [claim(l.claim, l.order.power, SHIPS[l.kind].cost), draft(l.claim, l.order.power)]),
        ...refits(ctx.orders)
          .filter((r) => !r.clash)
          .map((r) => claim(r.claim, r.order.power, refitCost(r.kind, r.ships.length))),
      ],
    }),

    // Щ18–Щ22: переходы и задания; Щ23–Щ33: встречи и бои; Щ34–Щ41: перехват; Щ42–Щ46: высадки; в конце идущие домой входят в порт, кроме побитых у входа (Щ33).
    naval: (all) => {
      // Ы32: корабли присоединённой державы исчезают до встреч, приказы им отпадают.
      const united = unitedIn(all.events);
      const ctx = { ...all, self: { ships: all.self.ships.filter((s) => !united.includes(s.owner)) }, orders: all.orders.filter((o) => !united.includes(o.power)) };
      const lost = all.orders.filter((o) => united.includes(o.power) && ['sail', 'mission'].includes(o.order)).map((order): GameEvent => ({ type: 'navy/orderDropped', data: { order, reason: UNITED } }));
      const { ships, events, entering, left } = voyage(ctx);
      const fought = meetings(ctx, ships, new Set([...entering, ...left]));
      const caught = intercept(ctx, fought.ships, ships.filter((s) => s.at === undefined), fought.events);
      return { state: { ships: arrive(caught.ships, new Set([...entering].filter((id) => !fought.fled.has(id)))) }, events: [...lost, ...events, ...fought.events, ...caught.events, ...landings(ctx.self.ships, ships, fought.ships, fought.events)] };
    },

    production: (ctx) => {
      const fallen = fallenIn(ctx.events);
      const ships = ctx.self.ships.filter((s) => !fallen.includes(s.owner)) as Ship[]; // Щ11
      const events: GameEvent[] = [];
      for (const { order, kind, claim: id, short } of layings(ctx.orders, ctx)) {
        const { power } = order;
        const reason = goneWhy(ctx.events, power) ?? (short ? 'не хватает крестьян' : granted(ctx.events, id) ? null : 'не хватило материалов');
        if (reason) {
          events.push({ type: 'navy/orderDropped', data: { order, reason } });
          continue;
        }
        const ship = newShip(ships, power, kind);
        ships.push(ship);
        events.push({ type: 'navy/built', data: { power, ship: ship.id, kind } satisfies Built });
      }
      // Щ9: до этого места корабли возили трюмы прежнего вида.
      for (const { order, kind, ships: ids, claim: id, clash } of refits(ctx.orders)) {
        const { power } = order;
        const mine = ids.map((i) => ships.findIndex((s) => s.id === i && s.owner === power));
        const reason = goneWhy(ctx.events, power) ?? (clash ? 'корабль уже в другом приказе' : mine.includes(-1) ? 'корабля нет' : granted(ctx.events, id) ? null : 'не хватило материалов');
        if (reason) {
          events.push({ type: 'navy/orderDropped', data: { order, reason } });
          continue;
        }
        for (const at of mine) {
          const was = ships[at]!;
          ships[at] = refitted(was, kind);
          events.push({ type: 'navy/refitted', data: { power, ship: was.id, from: was.kind, kind } satisfies Refitted });
        }
      }
      const left = scrap(ships, ctx.orders); // Щ52
      return { state: { ships: left.ships }, events: [...events, ...left.events] };
    },

    // Щ6: корабли едят после рабочих, раньше полков.
    civilians: (ctx) => {
      const { self, settings, read, events: earlier } = ctx;
      // Щ8: побывавшие под огнём в этот ход не чинятся.
      const hits = (e: GameEvent): readonly Hit[] => (e.type === 'navy/battle' || e.type === 'navy/raided' ? (e.data as Battle | Raided).ships : e.type === 'navy/evaded' ? ((e.data as Evaded).hits ?? []) : []);
      const fought = new Set(earlier.flatMap(hits).map((s) => s.id));
      const fresh = new Set(earlier.filter((e) => e.type === 'navy/built').map((e) => (e.data as Built).ship));
      const joined = new Set(earlier.filter((e) => e.type === 'army/joined').flatMap((e) => (e.data as GarrisonJoined).regiments)); // Э12: в этот ход не едят
      const events: GameEvent[] = [];
      let ships = self.ships as Ship[];
      for (const power of settings.powers) {
        const own = ships.filter((s) => s.owner === power);
        if (!own.length) continue;
        // Ш16: отложенный корабль ест, только если хватит и неотложенным полкам.
        const last = eatsLast(earlier, power);
        const reserve = read<ArmyState>(ARMY).regiments.filter((r) => r.owner === power && !joined.has(r.id) && !last.has(r.id)).length;
        const meal = feed(own, read<StockState>(STOCK)[power]!, fought, { last, fresh, reserve });
        if (Object.keys(meal.eaten).length) events.push(claim(`${NAVY}:food:${power}`, power, meal.eaten));
        events.push({ type: 'navy/fed', data: { power, eaten: meal.eaten, hungry: meal.hungry } satisfies Fed });
        for (const ship of meal.died) events.push({ type: 'navy/lost', data: { power, ship, reason: 'голод' } satisfies Lost });
        const after = new Map(meal.ships.map((s) => [s.id, s]));
        ships = ships.flatMap((s) => (s.owner === power ? (after.get(s.id) ?? []) : s));
      }
      // Щ54: область взята или помирились — флот свободен уже к следующему ходу.
      return { state: { ships: ships.map((s) => lapse(s, ctx)) }, events };
    },
  },
});
