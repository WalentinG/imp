// Найдётся ли науке дело (Ъ159): полк, на который есть сырьё, корабль тому, кому плыть, товар, который есть на земле, — и только то, что бот умеет применять.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, SHIPS, SHIP_KINDS, TECHS, isRich, type ShipKind, type Good, type TechId } from '@imp/rules/content';
import { levelOf, lotOf } from '@imp/rules/modules/civilians';
import { recipeOpen, shipOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { landed, settles } from './estates.ts';
import { sails } from './overseas.ts';
import { civ, ind, linksOf, minorsOf, overland, homeOf, pol, powersOf, rich, shelf, tec } from './parts.ts';
import { goodAt } from './prospect.ts';

/** Есть ли держава, до которой по суше не дойти: тогда нужен флот. */
export function seaward(game: Game, power: PowerId): boolean {
  const land = overland(game, power);
  return powersOf(game).some((p) => !land.has(homeOf(game, p)));
}

/** Уровень клетки, выше которого грунтовая дорога не вывезет: дальше — только по рельсам или по воде. */
const PAVED = 2;
/** Боевые корабли, которые бот строит (muster.ts). */
const WARSHIPS: readonly ShipKind[] = ['sloop', 'galleon', 'frigate'];
/** Выше такого уровня форта бот не строит (Ъ14). */
const FORT = 2;

interface Plot { readonly level: number; readonly most: number; readonly carry: number }

/** Товар → свои и купленные клетки с ним: уровень, предел земли и сколько вывезут. */
function plots(game: Game, power: PowerId): ReadonlyMap<Good, readonly Plot[]> {
  const ties = linksOf(game, power);
  const found = new Map<Good, Plot[]>();
  for (const { id, province, terrain } of game.board.cells) {
    if (!terrain || (pol(game).owners[province] !== power && lotOf(civ(game), id) !== power)) continue;
    const good = goodAt(game, power, id);
    if (!good) continue;
    const { land = 0, water = 0 } = ties.get(id) ?? {};
    // Без дороги и порта клетка не даёт ничего, и поднимать её рано; купленное и связанное богатство строят первым (Ъ46): его науку ждать не заставляют.
    const dear = isRich(good) && (lotOf(civ(game), id) === power || land + water > 0);
    const carry = land || water || dear ? Math.max(PAVED, land, water) : 0;
    found.set(good, [...(found.get(good) ?? []), { level: Math.max(levelOf(civ(game), id), dear ? 1 : 0), most: terrain.maxLevel, carry }]);
  }
  return found;
}

/** Проверка на один ход: пригодится ли державе наука сама по себе; то, к чему она ведёт, — отдельный вопрос. */
export function usefulFor(game: Game, power: PowerId, character: Character): (id: TechId) => boolean {
  const own = plots(game, power);
  const store = shelf(game, power);
  const has = (good: Good): boolean => own.has(good) || store[good] > 0;
  const { workers } = ind(game);
  const crew = workers[power]!;
  /** Самые большие трюмы из открытых купцов. */
  const holds = Math.max(...SHIP_KINDS.filter((kind) => SHIPS[kind].class === 'merchant' && shipOpen(tec(game), power, kind)).map((kind) => SHIPS[kind].holds));
  const fleet = seaward(game, power);
  return (id) => {
    const t = TECHS[id];
    const goods = Object.entries(t.levels) as [Good, number][];
    if (t.regiment) {
      const { cost } = REGIMENTS[t.regiment];
      return (!('steel' in cost) || has('coal') || store.steel > 0) && (!('horses' in cost) || has('horses'));
    }
    if (t.ship) return SHIPS[t.ship].class === 'merchant' ? rich(game, power) && SHIPS[t.ship].holds > holds && SHIPS[t.ship].speed >= SHIPS.carrack.speed : fleet && character.raiders > 0 && WARSHIPS.includes(t.ship);
    if (t.catch) return fleet && character.raiders > 0;
    // Уровень нужен, когда прежний уже стоит и новый вывезут.
    if (goods.length) return goods.some(([good, level]) => own.get(good)?.some((p) => p.level >= level - 1 && p.most >= level && p.carry >= level));
    if (t.training) return t.training === 'apprentice' ? has('sugarCane') || has('sugar') || landed(game, power) : t.training === 'journeyman' ? crew.apprentice.total > 0 : crew.journeyman.total > 0;
    if (t.recipe) return t.recipe === 'steel' ? has('coal') : has(({ clothCotton: 'cotton', sugar: 'sugarCane', cigars: 'tobacco', hats: 'furs' } as Record<string, Good>)[t.recipe]!);
    if (t.rails) return recipeOpen(tec(game), power, 'steel') ? has('coal') : has('coal') && has('iron');
    if (t.fort) return t.fort <= FORT;
    if (t.merchants) return settles(game, character);
    if (t.embassies) return character.minors > 0 && minorsOf(game).length > 0;
    return !!(t.roads || t.guns || t.bids || t.credit || t.boost || t.slots || t.cheapAttacks || t.mildWars || t.battleLimit || t.unions);
  };
}
