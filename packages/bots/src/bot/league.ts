// Сговор без слов (Ъ133, Ъ136): поодиночке все слабее растущего, а вместе — сильнее. Партию все видят одну и ту же, поэтому, кто в сговоре, каждый считает сам, и войну объявляют в один ход.
import type { Game, PowerId } from '@imp/rules';
import { alliedWith, alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { portZone } from '@imp/rules/board';
import { berths } from './sea.ts';
import { capitalOf } from '@imp/rules/modules/politics';
import { fronted } from './council.ts';
import { bandOf, runaway } from './leader.ts';
import { dip, isMerchant, pol, powersOf, shipsOf } from './parts.ts';

/** Столько полков — и держава в сговоре: с меньшими она только подставится. */
const BAND = 4;
/** Во столько раз вместе надо быть сильнее растущего с его союзниками. */
const ENOUGH = 5 / 4;

/** Ъ136: дольше сговор не держат: к концу партии каждый играет на свою победу, а вечная травля первого кончается ничьей. */
const TRUST = 105;

/** Ъ173: достаёт ли до растущего морем: его столица у моря, а купцов хватит на четыре полка. */
const sails = (game: Game, power: PowerId, foe: PowerId): boolean =>
  portZone(game.board, capitalOf(pol(game), foe)) !== null && portZone(game.board, capitalOf(pol(game), power)) !== null && berths(shipsOf(game, power).filter(isMerchant)) >= BAND;

export interface League {
  readonly foe: PowerId;
  readonly members: readonly PowerId[];
}

/** Ъ133: против кого сговор — против растущего с отрывом от второго — и кто в нём: у кого граница с ним, путь морем (Ъ173) или уже идёт война и есть войско, кроме его союзников; один — не сговор, и слабее растущего все вместе — тоже. */
export function leagueOf(game: Game): League | null {
  const foe = runaway(game);
  if (foe === null || game.state.turn > TRUST) return null;
  const members = powersOf(game).filter((p) => p !== foe && !alliedWith(dip(game), p, foe) && bandOf(game, p) >= BAND && (atWar(dip(game), p, foe) || fronted(game, p, [foe]) || sails(game, p, foe)));
  const might = members.reduce((sum, p) => sum + bandOf(game, p), 0);
  return members.length > 1 && might >= ENOUGH * [foe, ...alliesOf(dip(game), foe)].reduce((sum, p) => sum + bandOf(game, p), 0) ? { foe, members } : null;
}
