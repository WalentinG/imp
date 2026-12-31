// Осада (Ъ103): цель не берётся за один бой, но каждый бой, в котором разбиты пушки или проломлена стена, сбивает форту уровень (Ч21), кто бы ни победил, — её берут за два-три боя, волнами.
import type { Game } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { REST } from '@imp/rules/content';
import { deployed, type BattleResult, type Regiment } from '@imp/rules/modules/army';
import { battleLimit } from '@imp/rules/modules/technology';
import { armyOf, careful, fortIn, isFit, postedIn } from './force.ts';
import { pol, powersOf, tec } from './parts.ts';
import { lineups } from './tactics.ts';

/** Ъ103: дольше осаду не считают: за три хода партия уже другая. */
export const SIEGE = 3;

const after = (side: readonly Regiment[], result: BattleResult): Regiment[] => side.map((r) => ({ ...r, losses: result.losses.find((l) => l.regiment === r.id)?.to ?? r.losses }));
const rested = (r: Regiment): Regiment => ({ ...r, losses: Math.max(0, r.losses - REST) });

/** Ъ103: кто придёт на помощь осаждённым ко второму бою: держава переводит полки в любую свою область за ход (Ш10) — все её годные; страна и племя полков не двигают. */
export const relief = (game: Game, to: ProvinceId): Regiment[] => {
  const owner = pol(game).owners[to];
  return owner !== undefined && powersOf(game).includes(owner) ? armyOf(game, owner).filter((r) => r.province !== to) : [];
};

/** Наименьшая волна из `pool`, которая сбивает форту уровень: орудия и заслон через одного (пролом, Ъ82). */
function wave(game: Game, pool: readonly Regiment[], theirs: readonly Regiment[], to: ProvinceId, fort: number, limit: number): { force: Regiment[]; result: BattleResult } | null {
  const line = lineups(pool).at(-2) ?? [...pool];
  for (let n = 2; n <= Math.min(limit, line.length); n++) {
    const force = line.slice(0, n);
    const result = careful(game, force, theirs, to, fort);
    if (result.silenced) return { force, result };
  }
  return null;
}

/** Ъ103: осада области полками `ready`: кого послать в этот ход и за сколько боёв её возьмут; null — не взять и за три, осада не в пользу бота. Каждый ход — либо все сильнейшие берут область, либо наименьшая волна сбивает форту уровень, а брать идут следующие: кто бился, не лечится, кто ждал — лечится (Ш9). Ко второму бою к защитникам встаёт помощь (Ъ103); `braced` — помощь, которая там уже к первому: так считают удар, о котором враг знает заранее (Ъ101). Случай — немного против нас (Ъ71). */
export function besiegers(game: Game, ready: readonly Regiment[], to: ProvinceId, braced?: readonly Regiment[]): { force: Regiment[]; battles: number } | null {
  let fort = fortIn(game, to);
  if (!ready.length || !fort) return null;
  const limit = battleLimit(tec(game), ready[0]!.owner);
  const help = braced ?? relief(game, to);
  let [pool, theirs] = [ready.filter(isFit), [...postedIn(game, to), ...(braced ?? [])]];
  let first: Regiment[] | null = null;
  for (let n = 1; n <= SIEGE && pool.length; n++) {
    const all = deployed(pool, limit) as Regiment[];
    if (careful(game, all, theirs, to, fort).won) return { force: first ?? all, battles: n };
    const blow = fort && n < SIEGE ? wave(game, pool, theirs, to, fort, limit) : null;
    if (!blow) return null;
    first ??= blow.force;
    const fought = new Set(blow.force.map((r) => r.id));
    pool = after(pool, blow.result).map((r) => (fought.has(r.id) ? r : rested(r))).filter(isFit);
    theirs = [...after(theirs, blow.result), ...(n === 1 && !braced ? help : [])];
    fort--;
  }
  return null;
}
