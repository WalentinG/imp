// Удары хода (Ъ60): каждой цели — наименьшая армия, которая берёт, пока хватает полков; кому цели рядом не нашлось, идут к следующей.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, deployed, groundOf, type Regiment } from '@imp/rules/modules/army';
import { battleLimit } from '@imp/rules/modules/technology';
import { careful, fortIn, isFit, postedIn } from './force.ts';
import { take } from './garrison.ts';
import { keeps, landTarget } from './land.ts';
import { affordable, neighboursOf, tec } from './parts.ts';
import { besiegers } from './siege.ts';
import { isHorse, lineups, noRide, tollOf } from './tactics.ts';

/** Ъ82: наименьшая армия из `ready`, которая берёт область и удержит её: из способов собрать её (`lineups`) — тот, где полков меньше, а при равном числе меньше потерь; пусто — не взять и всеми. Ъ85: больше предела (Ч47) в бой не посылают — лишние бьют другую цель. */
export function squad(game: Game, ready: readonly Regiment[], to: ProvinceId, stay: typeof keeps = keeps): Regiment[] {
  const posts = postedIn(game, to);
  let best: Regiment[] = [];
  let cost = Infinity;
  const limit = ready.length ? battleLimit(tec(game), ready[0]!.owner) : 0;
  for (const line of [...lineups(ready), ...(ready.length > limit ? [deployed(ready, limit)] : [])])
    for (let n = 1; n <= Math.min(limit, best.length || line.length); n++) {
      const army = line.slice(0, n);
      const result = careful(game, army, posts, to);
      if (!result.won || !stay(game, army, to)) continue;
      if (n < best.length || !best.length || tollOf(result, n) < cost) [best, cost] = [army, tollOf(result, n)];
      break;
    }
  return best;
}

/** Ъ103: кем бить цель в этот ход: наименьшей армией, которая берёт её за бой (`squad`), а нет такой — осадой: сильнейшими, сколько бьётся в бою, пока расчёт осады за бота. `battles` — сколько боёв до взятия. */
export function assault(game: Game, ready: readonly Regiment[], to: ProvinceId, stay: typeof keeps = keeps): { force: Regiment[]; battles: number } | null {
  const force = squad(game, ready, to, stay);
  if (force.length) return { force, battles: 1 };
  const long = besiegers(game, ready, to);
  return long && stay(game, long.force, to) ? long : null;
}

/** Ъ83: те же полки без конницы, если ей там не место. */
export const riders = (game: Game, to: ProvinceId, ready: readonly Regiment[]): Regiment[] => {
  const shy = noRide(groundOf(game.board, to), fortIn(game, to), postedIn(game, to).filter(isFit));
  return ready.filter((r) => !shy || !isHorse(r));
};

/** Атаки и переход к следующей цели полками, которые не в гарнизонах; пусто — по суше дела нет. `enemies` — враги и племена, которых берут без войны; ничьи области берут всегда (Э9). `chest` — деньги на атаки (Ч29, Ъ77). */
export function strikes(game: Game, power: PowerId, enemies: readonly string[], strike: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false, chest = Infinity, loot = false): Order[] {
  const orders: Order[] = [];
  const hit = new Set<ProvinceId>();
  const foes = [undefined, ...enemies];
  // Свежие — первыми: раненый полк в малой армии не заменит целого.
  let free = [...strike].sort((a, b) => a.losses - b.losses);
  let purse = chest;
  const near = (to: ProvinceId): Regiment[] => affordable(game, power, riders(game, to, free.filter((r) => neighboursOf(game.board, r.province).includes(to))), purse);
  const blocked = (to: ProvinceId): boolean => shut(to) || hit.has(to);
  // Пока соседи цели те же, состав для неё тот же.
  const known = new Map<string, Regiment[]>();
  const enough = (to: ProvinceId): Regiment[] => {
    const ready = near(to);
    const key = `${to}:${ready.map((r) => r.id).join()}`;
    if (!known.has(key)) known.set(key, assault(game, ready, to)?.force ?? []);
    return known.get(key)!;
  };
  for (;;) {
    const target = landTarget(game, power, foes, free, (to) => blocked(to) || !enough(to).length, loot);
    if (!target) break;
    const army = enough(target.to);
    hit.add(target.to);
    purse -= attackCost(tec(game), power, army);
    free = free.filter((r) => !army.includes(r));
    orders.push({ power, order: 'attack', regiments: army.map((r) => r.id), to: target.to });
  }
  const next = landTarget(game, power, foes, free, blocked, loot);
  return next ? [...orders, ...take(power, new Map([[next.from, free]]))] : orders;
}

/** Лишние полки рядом с целью идут в тот же бой, если с ними потерь не больше (Ъ83): конница в лес, на пики и под целую стену не идёт. На кого денег нет (Ч29), остаётся. */
export function reinforce(game: Game, power: PowerId, orders: readonly Order[], strike: readonly Regiment[], chest: number): Order[] {
  const busy = new Set(orders.flatMap((o) => (o.regiments ?? []) as string[]));
  const spare = strike.filter((r) => !busy.has(r.id));
  const sent = new Set(orders.filter((o) => o.order === 'attack').flatMap((o) => o.regiments as string[]));
  let purse = chest - attackCost(tec(game), power, strike.filter((r) => sent.has(r.id)));
  return orders.map((o) => {
    if (o.order !== 'attack') return o;
    const to = o.to as ProvinceId;
    const posts = postedIn(game, to);
    const army = strike.filter((r) => (o.regiments as string[]).includes(r.id));
    const limit = battleLimit(tec(game), power); // Ъ85
    let toll = tollOf(careful(game, army, posts, to), army.length);
    for (const r of riders(game, to, spare.filter((s) => neighboursOf(game.board, s.province).includes(to)))) {
      const price = attackCost(tec(game), power, [r]);
      const result = careful(game, [...army, r], posts, to);
      if (army.length >= limit || price > purse || !result.won || tollOf(result, army.length + 1) > toll) continue;
      toll = tollOf(result, army.length + 1);
      purse -= price;
      army.push(r);
      spare.splice(spare.indexOf(r), 1);
    }
    return { ...o, regiments: army.map((r) => r.id) };
  });
}
