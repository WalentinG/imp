// Цена завоевания (Ъ79, Ъ80): удар в спину завоевателю и блокада, которой его душат.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { might, placeOf, speedOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf, newWorld, provincesHeld } from '@imp/rules/modules/politics';
import { sharedFoes } from './aid.ts';
import { pinnedBy, risingOf } from './leader.ts';
import { dip, homeOf, isMerchant, minorsOf, pol, powersOf, shipsOf } from './parts.ts';
import { homelands } from './stance.ts';
import { dispatch } from './voyage.ts';

/** Ъ79: воюет и уже держит в Старом Свете больше, чем на старте. */
export const conqueror = (game: Game, power: PowerId): boolean =>
  powersOf(game).includes(power) &&
  provincesHeld(game.state.settings, pol(game), power) > homelands(game, power).filter((p) => !newWorld(game.state.settings).has(p)).length &&
  [...powersOf(game), ...minorsOf(game)].some((p) => p !== power && atWar(dip(game), power, p));

/** Ъ79, Ъ133: полки держав, которые уже бьют завоевателя или растущего: против них он держит столько же своих. */
export const tied = (game: Game, power: PowerId, foe: string): number =>
  conqueror(game, foe) || foe === risingOf(game) ? pinnedBy(game, power, foe) : 0;

/** Боевые корабли державы. */
const warships = (game: Game, power: PowerId): Ship[] => shipsOf(game, power).filter((s) => !isMerchant(s));

/** Ъ191: с кем флот встретится у столицы врага: его боевые, где бы они ни были, и купцы в порту — они отвечают огнём (Щ40). */
const keepers = (game: Game, foe: PowerId): Ship[] => shipsOf(game, foe).filter((s) => !isMerchant(s) || s.at === undefined);

/** Ъ80, Ъ191: доплывёт ли флот до столицы врага у моря и не слабее ли он всех, кто её держит: порт бьёт по первому кораблю, и одиночку выбивает за ход, а стая топит купцов раньше, чем износится. */
function closes(game: Game, power: PowerId, foe: PowerId, fleet: readonly Ship[] = warships(game, power)): boolean {
  const zone = portZone(game.board, capitalOf(pol(game), foe));
  return fleet.length > 0 && zone !== null && stepsBetween(game.board, pol(game), power, 'home', zone) !== null && might(fleet) >= might(keepers(game, foe));
}

/** Ъ150: ради блокады воюют и не мирятся, только когда улов флота (Щ36) не меньше этого — это два шлюпа: один корабль столицу не душит, а война с ним тянется без конца. */
const GRIP = 8;

/** Ъ80, Ъ150: можно ли запереть столицу врага так, чтобы ради этого стоило воевать. */
export const squeezes = (game: Game, power: PowerId, foe: PowerId, fleet: readonly Ship[] = warships(game, power)): boolean =>
  catchOf(fleet) >= GRIP && closes(game, power, foe, fleet);

const catchOf = (ships: readonly Ship[]): number => ships.reduce((sum, { kind }) => sum + Math.min(SHIPS[kind].fire, SHIPS[kind].speed), 0);

/** Ъ188: сколько груза за ход поймает `fleet` у столицы врага, если трюмы судов в её порту полны (Щ36, Щ37): они же и охрана. */
export function haulFrom(game: Game, foe: PowerId, fleet: readonly Ship[]): number {
  const port = shipsOf(game, foe).filter((s) => s.at === undefined);
  const cargo = port.reduce((sum, { kind }) => sum + SHIPS[kind].holds, 0);
  const mine = catchOf(fleet);
  return mine ? Math.min(mine, Math.floor((cargo * mine) / (mine + catchOf(port)))) : 0;
}

/** Ъ191: меньше чем вдвоём порт не запирают. */
const PAIR = 2;

/** Ъ188: запрёт ли флот столицу врага, и будет ли что ловить. */
export const locks = (game: Game, power: PowerId, foe: PowerId): boolean => warships(game, power).length >= PAIR && closes(game, power, foe) && haulFrom(game, foe, warships(game, power)) > 0;

/** Ъ185, Ъ188: растущего (Ъ135), завоевателя (Ъ80) и общего с союзником врага запирают охотнее: во столько раз они милее. */
const KEEN = { rising: 4, conqueror: 2, shared: 2 } as const;

/** Ъ192: стоит ли кто-то из кораблей у столицы этого врага. */
export const holds = (game: Game, foe: PowerId, fleet: readonly Ship[]): boolean => fleet.some((s) => s.mission?.kind === 'blockade' && s.mission.port === capitalOf(pol(game), foe));

/** Ъ80, Ъ188: боевые корабли без другого дела встают у столицы врага, у которого флот слабее: где больше поймают за ход, считая и путь туда. Где ловить нечего, не стоят. */
export function blockade(game: Game, power: PowerId, rivals: readonly PowerId[], fleet: readonly Ship[]): Order[] | null {
  const shared = sharedFoes(game, power);
  const rising = risingOf(game);
  const worth = (foe: PowerId): number => {
    const port = capitalOf(pol(game), foe);
    const zone = portZone(game.board, port)!;
    const turns = Math.max(...fleet.map((s) => Math.ceil((placeOf(s) === zone ? 0 : (stepsBetween(game.board, pol(game), power, placeOf(s), zone) ?? Infinity)) / speedOf([s]))));
    const keen = (foe === rising ? KEEN.rising : 1) * (conqueror(game, foe) ? KEEN.conqueror : 1) * (shared.includes(foe) ? KEEN.shared : 1);
    return (haulFrom(game, foe, fleet) * keen) / (1 + turns);
  };
  // Ъ192: вставшие у порта стоят, пока порт им по силам: уйдут — и враг наберёт новых купцов.
  const held = rivals.find((r) => holds(game, r, fleet) && closes(game, power, r, fleet));
  const [best] = held ? [{ foe: held }] : fleet.length < PAIR ? [] : rivals.filter((r) => closes(game, power, r, fleet)).map((foe) => ({ foe, gain: worth(foe) })).filter(({ gain }) => gain > 0).sort((a, b) => b.gain - a.gain);
  if (!best) return null;
  const port = capitalOf(pol(game), best.foe);
  return dispatch(game, power, fleet, portZone(game.board, port)!, { kind: 'blockade', port });
}
