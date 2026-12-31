// Цена завоевания (Ъ79, Ъ80): удар в спину завоевателю и блокада, которой его душат.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { might, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf, newWorld, provincesHeld } from '@imp/rules/modules/politics';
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

/** Ъ80: доплывёт ли флот до столицы врага у моря и не слабее ли он его боевых кораблей. */
function closes(game: Game, power: PowerId, foe: PowerId, fleet: readonly Ship[] = warships(game, power)): boolean {
  const zone = portZone(game.board, capitalOf(pol(game), foe));
  return fleet.length > 0 && zone !== null && stepsBetween(game.board, pol(game), power, 'home', zone) !== null && might(fleet) >= might(warships(game, foe));
}

/** Ъ150: ради блокады воюют и не мирятся, только когда улов флота (Щ36) не меньше этого — это два шлюпа: один корабль столицу не душит, а война с ним тянется без конца. */
const GRIP = 8;

/** Ъ80, Ъ150: можно ли запереть столицу врага так, чтобы ради этого стоило воевать. */
export const squeezes = (game: Game, power: PowerId, foe: PowerId, fleet: readonly Ship[] = warships(game, power)): boolean =>
  fleet.reduce((sum, { kind }) => sum + Math.min(SHIPS[kind].fire, SHIPS[kind].speed), 0) >= GRIP && closes(game, power, foe, fleet);

/** Ъ80: боевые корабли без другого дела встают у столицы врага, у которого флот слабее; растущий (Ъ135), потом завоеватель — первыми. */
export function blockade(game: Game, power: PowerId, rivals: readonly PowerId[], fleet: readonly Ship[]): Order[] | null {
  const rising = risingOf(game);
  const foe = rivals.filter((r) => closes(game, power, r, fleet)).sort((a, b) => Number(b === rising) - Number(a === rising) || Number(conqueror(game, b)) - Number(conqueror(game, a)) || might(warships(game, a)) - might(warships(game, b)))[0];
  if (foe === undefined) return null;
  const port = capitalOf(pol(game), foe);
  return dispatch(game, power, fleet, portZone(game.board, port)!, { kind: 'blockade', port });
}
