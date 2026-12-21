// Отчёт о бое (как «Отчёты о боях» Imperialism II): стороны, полки с потерями до и после, форт и раунды. DOM нет.
import { isRegiment } from '@imp/rules/content';
import { ARMY, type ArmyState, type Battle, type Died } from '@imp/rules/modules/army';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { knowledge } from './unknown.ts';

/** Полк в бою. Потери 0–100: 100 — полка больше нет. */
export interface Troop {
  readonly id: string;
  readonly kind: string;
  readonly from: number;
  readonly to: number;
  /** Погиб в этом ходу. */
  readonly lost: boolean;
}

export interface Side {
  /** Держава, малая страна или племя; null — ничья область. */
  readonly who: string | null;
  readonly name: string;
  readonly won: boolean;
  readonly troops: readonly Troop[];
}

export interface BattleView {
  /** Имя области — как в итоге хода. */
  readonly place: string;
  readonly cell?: { readonly x: number; readonly y: number };
  readonly rounds: number;
  /** Форт защитника до боя и после; 0 — форта нет. */
  readonly fort: Battle['fort'];
  readonly attacker: Side;
  readonly defender: Side;
}

/** `portugal-pikemen-1` → хозяин при найме и вид. Имя полка не меняется, даже если он сменил вид или хозяина (Ш12). */
export function readRegiment(id: string): { owner: string; kind: string } {
  const parts = id.split('-');
  return { owner: parts.slice(0, -2).join('-'), kind: parts.at(-2) ?? id };
}

/** Бой из итога хода глазами игрока: вид и хозяин полка — по видимым полкам, у погибших и невидимых — по имени. */
export function battleView(party: Party, battle: Battle): BattleView {
  const { me } = party;
  const seen = seenOf(party);
  const known = knowledge(party);
  const alive = new Map(((seen.state.modules[ARMY] as ArmyState | undefined)?.regiments ?? []).map((r) => [r.id, r]));
  /** Хозяин погибшего: событие о гибели его называет; бой о нём и так знают все. */
  const dead = new Map(party.events.filter((e) => e.type === 'army/died').map((e) => [(e.data as Died).regiment, (e.data as Died).power]));
  const troops = battle.losses.map(({ regiment, from, to }) => {
    const now = alive.get(regiment);
    const named = readRegiment(regiment);
    const lost = !now && dead.has(regiment);
    const kind = now?.kind ?? (isRegiment(named.kind) ? named.kind : 'pikemen');
    return { troop: { id: regiment, kind, from, to: lost ? 100 : to, lost }, owner: now?.owner ?? dead.get(regiment) ?? named.owner };
  });
  // Сперва в списке атакующие, потом защитники: сторона — по хозяину у первого же полка не атакующего.
  const split = troops.findIndex(({ owner }) => owner !== battle.attacker);
  const cut = split < 0 ? troops.length : split;
  const side = (who: string | null, won: boolean, list: typeof troops): Side => ({ who, name: who ? known.name(who) : 'ничья область', won, troops: list.map((t) => t.troop) });
  const cell = provinceCell(seen, me, battle.province);
  return {
    place: provinceName(seen, me, battle.province),
    ...(cell ? { cell } : {}),
    rounds: battle.rounds,
    fort: battle.fort,
    attacker: side(battle.attacker, battle.won, troops.slice(0, cut)),
    defender: side(battle.defender, !battle.won, troops.slice(cut)),
  };
}
