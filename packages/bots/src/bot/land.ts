// Война по суше: что стоит брать и куда ударить сперва; сами удары — strikes.ts.
import type { Game, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { armyOf, fight, fortIn, postedIn, takes } from './force.ts';
import { homelands } from './stance.ts';
import { homeOf, islander, neighboursOf, pol } from './parts.ts';

/** Ъ68: потерянная область своего острова: пока враг на ней, к столице он идёт по суше. */
const foothold = (game: Game, power: PowerId, to: ProvinceId): boolean => islander(game, power) && homelands(game, power).includes(to);

/** Стоит ли брать: столица врага кончает войну (Э6), свою на острове отбивают всегда (Ъ68), ничью никто не отбивает; за остальное бот берётся, если полков не меньше, чем у врага, или если отобьётся на следующий ход от всех сразу. */
export function keeps(game: Game, army: readonly Regiment[], to: ProvinceId): boolean {
  const owner = pol(game).owners[to];
  const { owner: power } = army[0]!;
  if (owner === undefined || homeOf(game, owner) === to || foothold(game, power, to)) return true;
  // Ъ78: за свою землю бьются, если устоят против тех, кто стоит рядом; за чужую — против всех.
  const own = homelands(game, power).includes(to);
  const enemy = armyOf(game, owner).filter((r) => !own || r.province === to || neighboursOf(game.board, to).includes(r.province));
  if (army.length >= enemy.length) return true;
  const { losses, silenced } = fight(game, army, postedIn(game, to), to);
  const tired = army.map((r) => ({ ...r, losses: losses.find((l) => l.regiment === r.id)!.to }));
  return !fight(game, enemy.filter((r) => r.province !== to), tired, to, fortIn(game, to) - (silenced ? 1 : 0)).won;
}

interface Target {
  readonly to: ProvinceId;
  readonly from: ProvinceId;
}

/** Куда ударить: сперва своя потерянная область острова, потом столица врага, потом своя потерянная на материке, потом область, из которой видно больше целей; откуда — из своей соседней. `foes` — чьи области брать, undefined — ничьи. */
export function landTarget(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false): Target | null {
  const { owners } = pol(game);
  const capitals = foes.flatMap((f) => (f ? [homeOf(game, f)] : []));
  const near = (p: ProvinceId): readonly ProvinceId[] => neighboursOf(game.board, p);
  const worth = (to: ProvinceId): number => (foothold(game, power, to) ? 200 : 0) + (capitals.includes(to) ? 100 : 0) + (homelands(game, power).includes(to) ? 50 : 0) + near(to).filter((p) => owners[p] !== power).length;
  const posted = (p: ProvinceId): number => army.filter((r) => r.province === p).length;
  return (
    [...game.board.provinces.keys()]
      .filter((to) => owners[to] !== power && foes.includes(owners[to]) && !shut(to))
      .flatMap((to) => {
        // Где полков уже больше, оттуда и бить: меньше идти.
        const from = near(to).filter((p) => owners[p] === power).sort((a, b) => posted(b) - posted(a))[0];
        return from !== undefined && takes(game, army, postedIn(game, to), to) && keeps(game, army, to) ? [{ to, from }] : [];
      })
      .sort((a, b) => worth(b.to) - worth(a.to))[0] ?? null
  );
}
