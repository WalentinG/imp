// Ь37–Ь40: стартовые наборы — что держава получает сверх общей основы. Баланс сначала крутят здесь (раздел 4 свода).
import { REGIMENTS, SHIPS, START_PRICE, TECHS, isTradeGood, type Bundle, type Good, type RegimentKind, type ShipKind, type TechId } from '@imp/rules/content';

export interface Kit {
  readonly goods: Bundle;
  readonly regiments?: readonly RegimentKind[];
  readonly ships?: readonly ShipKind[];
  readonly techs?: readonly TechId[];
}

/** Ь38: набор едет за именем державы. Каждый стоит $2400. */
export const KITS: Readonly<Record<string, Kit>> = {
  england: { ships: ['carrack'], goods: { grain: 4 } },
  spain: { regiments: ['pikemen', 'pikemen'], goods: { grain: 8, castIron: 2, money: 100 } },
  sweden: { regiments: ['pikemen', 'pikemen'], techs: ['mineEngineering'], goods: { grain: 8, castIron: 1, money: 150 } },
  france: { techs: ['landEnclosure'], goods: { grain: 8, paper: 5, money: 150 } },
  holland: { techs: ['diplomaticExpertise', 'merchantCompanies'], goods: { paper: 4, money: 1000 } },
  portugal: { techs: ['cropRotation'], goods: { cloth: 5, money: 950 } },
};

/** Ь39: еда не торгуется, её цена — здесь. */
const FOOD = 100;
const priceOf = (good: string): number => (good === 'money' ? 1 : isTradeGood(good) ? START_PRICE[good] : FOOD);
const bundlePrice = (goods: Bundle): number => Object.entries(goods).reduce((sum, [good, n]) => sum + n * priceOf(good), 0);

/** Ь39: цена набора в долларах; полк и корабль — по своим материалам. */
export function kitPrice({ goods, regiments = [], ships = [], techs = [] }: Kit): number {
  const bundles = [goods, ...regiments.map((kind) => REGIMENTS[kind].cost), ...ships.map((kind) => SHIPS[kind].cost)];
  return bundles.reduce((sum, bundle) => sum + bundlePrice(bundle), 0) + techs.reduce((sum, id) => sum + TECHS[id].price, 0);
}

function plus(one: Bundle, two: Bundle = {}): Bundle {
  const sum: Partial<Record<Good, number>> = { ...one };
  for (const [good, n] of Object.entries(two) as [Good, number][]) sum[good] = (sum[good] ?? 0) + n;
  return sum;
}

/** Наборы вместе с доплатой складом (Ь26) — настройки `extra` модулей правил. */
export function kitExtras(paid: Readonly<Record<string, Bundle>>) {
  const each = <T>(of: (kit: Kit, power: string) => T | undefined): { extra: Record<string, T> } => ({
    extra: Object.fromEntries(Object.entries(KITS).flatMap(([power, kit]) => {
      const part = of(kit, power);
      return part === undefined ? [] : [[power, part]];
    })),
  });
  return {
    stock: each((kit, power) => plus(kit.goods, paid[power])),
    army: each((kit) => kit.regiments),
    navy: each((kit) => kit.ships),
    technology: each((kit) => kit.techs),
  };
}
