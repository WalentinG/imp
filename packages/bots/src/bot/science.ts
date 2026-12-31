// Какие науки учить (Ъ156–Ъ161): начатое бот держит, свободные места занимает тем, что даёт больше на свою цену, а платит сперва за главное.
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import { MAX_PAYMENT, REGIMENTS, REGIMENT_KINDS, TECHS, TECH_IDS, eraOf, type RegimentKind, type TechId } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { placesOf, priceOf, projectOf, regimentOpen, type ResearchPlan } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { fleetTechs } from './armada.ts';
import { KEEN, goalsOf, plainWorth } from './doctrine.ts';
import { landed, settles } from './estates.ts';
import { sails } from './overseas.ts';
import { URGENT, path, requests } from './request.ts';
import { dip, islander, neighboursOf, pol, powersOf, provincesOf, rich, shelf, tec } from './parts.ts';
import { usefulFor } from './useful.ts';

import { FLOOR, SCHOOLING, budget as share } from './purse.ts';

/** Казна, ниже которой бот не копит на корабль и пушку и не открывает представительств. */
export { RESERVE } from './purse.ts';
export { seaward } from './useful.ts';
/** Сколько наука оставляет в казне на сырьё. */
const PURSE = 200;

/** Ъ161: взнос из запаса (Ъ118) наука получает всегда, а не только под заявку хозяйства: цепочка плана не ждёт казны сверх запаса. */
export const schooling = (game: Game, power: PowerId): number => Math.max(share(game, power, 'science'), Math.min(SCHOOLING, shelf(game, power).money - FLOOR), 0);

type Goal = readonly [TechId, number];

/** Ъ117: столько мест сразу занимают науки, которых ждёт хозяйство. */
const GROWTH = 2;
/** Место на ход дороже денег: наука любой цены занимает его около десяти ходов (У5, У8). Столько долларов стоит место на всю науку. */
const PLACE = 600;
/** Насколько нужна сталь, когда открыт вид, которому она нужна (Ъ16); новое оружие врага (Ъ15); любимая наука характера (Ъ19); купец и земля за морем (Ъ48); трюмы богатому (Ъ49); шлюп и галеон острову. */
const WORTH = { steel: 12, foe: 8, favourite: 8, merchant: 40, estate: 10, luxury: 6, hulls: 10, fleet: 12 } as const;
/** Ъ158: за столько ходов до своей войны бот берётся за военные науки всерьёз; до того они ждут, на войне — нужнее. */
const EVE = 25;
const ARMS = { calm: 0.6, eve: 1.3, war: 1.6 } as const;

/** Ъ15: виды полков, которые есть у врага за границей и новее наших того же рода; у мирного соседа — не указ. */
function rivalry(game: Game, power: PowerId): Goal[] {
  const near = new Set(provincesOf(game, power).flatMap((p) => neighboursOf(game.board, p)).map((p) => pol(game).owners[p]));
  const ours = (kind: RegimentKind): number => Math.max(0, ...REGIMENT_KINDS.filter((k) => REGIMENTS[k].arm === REGIMENTS[kind].arm && regimentOpen(tec(game), power, k)).map(eraOf));
  const arms = powersOf(game).filter((p) => near.has(p) && atWar(dip(game), power, p)).flatMap((p) => tec(game)[p]!.known.filter((id) => TECHS[id].regiment));
  return arms.filter((id) => eraOf(TECHS[id].regiment!) > ours(TECHS[id].regiment!)).map((id) => [id, WORTH.foe]);
}

interface Wanted {
  /** Все цели и насколько каждая нужна. */
  readonly all: ReadonlyMap<TechId, number>;
  /** Из них дело стратегии (Ъ160): цепочка плана, характер, враг, земля за морем; остальное — хозяйство и прочее, чему найдётся дело. */
  readonly strategy: readonly TechId[];
}

/** Цели державы в этот ход. */
function goals(game: Game, power: PowerId, character: Character): Wanted {
  const useful = usefulFor(game, power, character);
  const { known } = tec(game)[power]!;
  const { turn } = game.state;
  const fighting = powersOf(game).some((p) => p !== power && atWar(dip(game), power, p));
  const arms = fighting ? ARMS.war : turn >= character.since - EVE ? ARMS.eve : ARMS.calm;
  const steel = REGIMENT_KINDS.some((kind) => 'steel' in REGIMENTS[kind].cost && regimentOpen(tec(game), power, kind));
  // Что ни плану, ни хозяйству не нужно, учит только богатый: прочим эти деньги нужнее на войну (Ъ159). Новый вид полка — дело плана и врага.
  const rest = TECH_IDS.map((id) => [id, plainWorth(id)] as const).filter(([id, worth]) => useful(id) && (worth >= KEEN || (rich(game, power) && !TECHS[id].regiment)));
  const listed: Goal[] = [
    ...goalsOf(character.doctrine ?? 'plain'),
    ...rivalry(game, power),
    ...character.techs.map((id) => [id, WORTH.favourite] as const),
    // Острову до держав только морем: без боевых кораблей у него войны нет вовсе.
    ...(islander(game, power) ? [['navigation', WORTH.fleet], ['convoying', WORTH.fleet]] as const : []),
    ...(steel ? [['crucibleProcess', WORTH.steel] as const] : []),
    ...(settles(game, character) ? [['merchantCompanies', WORTH.merchant] as const] : []),
    ...(landed(game, power) && sails(game, character) ? [['preciousStones', WORTH.estate], ['preciousMetals', WORTH.estate], ['apprenticeWorkers', WORTH.luxury]] as const : []),
    ...(rich(game, power) ? [['improvedSailDesign', WORTH.hulls], ['largeHulls', WORTH.hulls]] as const : []),
  ].filter(([id]) => useful(id) && !known.includes(id));
  const best = new Map<TechId, number>();
  // Заявки хозяйство и флот уже проверили сами (Ъ117, Ъ144): флот нужен и тому, кто до всех дойдёт по суше.
  const fleet = fleetTechs(game, power, character).slice(-1).map((id) => [id, WORTH.fleet] as const);
  for (const [id, worth] of [...rest, ...listed, ...requests(game, power), ...fleet]) {
    const now = TECHS[id].regiment ? worth * arms : worth;
    if (!known.includes(id) && now > (best.get(id) ?? 0)) best.set(id, now);
  }
  return { all: best, strategy: listed.map(([id]) => id) };
}

/** Ъ157: польза каждого шага — сумма по целям, к которым он ведёт: сколько цель нужна на всё, что до неё осталось заплатить. */
function gains(game: Game, power: PowerId, wanted: ReadonlyMap<TechId, number>): ReadonlyMap<TechId, number> {
  const { known, saved } = tec(game)[power]!;
  const left = new Map(TECH_IDS.map((id) => {
    const { full, price } = priceOf(tec(game), power, id, game.state.turn);
    return [id, (Math.max(0, price - (saved[id] ?? 0) / 2) * (full + PLACE)) / full];
  }));
  const gain = new Map<TechId, number>();
  for (const [id, worth] of wanted) {
    const steps = [...new Set(path(id))].filter((s) => !known.includes(s));
    const cost = steps.reduce((sum, s) => sum + left.get(s)!, 0);
    for (const s of steps) gain.set(s, (gain.get(s) ?? 0) + worth / Math.max(1, cost));
  }
  return gain;
}

/** Вкладывает в проекты по очереди, сколько можно, пока в казне остаётся запас; остальные ждут без денег (Ъ17). Приказа нет, если план прежний. `cost` — сколько денег уйдёт. `goal` — цель игрока: путь к ней идёт впереди целей бота (экран, «Авто»). `budget` — больше этого за ход не платит (Ъ51). */
export function study(game: Game, power: PowerId, character: Character, goal?: TechId, budget = Infinity): { orders: Order[]; cost: number } {
  const { known, plan } = tec(game)[power]!;
  const begun = TECH_IDS.filter((id) => id in plan);
  // Й47, Й48: наук Нового Света на картах без него нет, а где он есть, часть ждёт находки: закрытую науку проверка не пустит и с нулём.
  const open = (id: TechId): boolean => validate(game, { power, order: 'research', plan: { [id]: 0 } }).ok;
  const wanted = goals(game, power, character);
  const gain = gains(game, power, wanted.all);
  const own = goal ? path(goal) : [];
  const order = (ids: readonly TechId[]): TechId[] => [...ids].sort((a, b) => Number(own.includes(b)) - Number(own.includes(a)) || (gain.get(b) ?? 0) - (gain.get(a) ?? 0));
  const places = Math.max(0, placesOf(known) - begun.length);
  const free = order(TECH_IDS.filter((id) => (own.includes(id) || gain.has(id)) && !known.includes(id) && !(id in plan)));
  // Ъ160: одно место всегда за стратегией — за той её целью, что сейчас выгоднее всех.
  const main = new Set(order(wanted.strategy).slice(0, 1).flatMap(path));
  const fresh: TechId[] = [];
  const take = (ids: readonly TechId[], most: number): void => { for (const id of ids) if (most > 0 && fresh.length < places && !fresh.includes(id) && open(id)) { fresh.push(id); most--; } };
  take(free.filter((id) => own.includes(id)), places);
  if (!begun.some((id) => main.has(id))) take(free.filter((id) => main.has(id)), 1);
  // Ъ117: до двух мест — еде, железу и дорогам, пока хозяйство их ждёт: без них нечем платить и плану. Рельсы и сталь к ним — по пользе, как все.
  const grown = new Set(requests(game, power).filter(([, worth]) => worth >= URGENT).flatMap(([id]) => path(id)));
  take(free.filter((id) => grown.has(id)), GROWTH - [...begun, ...fresh].filter((id) => grown.has(id)).length);
  take(free, places);
  // Экран («Авто») потолка трат не ставит: чему не нашёл дела бот, найдёт человек.
  if (budget === Infinity) take(TECH_IDS.filter((id) => !known.includes(id) && !(id in plan)).sort((a, b) => priceOf(tec(game), power, a, game.state.turn).price - priceOf(tec(game), power, b, game.state.turn).price), places);
  const next: ResearchPlan = { ...plan };
  let cost = 0;
  const first = (id: TechId): number => (own.includes(id) ? 2 : main.has(id) ? 1 : 0);
  for (const id of order([...begun, ...fresh]).sort((a, b) => first(b) - first(a))) {
    const most = (TECHS[id].price * MAX_PAYMENT) / 100;
    // У31: спишут не больше, чем нужно для верного открытия, — столько бот и откладывает. Ъ161: не хватает на весь взнос — главному идёт сколько есть, остальные ждут.
    const { pay } = projectOf(tec(game), power, id, most, game.state.turn);
    const spare = Math.floor(Math.max(0, Math.min(shelf(game, power).money - PURSE, budget) - cost));
    next[id] = pay <= spare ? most : spare;
    cost += Math.min(pay, spare);
  }
  const orders = fresh.length || begun.some((id) => next[id] !== plan[id]) ? [{ power, order: 'research', plan: next }] : [];
  return { orders, cost };
}
