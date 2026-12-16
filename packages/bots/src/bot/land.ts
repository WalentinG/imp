// Война по суше: цель и удар.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { armyOf, fight, fortIn, postedIn, wins } from './force.ts';
import { take } from './garrison.ts';
import { homeOf, neighboursOf, pol } from './parts.ts';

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
export function landTarget(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false): Target | null {
  const { owners } = pol(game);
  const capitals = foes.flatMap((f) => (f ? [homeOf(game, f)] : []));
  const near = (p: ProvinceId): readonly ProvinceId[] => neighboursOf(game.board, p);
  const worth = (to: ProvinceId): number => (capitals.includes(to) ? 100 : 0) + near(to).filter((p) => owners[p] !== power).length;
  const posted = (p: ProvinceId): number => army.filter((r) => r.province === p).length;
  return (
    [...game.board.provinces.keys()]
      .filter((to) => owners[to] !== power && foes.includes(owners[to]) && !shut(to))
      .flatMap((to) => {
        // Где полков уже больше, оттуда и бить: меньше идти.
        const from = near(to).filter((p) => owners[p] === power).sort((a, b) => posted(b) - posted(a))[0];
        return from !== undefined && wins(game, army, postedIn(game, to), to) && keeps(game, army, to) ? [{ to, from }] : [];
      })
      .sort((a, b) => worth(b.to) - worth(a.to))[0] ?? null
  );
}

/** Переход к цели или атака полками, которые не в гарнизонах; пусто — по суше дела нет. */
export function landOrders(game: Game, power: PowerId, enemies: readonly string[], strike: readonly Regiment[], shut?: (to: ProvinceId) => boolean): Order[] {
  const target = landTarget(game, power, [undefined, ...enemies], strike, shut);
  if (!target) return [];
  const ready = strike.filter((r) => neighboursOf(game.board, r.province).includes(target.to));
  if (wins(game, ready, postedIn(game, target.to), target.to)) return [{ power, order: 'attack', regiments: ready.map((r) => r.id), to: target.to }];
  return take(power, new Map([[target.from, strike]]));
}
