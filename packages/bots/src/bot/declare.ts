// Кому и когда объявлять войну (Ъ9, Ъ23, Ъ24, Ъ64, Ъ76, Ъ86–Ъ93, Ъ101, Ъ133, Ъ134).
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import type { Character } from '../character.ts';
import { armyOf } from './force.ts';
import { campaign } from './campaign.ts';
import { garrison } from './garrison.ts';
import { sparedMinors } from './hunt.ts';
import { sworn } from './league.ts';
import { landTarget } from './land.ts';
import { beset, menace, pinnedBy, risingOf } from './leader.ts';
import { appeal } from './path.ts';
import { dip, homeOf, islander, minorsOf, overland, powersOf, shelf, tec } from './parts.ts';
import { landing, landings } from './sea.ts';
import { conqueror, squeezes, tied } from './rear.ts';
import { strengthOf } from './threat.ts';

/** Кому воевать только морем, тому хватает армии меньше на столько полков: пустую область под одним фортом берут и пятеро. Остальным — нет: иначе на остров весь материк нападает раньше, чем друг на друга. */
const LIGHTER = 2;

/** Ъ64: с этой доли своего срока бот уже воюет с соседом по суше, которого берёт наверняка. */
const EARLY = 2 / 5;
/** Ъ64, Ъ76: во столько раз сильнее надо быть, чтобы раньше срока напасть на державу. */
const TWICE = 2;
/** Ъ76: с такой армией плывут к слабому, не дожидаясь своего срока и порога. */
const RAIDERS = 4;

/** Ъ101: денег к объявлению войны — на столько походов: на первый удар и на следующий за ним. */
const FOLLOW = 2;

/** Ъ86: до этого хода столиц держав не берут: проигравший в начале ещё может подняться. */
const GRACE = 25;
export const spares = (game: Game) => (to: ProvinceId): boolean => game.state.turn < GRACE && powersOf(game).some((p) => homeOf(game, p) === to);

/** Одна война за раз, и только с тем, кто слабее: союзники в счёт с обеих сторон (Ъ9, Ъ10), — и у кого есть что взять: сосед, а нет его — страна или держава за морем. Вторую войну начинают, только если `enemies` не достать, а победа за морем верная. Союзников и друзей бот не трогает. Есть лидер — из держав бьют только его и раньше малых стран (Ъ23), но и против него нужен перевес (Ъ24). */
export function declare(game: Game, power: PowerId, army: readonly Regiment[], character: Character, enemies: readonly string[]): Order[] {
  if (game.state.turn < EARLY * character.since) return [];
  const early = game.state.turn < character.since;
  // Ъ194: с кем через ход всё равно помирятся, на того не нападают.
  const friends = [power, ...enemies, ...alliesOf(dip(game), power), ...sparedMinors(game, power)];
  const spared = [...friends, ...powersOf(game).filter((p) => p !== power && sworn(game, power, p))];
  const weaker = (p: string): boolean => !spared.includes(p) && strengthOf(game, power) + tied(game, power, p) > strengthOf(game, p);
  const leader = menace(game, power);
  // Ъ86: натиск меряет не всю силу державы, а бой за область: хватает и равных полков.
  const bold = (p: string): boolean => !!character.rush && !spared.includes(p) && army.length >= RAIDERS && army.length >= armyOf(game, p).length;
  const rivals = powersOf(game).filter((p) => (weaker(p) || bold(p)) && (!leader || p === leader));
  // Расчётливый берёт сперва того, кто уже воюет (Ъ19). При равной силе — по месту столицы, а не по номеру в списке.
  // Ъ89: растущего бьют раньше прочих; Ъ90: того, с кем уже воюет союзник, — следом; хищник — сперва малых (Ъ86).
  const rising = character.press ? risingOf(game) : null;
  // Ъ133: растущего, который уже связан другой войной, бьют и без повадки: слабый не лезет один, а присоединяется.
  const joint = beset(game, power);
  const pinned = (p: string): boolean => !!character.pincer && rivals.includes(p) && alliesOf(dip(game), power).some((a) => atWar(dip(game), a, p));
  const first = (p: string): number => (p === rising ? 4 : 0) + (p === joint ? 3 : 0) + (pinned(p) ? 2 : 0) + (character.minorsFirst && !rivals.includes(p) ? 1 : 0);
  const shut = spares(game);
  // Ъ101: войну — только под готовый удар: цель, состав, который возьмёт её, даже когда враг стянет к ней все полки, и деньги на поход (Ч29).
  const purse = shelf(game, power).money;
  const struck = (p: string): boolean => {
    const guard = powersOf(game).includes(p) ? garrison(game, power, [p], army, [homeOf(game, power)]).get(homeOf(game, power)) ?? [] : [];
    // Полки врага, занятые другими державами, к цели не придут (Ъ79, Ъ90).
    // Ъ134: растущий стережёт много земли — к цели он стянет не больше половины полков, а связана половина другой войной — никого.
    const tiedUp = pinnedBy(game, power, p);
    const half = armyOf(game, p).length / 2;
    const pinned = p !== risingOf(game) ? tiedUp : tiedUp >= half ? Infinity : Math.floor(half);
    return !!campaign(game, power, [p], army.filter((r) => !guard.includes(r)), shut, purse / FOLLOW, pinned);
  };
  const paid = (p: string): boolean => { const plan = landing(game, power, [p], army, undefined, shut); return !!plan && attackCost(tec(game), power, plan.force.slice(0, plan.enough)) <= purse; };
  const busy = (p: string): number => Number(character.sly && powersOf(game).some((q) => q !== p && atWar(dip(game), q, p)));
  const weakest = (list: string[]): string | undefined => list.sort((a, b) => Number(b === leader) - Number(a === leader) || first(b) - first(a) || busy(b) - busy(a) || appeal(game, power, b) - appeal(game, power, a) || strengthOf(game, a) - strengthOf(game, b) || homeOf(game, a) - homeOf(game, b))[0];
  // Й16: племени войну не объявляют.
  const tribes = tribesOnMap(game.state.settings);
  const foes = [...rivals, ...minorsOf(game).filter((m) => weaker(m) && !tribes.includes(m))];
  const grown = !early && army.length >= character.army - (islander(game, power) ? LIGHTER : 0);
  // Ъ76: раньше срока за море — к малой стране или к державе вдвое слабее.
  const easy = (p: string): boolean => army.length >= RAIDERS && (!rivals.includes(p) || strengthOf(game, power) >= TWICE * strengthOf(game, p));
  const overseas = (list: string[]): string[] => list.filter((p) => (grown || easy(p) || (conqueror(game, p) && army.length >= RAIDERS)) && paid(p));
  // Ъ64: малая страна полков не двигает, поэтому хватает расчёта боя; с державой — порог армии, а раньше срока — двойной перевес.
  // Ъ79: завоевателю в спину бьют, не дожидаясь ни своего срока, ни порога армии.
  const ready = (p: string): boolean => !rivals.includes(p) || ((conqueror(game, p) || pinned(p) || p === joint) && army.length >= RAIDERS) || (early && !character.rush ? strengthOf(game, power) >= TWICE * strengthOf(game, p) : army.length >= character.army);
  // Ъ93: малая страна в ответ не бьёт, поэтому война с ней не мешает напасть на державу.
  const engaged = enemies.some((e) => powersOf(game).includes(e));
  const near = engaged ? [] : foes.filter((p) => (!enemies.length || rivals.includes(p)) && ready(p) && struck(p));
  // За морем малая страна раньше державы: у неё нет союзников с флотом, а полки стоят в столице. Война с тем, кого не достать, второй войне не мешает, если победа за морем верная.
  const sure = overseas(foes).filter((p) => landing(game, power, [p], army, undefined, shut)!.sure);
  // Ъ101: вторую войну за морем со страной начинают, только когда по нынешним врагам нет ни похода, ни верной высадки (Ъ97); какая высадка годится — Ъ97–Ъ99.
  const stuck = enemies.every((e) => !campaign(game, power, [e], army, shut) && !landings(game, power, [e], army, undefined, shut).some((plan) => plan.sure));
  const prey = weakest(near) ?? (stuck ? weakest(sure.filter((p) => p === leader || !rivals.includes(p))) : undefined) ?? (enemies.length ? undefined : weakest(sure) ?? weakest(overseas(foes)));
  // Ъ80: до завоевателя не дойти, но флот его запрёт.
  const choked = prey || enemies.length ? undefined : weakest(powersOf(game).filter((p) => !spared.includes(p) && (!leader || p === leader) && (conqueror(game, p) || character.choke || p === risingOf(game)) && (rivals.includes(p) || !overland(game, power).has(homeOf(game, p))) && squeezes(game, power, p)));
  // Ъ92: союзника бьют, только когда больше некого, а его столицу берут уже сейчас.
  const friend = !character.betray || early || shut(homeOf(game, power)) || prey || choked || enemies.length ? undefined
    : alliesOf(dip(game), power).find((a) => army.length > armyOf(game, a).length && landTarget(game, power, [a], army)?.to === homeOf(game, a));
  const to = prey ?? choked ?? friend;
  return to ? [{ power, order: 'war', to }] : [];
}
