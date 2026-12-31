// Какие науки учить: начатое бот держит, свободные места занимает тем, в чём отстал от соседей, потом — по своему списку.
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import { MAX_PAYMENT, REGIMENTS, REGIMENT_KINDS, TECHS, TECH_IDS, type TechId } from '@imp/rules/content';
import { placesOf, priceOf, projectOf, regimentOpen, type ResearchPlan } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { landed, settles } from './estates.ts';
import { sails } from './overseas.ts';
import { wantedTechs } from './request.ts';
import { homeOf, minorsOf, neighboursOf, overland, pol, powersOf, provincesOf, rich, shelf, tec } from './parts.ts';

/** Казна, ниже которой бот не копит на корабль и пушку и не открывает представительств. */
export { RESERVE } from './purse.ts';
/** Сколько наука оставляет в казне на сырьё. */
const PURSE = 200;

/** Ъ117: столько мест сразу занимают науки, которых ждёт хозяйство. */
const GROWTH = 2;

/** Наука со всеми предшественниками, от первых к ней самой. */
const path = (id: TechId): TechId[] => [...TECHS[id].needs.flatMap(path), id];
const list = (...goals: readonly TechId[]): TechId[] => [...new Set(goals.flatMap(path))];

/** К чему бот идёт: дороги — они удваивают всё, что возят по суше (Ъ56), еда и форты, осадная пушка (Ъ63), конная пушка, печатный станок, пехота со сталью, дальше — прочие военные. */
const GOALS: readonly TechId[] = ['roadConstruction', 'landEnclosure', 'mineEngineering', 'siegeEngineering', 'animalHusbandry', 'seedDrill', 'horseArtillery', 'printingPress', 'bayonet', 'weaponCraftsmanship', 'moldboardPlow', 'artilleryTactics', 'explosives', 'diplomaticExpertise', 'empireBuilding'];
const LAND = list(...GOALS);
/** Кому плыть, тому раньше всего шлюп и галеон, потом фрегат. */
const SEA = list('navigation', 'convoying', ...GOALS.slice(0, 7), 'advancedHullDesign', ...GOALS);

/** Науки от дешёвых к дорогим — по нынешней цене для державы (У30). */
function cheapest(game: Game, power: PowerId, ids: readonly TechId[]): TechId[] {
  const price = new Map(ids.map((id) => [id, priceOf(tec(game), power, id, game.state.turn).price]));
  return [...ids].sort((a, b) => price.get(a)! - price.get(b)!);
}

/** Ъ15: науки, которыми соседи открыли виды полков и кораблей, а держава ещё нет, — с предшественниками. Корабли — только кому плыть. */
function behind(game: Game, power: PowerId): TechId[] {
  const { known } = tec(game)[power]!;
  const fleet = seaward(game, power);
  const ours = provincesOf(game, power).flatMap((p) => neighboursOf(game.board, p)).map((p) => pol(game).owners[p]);
  const near = powersOf(game).filter((p) => p !== power && (fleet || ours.includes(p)));
  return list(...cheapest(game, power, near.flatMap((p) => tec(game)[p]!.known).filter((id) => !known.includes(id) && (TECHS[id].regiment || (fleet && TECHS[id].ship)))));
}

/** Есть ли держава, до которой по суше не дойти: тогда нужен флот. */
export function seaward(game: Game, power: PowerId): boolean {
  const land = overland(game, power);
  return powersOf(game).some((p) => !land.has(homeOf(game, p)));
}

/** Богатому нужны трюмы: учит купцов вместительнее каракки. */
const hulls = (game: Game, power: PowerId): TechId[] => (rich(game, power) ? list('improvedSailDesign', 'largeHulls') : []);

/** Ъ16: открыт вид полка, которому нужна сталь, — учить плавку. */
const steel = (game: Game, power: PowerId): TechId[] =>
  REGIMENT_KINDS.some((kind) => 'steel' in REGIMENTS[kind].cost && regimentOpen(tec(game), power, kind)) ? list('crucibleProcess') : [];

/** Ъ19: любимые науки характера; корабельные — только кому плыть, посольства — только когда есть малые страны. */
const favourites = (game: Game, power: PowerId, { techs }: Character): TechId[] => list(...techs.filter((id) => (seaward(game, power) || !path(id).some((t) => TECHS[t].ship)) && (id !== 'diplomaticExpertise' || minorsOf(game).length > 0)));

/** Ъ48: кто покупает землю за морем, учит купца; у кого она там уже есть, купленная или захваченная, — драгоценные металлы и камни. */
const estates = (game: Game, power: PowerId, character: Character): TechId[] => list(...(settles(game, character) ? (['merchantCompanies'] as const) : []), ...(landed(game, power) && sails(game, character) ? (['sugarRefining', 'apprenticeWorkers', 'preciousStones', 'preciousMetals'] as const) : []));

/** Вкладывает в проекты по очереди, сколько можно, пока в казне остаётся запас; остальные ждут без денег (Ъ17). Приказа нет, если план прежний. `cost` — сколько денег уйдёт. `goal` — цель игрока: путь к ней идёт впереди целей бота (экран, «Авто»). `budget` — больше этого за ход не платит (Ъ51). */
export function study(game: Game, power: PowerId, character: Character, goal?: TechId, budget = Infinity): { orders: Order[]; cost: number } {
  const { known, plan } = tec(game)[power]!;
  const begun = TECH_IDS.filter((id) => id in plan);
  // Й47, Й48: наук Нового Света на картах без него нет, а где он есть, часть ждёт находки: закрытую науку проверка не пустит и с нулём.
  const open = (id: TechId): boolean => validate(game, { power, order: 'research', plan: { [id]: 0 } }).ok;
  // Ъ117: заявка хозяйства держит не больше двух мест, остальные — прежним целям; земля за морем (Ъ48) — впереди неё.
  const grown = wantedTechs(game, power);
  const growth = grown.filter((id) => !(id in plan)).slice(0, Math.max(0, GROWTH - begun.filter((id) => grown.includes(id)).length));
  const fresh = [...new Set([...(goal ? path(goal) : []), ...estates(game, power, character), ...growth, ...steel(game, power), ...behind(game, power), ...favourites(game, power, character), ...hulls(game, power), ...(seaward(game, power) ? SEA : LAND), ...list(...cheapest(game, power, TECH_IDS))])]
    .filter((id) => !known.includes(id) && !(id in plan) && open(id))
    .slice(0, Math.max(0, placesOf(known) - begun.length));
  const next: ResearchPlan = { ...plan };
  let cost = 0;
  for (const id of [...begun, ...fresh]) {
    const most = (TECHS[id].price * MAX_PAYMENT) / 100;
    // У31: спишут не больше, чем нужно для верного открытия, — столько бот и откладывает.
    const { pay } = projectOf(tec(game), power, id, most, game.state.turn);
    const paid = shelf(game, power).money - cost - pay >= PURSE && cost + pay <= budget;
    next[id] = paid ? most : 0;
    if (paid) cost += pay;
  }
  const orders = fresh.length || begun.some((id) => next[id] !== plan[id]) ? [{ power, order: 'research', plan: next }] : [];
  return { orders, cost };
}
