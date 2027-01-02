// Сговор без слов (Ъ133, Ъ136): поодиночке все слабее растущего, а вместе — сильнее. Партию все видят одну и ту же, поэтому, кто в сговоре, каждый считает сам, и войну объявляют в один ход.
import type { Game, PowerId } from '@imp/rules';
import { alliedWith, atWar } from '@imp/rules/modules/diplomacy';
import { portZone } from '@imp/rules/board';
import { berths } from './sea.ts';
import { capitalOf } from '@imp/rules/modules/politics';
import { fronted } from './council.ts';
import { bandOf, menace, runaway } from './leader.ts';
import { dip, isMerchant, pol, powersOf, shipsOf } from './parts.ts';

/** Столько полков — и держава в сговоре: с меньшими она только подставится. */
const BAND = 4;
/** Во столько раз вместе надо быть сильнее растущего; союзник от него уйдёт (Ъ174). */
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

/** Ъ194: с кем держава помирится сама на следующий же ход: оба в сговоре против растущего (Ъ136) или есть лидер, и это не он (Ъ23). Войны с таким не начинают и на вызов против него не идут. */
export function sworn(game: Game, power: PowerId, other: string): boolean {
  const leader = menace(game, power);
  if (leader !== null && powersOf(game).includes(other)) return other !== leader;
  const league = leagueOf(game);
  return !!league?.members.includes(power) && league.members.includes(other);
}

/** Ъ133: против кого сговор — против растущего с отрывом от второго — и кто в нём: у кого граница с ним, путь морем (Ъ173) или уже идёт война и есть войско, кроме его союзников; один — не сговор, и слабее растущего все вместе — тоже. */
export function leagueOf(game: Game): League | null {
  const foe = runaway(game);
  if (foe === null || game.state.turn > TRUST) return null;
  const members = powersOf(game).filter((p) => p !== foe && !alliedWith(dip(game), p, foe) && bandOf(game, p) >= BAND && (atWar(dip(game), p, foe) || fronted(game, p, [foe]) || sails(game, p, foe)));
  const might = members.reduce((sum, p) => sum + bandOf(game, p), 0);
  return members.length > 1 && might >= ENOUGH * bandOf(game, foe) ? { foe, members } : null;
}
