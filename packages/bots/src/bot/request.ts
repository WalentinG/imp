// Ъ117: заявка хозяйства науке. Что открыть, чтобы земля дала больше еды и железа: уровень клеток, упёршихся в предел, дороги второго уровня, рельсы и сталь к ним.
import type { Game, PowerId } from '@imp/rules';
import { CARRY, FOODS, TECHS, TECH_IDS, type Good, type TechId } from '@imp/rules/content';
import { levelOf } from '@imp/rules/modules/civilians';
import { levelCap, railTerrain, recipeOpen, roadLevel } from '@imp/rules/modules/technology';
import { fedBy } from './growth.ts';
import { civ, linksOf, pol, tec } from './parts.ts';
import { goodAt } from './prospect.ts';

/** Наука со всеми предшественниками, от первых к ней самой. */
export const path = (id: TechId): TechId[] => [...TECHS[id].needs.flatMap(path), id];
/** Наука, которая даёт клеткам с этим товаром такой уровень. */
const levelTech = (good: Good, level: number): TechId | undefined => TECH_IDS.find((id) => TECHS[id].levels[good] === level);

/** Железо — раньше еды: из него чугун на каждую стройку. */
const GROWN: readonly Good[] = ['iron', ...FOODS];
/** Дорог столько — и второй уровень перевозки уже окупает науку. */
const ROADS = 3;

/** Насколько ждут: дороги удваивают весь привоз, железо — на каждую стройку, еда — на каждого едока, рельсы и сталь к ним — потом. Кормить новых нечем — еда нужнее железа (Ъ158). */
const WORTH = { roads: 16, iron: 9, food: 8, rails: 7, hungry: 14 } as const;
/** С такого веса заявка держит за собой места (Ъ117). */
export const URGENT = WORTH.food;

/** Чего ждёт хозяйство и насколько: сами цели, без предшественников; известных среди них нет. */
export function requests(game: Game, power: PowerId): (readonly [TechId, number])[] {
  const science = tec(game);
  const { board } = game;
  // Клетки, которые строителю поднимать некуда, хотя перевозка и земля дали бы больше.
  const capped = new Set<Good>();
  let plain = 0;
  // Где рельсы уже лежат, клетка дорастает до них (Ж6): предел ей — наука. Одного путейца мало: без рельсов третий уровень не вывезти.
  const railed = civ(game).rails.some(([a]) => pol(game).owners[board.cells[a]!.province] === power);
  for (const [cell, { land }] of linksOf(game, power)) {
    const good = goodAt(game, power, cell);
    if (!good || !land) continue;
    const [level, cap] = [levelOf(civ(game), cell), levelCap(science, power, good)];
    if (level >= cap && cap < Math.min(railed ? CARRY.rail : land, board.cells[cell]!.terrain!.maxLevel)) capped.add(good);
    if (land < 2 && board.cells[cell]!.terrain!.maxLevel > land) plain++;
  }
  const food = fedBy(game, power) <= 0 ? WORTH.hungry : WORTH.food;
  const levels = GROWN.filter((good) => capped.has(good)).flatMap((good) => (levelTech(good, levelCap(science, power, good) + 1) ?? []) as TechId[]).map((id) => [id, TECHS[id].levels.iron ? WORTH.iron : food] as const);
  const roads = roadLevel(science, power) < 2 && plain >= ROADS ? [['roadConstruction', WORTH.roads] as const] : [];
  // Рельсы — после дорог; сталь на них — как только открыт путеец.
  const rails: (readonly [TechId, number])[] = roadLevel(science, power) < 2 ? [] : !railTerrain(science, power).length ? [['earlySteamEngine', WORTH.rails]] : recipeOpen(science, power, 'steel') ? [] : [['crucibleProcess', WORTH.rails]];
  return [...levels, ...roads, ...rails].filter(([id]) => !science[power]!.known.includes(id));
}

/** Науки, которых ждёт хозяйство, с предшественниками, от нужных к дальним; известных среди них нет. */
export function wantedTechs(game: Game, power: PowerId): TechId[] {
  const { known } = tec(game)[power]!;
  return [...new Set(requests(game, power).flatMap(([id]) => path(id)))].filter((id) => !known.includes(id));
}
