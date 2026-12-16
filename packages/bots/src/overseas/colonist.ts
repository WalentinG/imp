// Колонизатор: дружит со странами, плывёт в Новый Свет, покупает там землю и возит богатства; войск держит столько, чтобы не взяли столицу.
// Воюет только под конец, когда независимых стран не осталось.
import type { Game, PowerId } from '@imp/rules';
import { UNIT_COST, type TechId } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { merchantsOpen } from '@imp/rules/modules/technology';
import type { Bot } from '../type.ts';
import { defences } from '../first/embassy.ts';
import { dip, powersOf, shipsOf, tec } from '../first/parts.ts';
import { campaign } from './campaign.ts';
import { countriesOf, valid } from './common.ts';
import { HOME_CREW, crewOf, hire, understaffed, type Staff } from './crew.ts';
import { guard, recall } from './defence.ts';
import { develop, landed, purchase } from './estates.ts';
import { gifts } from './gifts.ts';
import { metal, wanted } from './muster.ts';
import { fleetFor, realm } from './realm.ts';
import { scout, scouting } from './scout.ts';
import { study } from './science.ts';
import { idle } from './works.ts';

const WISH: readonly TechId[] = ['diplomaticExpertise', 'landEnclosure', 'ironMining', 'cropRotation', 'sawMill', 'merchantCompanies', 'improvedSeaRoutes', 'roadConstruction', 'printingPress', 'preciousMetals', 'preciousStones'];
/** С такой армией начинает войну: осторожнее воина, в столице стоит гарнизон. */
const LEGION = 10;
/** Со сколькими племенами дружить. */
const TRIBES = 2;

/** Кто нужен: двое и двое дома, купец, когда он открыт, а с первой купленной землёй — строитель и инженер за морем. */
const staff = (game: Game, power: PowerId): Staff => {
  const abroad = landed(game, power) ? 1 : 0;
  return [['builder', HOME_CREW], ...(merchantsOpen(tec(game), power) ? ([['merchant', 1]] as const) : []), ['engineer', HOME_CREW + abroad], ['builder', HOME_CREW + abroad]];
};

export const colonist: Bot = (game, power) => {
  if (!powersOf(game).includes(power)) return [];
  // Независимых стран не осталось: мирного пути к большинству нет, дальше — войной.
  const late = !countriesOf(game).length;
  const paper = understaffed(game, power, staff(game, power)) ? { paper: UNIT_COST.paper! } : {};
  const { orders, left } = realm(game, power, guard(game, power) ?? (late ? wanted(game, power) : null), fleetFor(game, power), { castIron: 6, lumber: 6, cloth: 2, ...(late ? metal(game, power) : {}), ...paper });
  orders.push(...hire(left, power, staff(game, power)));
  if (landed(game, power)) orders.push(...develop(left, power, crewOf(game, power, 'builder').abroad, crewOf(game, power, 'engineer').abroad));
  for (const unit of idle(game, power, 'merchant')) orders.push(...purchase(left, power, unit));
  // Разведка кончилась — корабли домой, возить товар.
  if (!late && !scouting(game, power)) for (const ship of shipsOf(game, power)) if (ship.at !== undefined) orders.push(...scout(game, power, ship));
  const enemies = powersOf(game).filter((p) => atWar(dip(game), power, p));
  return valid(game, [...orders, ...study(game, power, WISH), ...defences(game, power), ...recall(game, power), ...(late ? campaign(game, power, LEGION) : enemies.map((to) => ({ power, order: 'peace', to }))), ...gifts(left, power, TRIBES)]);
};
