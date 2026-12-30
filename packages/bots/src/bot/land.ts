// Война по суше: что стоит брать и куда ударить сперва; сами удары — strikes.ts.
import type { Game, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { levelOf } from '@imp/rules/modules/civilians';
import { armyOf, fight, fortIn, postedIn, takes } from './force.ts';
import { homelands } from './stance.ts';
import { civ, homeOf, islander, neighboursOf, pol } from './parts.ts';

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
  return army.length >= enemy.length || outlasts(game, army, to, enemy);
}

/** Отобьётся ли армия, взяв область, на следующий ход от `enemy`. */
function outlasts(game: Game, army: readonly Regiment[], to: ProvinceId, enemy: readonly Regiment[]): boolean {
  const { losses, silenced } = fight(game, army, postedIn(game, to), to);
  const tired = army.map((r) => ({ ...r, losses: losses.find((l) => l.regiment === r.id)!.to }));
  return !fight(game, enemy.filter((r) => r.province !== to), tired, to, fortIn(game, to) - (silenced ? 1 : 0)).won;
}

/** Ъ94: устоит ли армия во взятой области против тех полков врагов, что стоят рядом. */
export const stays = (game: Game, army: readonly Regiment[], to: ProvinceId, foes: readonly PowerId[]): boolean => {
  const near = neighboursOf(game.board, to);
  return foes.every((foe) => {
    const enemy = armyOf(game, foe).filter((r) => near.includes(r.province));
    return !enemy.length || outlasts(game, army, to, enemy);
  });
};

/** Ъ91: сколько в области добра: уровни клеток и чужие отряды, которые там погибнут (Э1, Э2); больше десяти не считаем. */
const RICHES = 10;
export function lootIn(game: Game, to: ProvinceId): number {
  const { cells } = game.board.provinces.get(to)!;
  const units = civ(game).units.filter((u) => game.board.cells[u.cell]!.province === to).length;
  return Math.min(RICHES, cells.reduce((sum, c) => sum + levelOf(civ(game), c), 0) + 2 * units);
}

interface Target {
  readonly to: ProvinceId;
  readonly from: ProvinceId;
}

/** Куда ударить: сперва своя потерянная область острова, потом столица врага, потом своя потерянная на материке, потом область, из которой видно больше целей; откуда — из своей соседней. `foes` — чьи области брать, undefined — ничьи. */
export function landTarget(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false, loot = false): Target | null {
  const { owners } = pol(game);
  const capitals = foes.flatMap((f) => (f ? [homeOf(game, f)] : []));
  const near = (p: ProvinceId): readonly ProvinceId[] => neighboursOf(game.board, p);
  const worth = (to: ProvinceId): number => (foothold(game, power, to) ? 200 : 0) + (capitals.includes(to) ? 100 : 0) + (homelands(game, power).includes(to) ? 50 : 0) + near(to).filter((p) => owners[p] !== power).length + (loot ? lootIn(game, to) : 0);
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
