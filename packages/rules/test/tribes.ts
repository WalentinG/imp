// Карта с Новым Светом («Свод правил — новый свет», раздел 11): внизу Португалия, Испания и малая страна Альба,
// через три ряда моря — ацтеки (области 6 и 7, в них все шесть новых клеток) и тупи (область 8). Север ацтеков с берега не виден, у города области 7 нет порта.
import { createGame, type Game, type Grid } from '../src/index.ts';
import { tribesOnMap } from '../src/modules/politics/api.ts';
import { newWorldCells } from '../src/modules/civilians/hidden.ts';
import { arm, at, civ, patch } from './helpers.ts';
import { dip, ties } from './lands.ts';

export const tribesGrid: Grid = {
  version: 1,
  layout: 'staggered',
  w: 16,
  h: 12,
  seed: 1,
  cells: [
    '~nnwMMbdi~~~uct~',
    '~nbMbMMdi~~~.u.~',
    '~u.bMbbdc~~~uFt~',
    '~ut.F.bdc~~~.bc~',
    '~uut..tci~~~~~~~',
    '~~~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~~~~',
    '~gFbg~gFhb~~pgF~',
    '~g.pF~g.Fp~~g.h~',
    '~hbgF~Fbgh~~pFb~',
    '~FgpM~pgFM~~ghF~',
  ],
  provinces: [
    '0777777770008880',
    '0777777770008880',
    '0777777770008880',
    '0666666660008880',
    '0666666660000000',
    '0000000000000000',
    '0000000000000000',
    '0000000000000000',
    '0111103333005550',
    '0111103333005550',
    '0222204444005550',
    '0222204444005550',
  ],
  towns: [
    { x: 2, y: 9, type: 'capital', name: 'Lisbon', province: 1 },
    { x: 2, y: 11, type: 'town', name: 'Faro', province: 2 },
    { x: 7, y: 9, type: 'capital', name: 'Madrid', province: 3 },
    { x: 7, y: 11, type: 'town', name: 'Cadiz', province: 4 },
    { x: 13, y: 9, type: 'capital', name: 'Alba', province: 5 },
    { x: 4, y: 4, type: 'capital', name: 'Tenochtitlan', province: 6 },
    { x: 2, y: 2, type: 'town', name: 'Tula', province: 7 },
    { x: 12, y: 3, type: 'capital', name: 'Tupi', province: 8 },
  ],
};

export const TRIBES = {
  powers: { portugal: { provinces: [1, 2] }, spain: { provinces: [3, 4] } },
  minors: { alba: { provinces: [5] } },
  tribes: { aztec: { provinces: [6, 7] }, tupi: { provinces: [8] } },
};

export const tribes = (modules: Record<string, unknown> = {}, seed = 1): Game =>
  createGame(tribesGrid, { powers: ['portugal', 'spain'], modules: { politics: TRIBES, ...modules } }, seed);

/** Племена с малым гарнизоном, по `n` полков в области: для тестов, где важен захват, а не сила (Й15). */
export const thin = (game: Game, n = 4): Game => {
  const seen: Record<number, number> = {};
  return patch(game, 'army', { regiments: arm(game).filter((r) => !tribesOnMap(game.state.settings).includes(r.owner) || (seen[r.province] = (seen[r.province] ?? 0) + 1) <= n) });
};

/** Португалия и Испания видят весь Новый Свет. */
export function charted(game = tribes()): Game {
  const all = newWorldCells(game.board, game.state.settings);
  return patch(game, 'civilians', { ...civ(game), seen: { portugal: [...all], spain: [...all] } });
}
/** Отряды стоят на клетках: stand(game, { [EXPLORER]: [4, 4] }). Нет такого — появляется, вид и держава берутся из имени. */
export function stand(game: Game, where: Record<string, [number, number]>): Game {
  const units = civ(game).units.filter((u) => !(u.id in where));
  const put = Object.entries(where).map(([id, xy]) => {
    const [power, kind] = id.split('-') as [string, (typeof units)[number]['kind']];
    return { id, power, kind, cell: at(game, ...xy), asleep: false };
  });
  return patch(game, 'civilians', { ...civ(game), units: [...units, ...put] });
}
/** У держав посольства в странах с самого начала: embassies(game, 'portugal', 'aztec', 'alba'). */
export const embassies = (game: Game, power: string, ...minors: string[]): Game =>
  ties(game, { missions: { [power]: { ...dip(game).missions[power], ...Object.fromEntries(minors.map((m) => [m, 'embassy' as const])) } } });
