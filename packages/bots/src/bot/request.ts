// Ъ117: заявка хозяйства науке. Что открыть, чтобы земля дала больше еды и железа: уровень клеток, упёршихся в предел, дороги второго уровня, рельсы и сталь к ним.
import type { Game, PowerId } from '@imp/rules';
import { CARRY, FOODS, TECHS, TECH_IDS, type Good, type TechId } from '@imp/rules/content';
import { levelOf } from '@imp/rules/modules/civilians';
import { levelCap, railTerrain, recipeOpen, roadLevel } from '@imp/rules/modules/technology';
import { civ, linksOf, tec } from './parts.ts';
import { goodAt } from './prospect.ts';

/** Наука со всеми предшественниками, от первых к ней самой. */
const path = (id: TechId): TechId[] => [...TECHS[id].needs.flatMap(path), id];
/** Наука, которая даёт клеткам с этим товаром такой уровень. */
const levelTech = (good: Good, level: number): TechId | undefined => TECH_IDS.find((id) => TECHS[id].levels[good] === level);

/** Железо — раньше еды: из него чугун на каждую стройку. */
const GROWN: readonly Good[] = ['iron', ...FOODS];
/** Дорог столько — и второй уровень перевозки уже окупает науку. */
const ROADS = 3;

/** Науки, которых ждёт хозяйство, от нужных к дальним; известных среди них нет. */
export function wantedTechs(game: Game, power: PowerId): TechId[] {
  const science = tec(game);
  const { board } = game;
  // Клетки, которые строителю поднимать некуда, хотя перевозка и земля дали бы больше.
  const capped = new Set<Good>();
  let plain = 0;
  // С путейцем любая клетка у дороги дорастает до рельсов (Ж6): предел ей — наука.
  const railed = railTerrain(science, power).length > 0;
  for (const [cell, { land }] of linksOf(game, power)) {
    const good = goodAt(game, power, cell);
    if (!good || !land) continue;
    const [level, cap] = [levelOf(civ(game), cell), levelCap(science, power, good)];
    if (level >= cap && cap < Math.min(railed ? CARRY.rail : land, board.cells[cell]!.terrain!.maxLevel)) capped.add(good);
    if (land < 2 && board.cells[cell]!.terrain!.maxLevel > land) plain++;
  }
  const levels = GROWN.filter((good) => capped.has(good)).flatMap((good) => levelTech(good, levelCap(science, power, good) + 1) ?? []);
  const roads: TechId[] = roadLevel(science, power) < 2 && plain >= ROADS ? ['roadConstruction'] : [];
  // Рельсы — после дорог; сталь на них — как только открыт путеец.
  const rails: TechId[] = roadLevel(science, power) < 2 ? [] : !railTerrain(science, power).length ? ['earlySteamEngine'] : recipeOpen(science, power, 'steel') ? [] : ['crucibleProcess'];
  const { known } = science[power]!;
  return [...new Set([...levels, ...roads, ...rails].flatMap(path))].filter((id) => !known.includes(id));
}
