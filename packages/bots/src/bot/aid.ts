// Помощь союзнику (Ъ184–Ъ186): до кого держава достанет, с кем из врагов бьётся не одна.
import type { Game, PowerId } from '@imp/rules';
import { portZone, type ProvinceId } from '@imp/rules/board';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import type { Regiment } from '@imp/rules/modules/army';
import { stepsBetween } from '@imp/rules/modules/navy';
import { capitalOf, newWorld } from '@imp/rules/modules/politics';
import { dip, homeOf, islander, neighboursOf, pol, powersOf } from './parts.ts';
import { campaign } from './campaign.ts';
import { WEAK, armyOf } from './force.ts';
import { homeGuard } from './garrison.ts';
import { locks } from './rear.ts';
import { landing } from './sea.ts';
import { rivalsNear, shoreOf, strengthOf } from './threat.ts';

/** Ъ184: достанет ли держава до другой: есть граница или берег, к которому доплывёт её флот. Новый Свет не в счёт: его видят не все одинаково (Ъ4), а о союзе решают оба разом. */
export function reaches(game: Game, power: PowerId, foe: PowerId): boolean {
  const { owners } = pol(game);
  const far = newWorld(game.state.settings);
  const land = [...game.board.provinces.keys()].filter((p) => owners[p] === foe && !far.has(p));
  if (land.some((p) => neighboursOf(game.board, p).some((n) => owners[n] === power && !far.has(n)))) return true;
  if (portZone(game.board, capitalOf(pol(game), power)) === null) return false;
  const sails = (to: ProvinceId): boolean => { const zone = shoreOf(game, to); return zone !== null && stepsBetween(game.board, pol(game), power, 'home', zone) !== null; };
  return land.some(sails);
}

/** Ъ184, Ъ185: за море уходит не больше такой доли войска и не меньше стольких полков: остальные держат дом и границу. */
const ABROAD = 1 / 2;
const LEAST = 3;
/** Кто может уплыть: у острова — кроме тех, кто держит столицу от десанта (Ъ60). Сперва стоящие в столице: кого выбрали, тот и в следующий ход первый. */
function sailors(game: Game, power: PowerId, army: readonly Regiment[]): Regiment[] {
  const home = homeOf(game, power);
  const guard = islander(game, power) ? homeGuard(game, power, army) : [];
  const most = islander(game, power) ? army.length : Math.floor(army.length * ABROAD);
  const ready = army.filter((r) => !guard.includes(r)).sort((a, b) => Number(b.province === home) - Number(a.province === home) || a.losses - b.losses).slice(0, most);
  return ready.length < LEAST ? [] : ready;
}

/** Ъ184: есть ли чем ударить по державе: вылеченное войско берёт у неё область по суше или с моря — наверняка (Ъ195), — или флот запрёт её столицу. Чужой казны не видно (Ъ6), поэтому она не в счёт. */
export function harms(game: Game, power: PowerId, foe: PowerId): boolean {
  if (!reaches(game, power, foe)) return false;
  // Ъ186: кто уже воюет с другой державой, тому к этому врагу послать можно половину войска — ближнюю.
  const all = armyOf(game, power);
  const { owners } = pol(game);
  const near = (r: Regiment): number => Number(neighboursOf(game.board, r.province).some((p) => owners[p] === foe));
  const army = foesOf(game, power).some((f) => f !== foe) ? [...all].sort((a, b) => near(b) - near(a)).slice(0, Math.floor(all.length * ABROAD)) : all;
  return locks(game, power, foe) || (army.length >= WEAK && (!!campaign(game, power, [foe], army.map((r) => ({ ...r, losses: 0 }))) || !!landing(game, power, [foe], sailors(game, power, all).map((r) => ({ ...r, losses: 0 })))?.sure));
}

/** Ъ184: кто рядом с державой и сильнее её войска (Ъ11): от них союзник и защищает. */
const menacing = (game: Game, power: PowerId): PowerId[] => rivalsNear(game, power).filter((p) => strengthOf(game, p) > armyOf(game, power).length);

/** Ъ184: пока полков меньше, ударить нечем никому, а союз бережёт от нападения: хватает того, что до врага можно дойти или доплыть. */
const GROWN = 6;

/** Ъ184: годится ли держава в союзники другой: есть чем ударить по каждому, с кем та воюет, — в её войны вступают сразу (Ы34), — и хотя бы по одному, кто ей грозит. */
export function helps(game: Game, power: PowerId, friend: PowerId): boolean {
  const others = (list: PowerId[]): PowerId[] => list.filter((f) => f !== power);
  const threats = others(menacing(game, friend));
  const able = (f: PowerId): boolean => (armyOf(game, power).length < GROWN ? reaches(game, power, f) : harms(game, power, f));
  return others(foesOf(game, friend)).every((f) => harms(game, power, f)) && (!threats.length || threats.some(able));
}

/** Державы, с которыми держава воюет. */
export const foesOf = (game: Game, power: PowerId): PowerId[] => powersOf(game).filter((p) => p !== power && atWar(dip(game), power, p));

/** Ъ185: враги, с которыми воюет и союзник: по ним бьют вместе. */
export const sharedFoes = (game: Game, power: PowerId): PowerId[] => foesOf(game, power).filter((f) => alliesOf(dip(game), power).some((a) => atWar(dip(game), a, f)));

/** Ъ185: союзник бьётся с тем, до кого по суше не дойти, а своё войско занято у границы другим врагом: кто плывёт бить общего врага. Пусто — плыть некому или не на чем, либо высадка не берёт ничего. */
export function expedition(game: Game, power: PowerId, foes: readonly PowerId[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean): Regiment[] {
  if (!foes.length) return [];
  const plan = landing(game, power, foes, sailors(game, power, army), undefined, shut);
  return plan ? plan.force.slice(0, Math.max(plan.enough, LEAST)) : [];
}
