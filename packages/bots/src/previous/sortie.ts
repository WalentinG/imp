// Вылазка (Ъ75): флот нападает на корабли, которые держат высадку у своего берега. Проиграли они или уклонились — десанта нет (Щ46).
import type { Game, Order, PowerId } from '@imp/rules';
import { might, placeOf, speedOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { isMerchant, nav, pol } from './parts.ts';
import type { Raid } from './threat.ts';
import { dispatch } from './voyage.ts';

/** Во столько раз мощнее надо быть: с таким перевесом выходят победителями 9 боёв из 10, с равной мощью — 7. */
const EDGE = 1.5;

export interface Sortie {
  readonly orders: readonly Order[];
  /** Свои корабли, занятые вылазкой. */
  readonly ships: readonly Ship[];
  /** Высадки, которые она сорвёт. */
  readonly beaten: readonly Raid[];
}

/** Кому из `fleet` куда идти: высадки — по очереди `raids`, на каждую наименьший флот, который успевает в этот ход и мощнее всех врагов в зоне; сперва боевые, купцы — если их мало. */
export function sortie(game: Game, power: PowerId, foes: readonly PowerId[], raids: readonly Raid[], fleet: readonly Ship[]): Sortie {
  const orders: Order[] = [];
  const ships: Ship[] = [];
  const beaten: Raid[] = [];
  for (const raid of raids) {
    if (beaten.includes(raid)) continue;
    const zone = raid.at;
    const enemy = EDGE * might(nav(game).ships.filter((s) => s.at === zone && foes.includes(s.owner)));
    const ready = fleet
      .filter((s) => !ships.includes(s) && (placeOf(s) === zone || (stepsBetween(game.board, pol(game), power, placeOf(s), zone) ?? Infinity) <= speedOf([s])))
      .sort((a, b) => Number(isMerchant(a)) - Number(isMerchant(b)) || might([b]) - might([a]));
    const n = ready.findIndex((_, i) => might(ready.slice(0, i + 1)) >= enemy) + 1;
    if (!n) continue;
    // Одно задание на всех: корабли с разными заданиями бьются порознь (Щ1).
    orders.push(...dispatch(game, power, ready.slice(0, n), zone));
    ships.push(...ready.slice(0, n));
    beaten.push(...raids.filter((r) => r.at === zone));
  }
  return { orders, ships, beaten };
}
