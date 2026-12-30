// Карта тестов войны: восемь областей по четыре клетки в два ряда, 1 2 3 4 над 5 6 7 8. Область граничит с соседями сбоку,
// снизу и снизу справа. Португалия — 1 и 2, Испания — 3 и 4, Франция — 5, 6 и 7, восьмая ничья. Столицы — в 1, 4 и 5;
// города с фортами ещё в 3 и 8, остальные области — поле.
import type { RegimentKind } from '../src/content/index.ts';
import { createGame, type Game, type Grid, type Order } from '../src/index.ts';
import type { Regiment } from '../src/modules/army/api.ts';
import { at, civ, patch } from './helpers.ts';
import { warring } from './lands.ts';

export const GRID: Grid = {
  version: 1, layout: 'staggered', w: 8, h: 4, seed: 1,
  cells: Array(4).fill('gggggggg'),
  provinces: ['11223344', '11223344', '55667788', '55667788'],
  towns: [
    { x: 0, y: 0, type: 'capital', name: 'P' }, { x: 7, y: 0, type: 'capital', name: 'S' }, { x: 0, y: 3, type: 'capital', name: 'F' },
    { x: 4, y: 0, type: 'town', name: 'Three' }, { x: 6, y: 3, type: 'town', name: 'Eight' },
  ],
};
const POWERS = { portugal: { provinces: [1, 2] }, spain: { provinces: [3, 4] }, france: { provinces: [5, 6, 7] } };

/** Полк: владелец, вид, область, потери, очки (Ш13). Имена — portugal-knights-1, portugal-knights-2 по порядку списка. */
type Post = [owner: string, kind: RegimentKind, province: number, losses?: number, points?: number];
export const post = (game: Game, posts: Post[]): Game =>
  patch(game, 'army', {
    regiments: posts.map(([owner, kind, province, losses = 0, points = 0], i): Regiment => ({
      id: `${owner}-${kind}-${posts.slice(0, i + 1).filter((p) => p[0] === owner && p[1] === kind).length}`, owner, kind, province, losses, points,
    })),
  });

/** Партия, где все три державы воюют; `fort` — уровень форта в области 3. */
export function front(posts: Post[], { wars = [['portugal', 'spain'], ['portugal', 'france'], ['spain', 'france']], fort = 0 }: { wars?: [string, string][]; fort?: number } = {}): Game {
  const game = createGame(GRID, { powers: Object.keys(POWERS), modules: { politics: { powers: POWERS }, stock: { start: { grain: 500, money: 5000 } } } }, 1);
  const { [at(game, 4, 0)]: _, ...forts } = civ(game).forts;
  return warring(patch(post(game, posts), 'civilians', { ...civ(game), forts: fort ? { ...forts, [at(game, 4, 0)]: fort } : forts }), ...wars);
}

/** Приказ атаки: hit(3, 'portugal-knights-1'); держава — первое слово имени. */
export const hit = (to: number, ...regiments: string[]): Order => ({ power: regiments[0]!.split('-')[0]!, order: 'attack', regiments, to });
export const go = (to: number, ...regiments: string[]): Order => ({ ...hit(to, ...regiments), order: 'march' });
