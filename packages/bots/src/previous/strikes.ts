// Удары хода (Ъ60): каждой цели — наименьшая армия, которая берёт, пока хватает полков; кому цели рядом не нашлось, идут к следующей.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { postedIn, takes } from './force.ts';
import { take } from './garrison.ts';
import { keeps, landTarget } from './land.ts';
import { affordable, neighboursOf, tec } from './parts.ts';

/** Сколько первых из `ready` хватает, чтобы взять область и удержать её; 0 — не взять и всеми. */
function enough(game: Game, ready: readonly Regiment[], to: ProvinceId): number {
  const posts = postedIn(game, to);
  for (let n = 1; n <= ready.length; n++) if (takes(game, ready.slice(0, n), posts, to) && keeps(game, ready.slice(0, n), to)) return n;
  return 0;
}

/** Атаки и переход к следующей цели полками, которые не в гарнизонах; пусто — по суше дела нет. `enemies` — враги и племена, которых берут без войны; ничьи области берут всегда (Э9). `chest` — деньги на атаки (Ч29, Ъ77). */
export function strikes(game: Game, power: PowerId, enemies: readonly string[], strike: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false, chest = Infinity): Order[] {
  const orders: Order[] = [];
  const hit = new Set<ProvinceId>();
  const foes = [undefined, ...enemies];
  // Свежие — первыми: раненый полк в малой армии не заменит целого.
  let free = [...strike].sort((a, b) => a.losses - b.losses);
  let purse = chest;
  const near = (to: ProvinceId): Regiment[] => affordable(game, power, free.filter((r) => neighboursOf(game.board, r.province).includes(to)), purse);
  const blocked = (to: ProvinceId): boolean => shut(to) || hit.has(to);
  for (;;) {
    const target = landTarget(game, power, foes, free, (to) => blocked(to) || !enough(game, near(to), to));
    if (!target) break;
    const ready = near(target.to);
    const army = ready.slice(0, enough(game, ready, target.to));
    hit.add(target.to);
    purse -= attackCost(tec(game), power, army);
    free = free.filter((r) => !army.includes(r));
    orders.push({ power, order: 'attack', regiments: army.map((r) => r.id), to: target.to });
  }
  const next = landTarget(game, power, foes, free, blocked);
  return next ? [...orders, ...take(power, new Map([[next.from, free]]))] : orders;
}

/** Лишние полки рядом с целью идут в тот же бой: с запасом потерь меньше. На кого денег нет (Ч29), остаётся. */
export function reinforce(game: Game, power: PowerId, orders: readonly Order[], strike: readonly Regiment[], chest: number): Order[] {
  const busy = new Set(orders.flatMap((o) => (o.regiments ?? []) as string[]));
  const spare = strike.filter((r) => !busy.has(r.id));
  const sent = new Set(orders.filter((o) => o.order === 'attack').flatMap((o) => o.regiments as string[]));
  let purse = chest - attackCost(tec(game), power, strike.filter((r) => sent.has(r.id)));
  return orders.map((o) => {
    if (o.order !== 'attack') return o;
    const extra = affordable(game, power, spare.filter((r) => neighboursOf(game.board, r.province).includes(o.to as number)), purse);
    purse -= attackCost(tec(game), power, extra);
    for (const r of extra) spare.splice(spare.indexOf(r), 1);
    return extra.length ? { ...o, regiments: [...(o.regiments as string[]), ...extra.map((r) => r.id)] } : o;
  });
}
