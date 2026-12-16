// Воин с флотом: растит то же хозяйство, но лишних людей отдаёт в полки и берёт с моря малые страны, державы и племена.
import { UNIT_COST, type TechId } from '@imp/rules/content';
import type { Bot } from '../type.ts';
import { powersOf } from '../first/parts.ts';
import { campaign } from './campaign.ts';
import { valid } from './common.ts';
import { HOME_CREW, hire, understaffed, type Staff } from './crew.ts';
import { metal, wanted } from './muster.ts';
import { fleetFor, realm } from './realm.ts';
import { study } from './science.ts';

const WISH: readonly TechId[] = ['landEnclosure', 'ironMining', 'sawMill', 'siegeEngineering', 'cropRotation', 'weaponCraftsmanship', 'roadConstruction', 'bayonet', 'artilleryTactics'];

/** С такой армией начинает войну. */
const LEGION = 4;
const STAFF: Staff = [['builder', HOME_CREW], ['engineer', HOME_CREW]];

export const warrior: Bot = (game, power) => {
  if (!powersOf(game).includes(power)) return [];
  const { orders, left } = realm(game, power, wanted(game, power), Math.max(3, fleetFor(game, power)), { castIron: 6, lumber: 6, cloth: 3, ...metal(game, power), ...(understaffed(game, power, STAFF) ? { paper: UNIT_COST.paper! } : {}) });
  orders.push(...hire(left, power, STAFF));
  return valid(game, [...orders, ...study(game, power, WISH), ...campaign(game, power, LEGION)]);
};
