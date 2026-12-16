// Кого нанять и что построить: полк и корабль, не больше одного за ход, — и сколько чего на них держать.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, LINE, REGIMENTS, REGIMENT_KINDS, SHIPS, type Arm, type Bundle, type Good, type RegimentKind, type ShipKind } from '@imp/rules/content';
import type { Lots } from '@imp/rules/modules/trade';
import { regimentOpen, shipOpen } from '@imp/rules/modules/technology';
import { affords, eatersOf, ind, isMerchant, provincesOf, regimentsOf, shelf, shipsOf, tec, workersOf } from './parts.ts';
import { RESERVE, seaward } from './science.ts';
import { foodIncome } from './works.ts';

/** Крестьян, которых бот не отдаёт ни в полки, ни на корабли. */
const HANDS = 4;
/** Сколько держать купцов — они и возят товар, и высаживают десант — и боевых кораблей. */
const MERCHANTS = 3;
const RAIDERS = 2;

/** Новейший открытый вид рода: старше него уже не наймёшь (У24). */
export const newest = (game: Game, power: PowerId, arm: Arm): RegimentKind | undefined => REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm && regimentOpen(tec(game), power, kind)).at(-1);

/** Роды от лучшего к худшему по эпохам: кто берёт форт меньшим числом. Без огня форт не взять, поэтому пика и конница — на крайний случай. */
const BEST: readonly RegimentKind[] = ['fieldArtillery', 'lightArtillery', 'guards', 'grenadiers', 'rifleInfantry', 'regulars', 'sharpshooters', 'skirmishers', 'horseArtillery', 'musketeers', 'calivermen', 'arquebusiers', 'bowmen', 'halberdiers', 'pikemen'];
/** Тяжёлые пушки с места бьют дальше всех: они стерегут. Столько их на область. */
const GUNS = 1;

/** Кого держава может нанять, от лучшего к худшему; пушка в гарнизон — первой, пока их мало. */
function choice(game: Game, power: PowerId): RegimentKind[] {
  const open = LINE.map((arm) => newest(game, power, arm));
  const guns = regimentsOf(game, power).filter((r) => REGIMENTS[r.kind].arm === 'heavyArtillery').length;
  const gun = newest(game, power, 'heavyArtillery')!;
  const list = BEST.filter((kind) => open.includes(kind));
  return guns < GUNS * provincesOf(game, power).length ? [gun, ...list] : list;
}

/** Еды на складе осталось на столько ходов — пора отдавать лишних рабочих в полки. */
const RATIONS = 5;

/** Земли стало меньше, и приход не кормит даже рабочих: рабочих не распустить, но крестьянин может уйти в полк. Полк без еды слабеет, а рабочий умер бы. */
function surplus(game: Game, power: PowerId): boolean {
  const own = shelf(game, power);
  return workersOf(game, power) > foodIncome(game, power) && FOODS.reduce((sum, food) => sum + own[food], 0) < RATIONS * eatersOf(game, power);
}

/** Лучший, на кого хватает склада и людей и кого прокормит земля. */
export function regiment(game: Game, power: PowerId): RegimentKind | null {
  const peasants = ind(game).workers[power]!.peasant.total;
  const hungry = peasants > 0 && surplus(game, power);
  if (!hungry && (peasants <= HANDS || eatersOf(game, power) > foodIncome(game, power) || regimentsOf(game, power).length >= workersOf(game, power))) return null;
  return choice(game, power).find((kind) => affords(game, power, REGIMENTS[kind].cost)) ?? null;
}

/** Сколько чего держать на следующий полк. Сталь — как только открыт вид, которому она нужна (Ъ16), если есть уголь; лошадь только покупают, поэтому рядом — полк без лошади. */
export function regimentGoal(game: Game, power: PowerId): Lots {
  const own = shelf(game, power);
  const real = choice(game, power).map((kind): Bundle => REGIMENTS[kind].cost).filter((cost) => !cost.steel || own.coal > 0 || own.steel >= cost.steel);
  const foot = real.find((cost) => !cost.horses) ?? {};
  const mounted = real[0]?.horses && own.money > RESERVE ? real[0] : {};
  return atLeast(foot, mounted);
}

/** Из двух запасов — больший по каждому товару. */
export const atLeast = (a: Bundle, b: Bundle): Lots => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((good) => [good, Math.max(a[good as Good] ?? 0, b[good as Good] ?? 0)]));

/** Какой корабль нужен: сперва под десант, потом боевой. Флот держит тот, кому до соперника только морем. */
function wantedShip(game: Game, power: PowerId): ShipKind | null {
  if (!seaward(game, power)) return null;
  const own = shipsOf(game, power);
  const merchants = own.filter(isMerchant).length;
  if (merchants < MERCHANTS) return 'carrack';
  return own.length - merchants < RAIDERS ? ((['frigate', 'galleon', 'sloop'] as const).find((kind) => shipOpen(tec(game), power, kind)) ?? null) : null;
}

/** Строить ли корабль сейчас; нет — сколько чего на него держать. `recruits` — сколько едоков уже прибавил этот ход. */
export function ship(game: Game, power: PowerId, recruits: number): { build: ShipKind | null; goal: Lots } {
  const kind = wantedShip(game, power);
  if (!kind) return { build: null, goal: {} };
  const { cost } = SHIPS[kind];
  const fed = ind(game).workers[power]!.peasant.total > HANDS - 1 && eatersOf(game, power) + recruits < foodIncome(game, power);
  const build = fed && affords(game, power, cost);
  return { build: build ? kind : null, goal: build ? {} : (cost as Bundle) };
}
