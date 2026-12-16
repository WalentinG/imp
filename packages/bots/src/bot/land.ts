// Война по суше: гарнизон столицы, цель и удар.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { armyOf, fight, fortIn, postedIn, wins } from './force.ts';
import { homeOf, neighboursOf, pol } from './parts.ts';

/** Сколько полков оставить в столице, чтобы её не взял самый сильный из врагов, который до неё достаёт. */
function guard(game: Game, power: PowerId, enemies: readonly PowerId[], army: readonly Regiment[]): number {
  const home = homeOf(game, power);
  const near = new Set(neighboursOf(game.board, home).map((p) => pol(game).owners[p]));
  const threats = enemies.filter((e) => near.has(e)).map((e) => armyOf(game, e));
  let n = 0;
  while (n < army.length && threats.some((threat) => wins(game, threat, army.slice(0, n), home))) n++;
  return n;
}

/** Стоит ли брать: столица врага кончает войну (Э6), ничью никто не отбивает; за остальное бот берётся, если полков не меньше, чем у врага, или если отобьётся на следующий ход от всех сразу. */
function keeps(game: Game, army: readonly Regiment[], to: ProvinceId): boolean {
  const owner = pol(game).owners[to];
  if (owner === undefined || homeOf(game, owner) === to) return true;
  const enemy = armyOf(game, owner);
  if (army.length >= enemy.length) return true;
  const { losses, silenced } = fight(game, army, postedIn(game, to), to);
  const tired = army.map((r) => ({ ...r, losses: losses.find((l) => l.regiment === r.id)!.to }));
  return !fight(game, enemy.filter((r) => r.province !== to), tired, to, fortIn(game, to) - (silenced ? 1 : 0)).won;
}

interface Target {
  readonly to: ProvinceId;
  readonly from: ProvinceId;
}

/** Куда ударить: сперва столица врага, потом область, из которой видно больше целей; откуда — из своей соседней. `foes` — чьи области брать, undefined — ничьи. */
export function landTarget(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[]): Target | null {
  const { owners } = pol(game);
  const capitals = foes.flatMap((f) => (f ? [homeOf(game, f)] : []));
  const near = (p: ProvinceId): readonly ProvinceId[] => neighboursOf(game.board, p);
  const worth = (to: ProvinceId): number => (capitals.includes(to) ? 100 : 0) + near(to).filter((p) => owners[p] !== power).length;
  const posted = (p: ProvinceId): number => army.filter((r) => r.province === p).length;
  return (
    [...game.board.provinces.keys()]
      .filter((to) => owners[to] !== power && foes.includes(owners[to]))
      .flatMap((to) => {
        // Где полков уже больше, оттуда и бить: меньше идти.
        const from = near(to).filter((p) => owners[p] === power).sort((a, b) => posted(b) - posted(a))[0];
        return from !== undefined && wins(game, army, postedIn(game, to), to) && keeps(game, army, to) ? [{ to, from }] : [];
      })
      .sort((a, b) => worth(b.to) - worth(a.to))[0] ?? null
  );
}

/** Переходы и атака; пусто — по суше дела нет. */
export function landOrders(game: Game, power: PowerId, enemies: readonly string[], rivals: readonly PowerId[], army: readonly Regiment[]): Order[] {
  const n = guard(game, power, rivals, army);
  const [stay, strike] = [army.slice(0, n), army.slice(n)];
  const send = (regiments: readonly Regiment[], to: ProvinceId): Order[] => {
    const going = regiments.filter((r) => r.province !== to).map((r) => r.id);
    return going.length ? [{ power, order: 'march', regiments: going, to }] : [];
  };
  const orders = send(stay, homeOf(game, power));
  const target = landTarget(game, power, [undefined, ...enemies], strike);
  if (!target) return orders;
  const ready = strike.filter((r) => neighboursOf(game.board, r.province).includes(target.to));
  if (wins(game, ready, postedIn(game, target.to), target.to)) return [...orders, { power, order: 'attack', regiments: ready.map((r) => r.id), to: target.to }];
  return [...orders, ...send(strike, target.from)];
}
