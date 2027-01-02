// Мир (Ъ22, Ъ54, Ъ61, Ъ102, Ъ109): с кем и когда мириться.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import type { Character } from '../character.ts';
import { reaches } from './aid.ts';
import { campaign, rested } from './campaign.ts';
import { WEAK, armyOf } from './force.ts';
import { capitalOf } from '@imp/rules/modules/politics';
import { dip, pol, powersOf, shelf, shipsOf, tec } from './parts.ts';
import { chasing } from './hunt.ts';
import { leagueOf } from './league.ts';
import { conqueror, holds, squeezes } from './rear.ts';
import { landing } from './sea.ts';
import type { Sign } from './stance.ts';
import { strengthOf } from './threat.ts';

/** Ъ102: есть ли по врагу удар у такого войска: поход по суше или высадка (Ъ97–Ъ99) — и деньги хотя бы на три полка (Ч29). */
export const strikeOn = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[], purse = shelf(game, power).money): boolean =>
  purse >= attackCost(tec(game), power, army.slice(0, WEAK)) && (!!campaign(game, power, [enemy], army) || !!landing(game, power, [enemy], army));

/** Ъ80, Ъ109: блокада держит войну, только пока она идёт: флот запирает столицу этого врага, а пока не запер ничью — любого, кого может. `mine` — флот свой: чужих заданий не видно (Ъ6), и чужая блокада не в счёт. */
function chokes(game: Game, power: PowerId, enemy: string, choke: boolean, mine: boolean): boolean {
  // Ъ192: стая уже у порта — с этим врагом не мирятся.
  if (mine && powersOf(game).includes(enemy) && holds(game, enemy, shipsOf(game, power)) && squeezes(game, power, enemy)) return true;
  if (!(conqueror(game, enemy) || (choke && powersOf(game).includes(enemy))) || !squeezes(game, power, enemy)) return false;
  if (!mine) return true;
  const ports = shipsOf(game, power).flatMap((s) => (s.mission?.kind === 'blockade' ? [s.mission.port] : []));
  return !ports.length || ports.includes(capitalOf(pol(game), enemy));
}

/** Ъ102: армии почти нет, или удара по врагу нет и не предвидится: его нет и у войска, каким оно станет, когда вылечится, — война ни к чему. */
export const pointless = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[], choke = false, purse?: number, mine = true): boolean =>
  !chokes(game, power, enemy, choke, mine) && (army.length < WEAK || !strikeOn(game, power, enemy, rested(game, army), purse));

/** Ы22: мириться вместе. С врагом бот мирится, только когда того же хотят все, кто с той и с другой стороны воюет как союзник: отдельный мир рвёт союз, а новый союз снова втягивает в те же войны (Ы34). Чужой казны не видно (Ъ6): у союзника считают одно войско. */
function waits(game: Game, power: PowerId, enemy: string): boolean {
  const state = dip(game);
  const tired = (p: PowerId, foe: string): boolean => pointless(game, p, foe, armyOf(game, p), false, p === power ? undefined : Infinity, p === power);
  // Ъ186: друг до друга не достать никому — войну кончают и без союзника: союз тогда кончится без штрафа (Ы22).
  const idle = powersOf(game).includes(enemy) && !reaches(game, power, enemy) && !reaches(game, enemy, power);
  // Вызов ещё без ответа: союзник вступит в войну в этот же ход.
  return (
    state.calls.some(({ victim, attacker }) => (victim === power && attacker === enemy) || (victim === enemy && attacker === power)) ||
    (!idle && (
    // Союзника не бросают, пока враг ещё может по нему ударить: отдельный мир кончает союз, а новый союз снова втягивает в те же войны (Ы34).
    alliesOf(state, power).some((f) => atWar(state, f, enemy) && !(tired(f, enemy) && powersOf(game).includes(enemy) && tired(enemy, f))) ||
    alliesOf(state, enemy).some((other) => atWar(state, power, other) && !tired(power, other))))
  );
}

/** Ъ54: держава в яме, а этот враг не слабее. */
export const sunk = (game: Game, power: PowerId, enemy: string, signs: readonly Sign[]): boolean => (signs.includes('capital') || signs.includes('land')) && strengthOf(game, enemy) >= strengthOf(game, power);

/** С кем мириться в этот ход. `army` — полки, не занятые в гарнизонах: удар считают по ним; `land` — приказы суши этого хода: по кому бьют, с тем не мирятся. */
export function truces(game: Game, power: PowerId, enemies: readonly string[], army: readonly Regiment[], character: Character, signs: readonly Sign[], leader: PowerId | null, land: readonly Order[]): Order[] {
  const { owners } = pol(game);
  const rivals = enemies.filter((e) => powersOf(game).includes(e));
  // Ъ23: против лидера остальные державы мирятся между собой.
  // Ъ136: в сговоре — тоже.
  const league = leagueOf(game);
  const sworn = (e: string): boolean => !!league?.members.includes(power) && league.members.includes(e as PowerId);
  const truce = (e: string): boolean => (leader !== null && e !== leader && rivals.includes(e)) || sworn(e);
  // Ъ54: из ямы — мир с каждым, кто не слабее.
  const pit = (e: string): boolean => sunk(game, power, e, signs);
  // Ъ102: враг сам предложил мир, а удара по нему нет ни в этот ход, ни в следующий — соглашаются, не дожидаясь, пока войско вылечится.
  const struck = (e: string): boolean => land.some((o) => o.order === 'attack' && owners[o.to as ProvinceId] === e);
  const asked = (e: string): boolean => dip(game).offers.some(([from, to]) => from === e && to === power) && !struck(e) && !strikeOn(game, power, e, army) && !chokes(game, power, e, !!character.choke, true);
  // Ъ136: с растущим, пока с ним воюет ещё кто-то, не мирятся, если своей столице ничто не грозит: связанные полки у границы нужны и тем, кто бьёт.
  const joint = signs.includes('capital') ? null : league?.members.includes(power) ? league.foe : null;
  return enemies.filter((e) => e !== joint && !chasing(game, power, e)).filter((e) => truce(e) || pit(e) || ((asked(e) || pointless(game, power, e, army, character.choke)) && !waits(game, power, e))).map((to) => ({ power, order: 'peace', to }));
}
