// Атаки хода (Ч3–Ч6, Ч19–Ч21, Ш13, Ю5): кто с кем и в каком порядке бьётся, кто входит, возвращается и гибнет.
// Сам бой — battle.ts. Новых владельцев записывает politics, уровень форта — civilians, по событиям отсюда.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { borders, type ProvinceId } from '../../board/index.ts';
import { MEDALS, REGIMENTS } from '../../content/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { CIVILIANS, fortOf, type CiviliansState } from '../civilians/api.ts';
import { noWarWith, type Pact } from '../diplomacy/api.ts';
import { POLITICS, hostOf, playing, type PoliticsState } from '../politics/api.ts';
import { TECHNOLOGY, gunsOf, type TechnologyState } from '../technology/api.ts';
import { turnOrder } from '../trade/api.ts';
import { medalsOf, type ArmyState, type Battle, type Captured, type Died, type Marched, type Medal, type Regiment } from './api.ts';
import { battle } from './battle.ts';
import { diceOf } from './luck.ts';
import type { Move } from './march.ts';

/** Ч3: все полки державы, идущие в одну область. */
interface Army {
  readonly power: PowerId;
  readonly to: ProvinceId;
  readonly moves: Move[];
}

/** Ч3, Ч5: армии хода по инициативе; при равной — по очереди Б3. */
function armiesOf(attacks: readonly Move[], regiments: readonly Regiment[], row: readonly PowerId[]): Army[] {
  const armies: Army[] = [];
  for (const move of attacks) {
    const army = armies.find((a) => a.power === move.power && a.to === move.to);
    if (army) army.moves.push(move);
    else armies.push({ power: move.power, to: move.to, moves: [move] });
  }
  const initiative = ({ moves }: Army): number => {
    const speeds = moves.flatMap((m) => m.names).map((id) => REGIMENTS[regiments.find((r) => r.id === id)!.kind].speed);
    return Math.floor(speeds.reduce((sum, n) => sum + n, 0) / speeds.length);
  };
  return armies.sort((a, b) => initiative(b) - initiative(a) || row.indexOf(a.power) - row.indexOf(b.power));
}

/** Ю5, Ч6, Й17: почему атака на область этого владельца не состоится. */
export function calledOff(ctx: PhaseCtx<ArmyState>, power: PowerId, to: ProvinceId, owner: string | null): string | null {
  const friend = noWarWith(ctx, power, to, owner);
  if (friend === null) return null;
  const pact = ctx.events.some(({ type, data }) => type === 'diplomacy/peace' && [power, friend].includes((data as Pact).power) && [power, friend].includes((data as Pact).to));
  return pact ? 'мир' : 'область сменила владельца';
}

/** Считает атаки; `start` — полки после переходов (Ш11). */
export function campaign(ctx: PhaseCtx<ArmyState>, start: readonly Regiment[], attacks: readonly Move[]): { regiments: Regiment[]; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let regiments = [...start];
  const politics = ctx.read<PoliticsState>(POLITICS);
  const owners: Record<ProvinceId, string> = { ...politics.owners };
  const land = ctx.read<CiviliansState>(CIVILIANS);
  const forts = new Map([...ctx.board.provinces.values()].map(({ id, town }) => [id, town === null ? 0 : fortOf(land, town)]));
  /** Ч4: ушли в атаку и области, где записаны, не защищают. */
  const away = new Set(attacks.flatMap((m) => m.names));
  const bury = (dead: readonly Regiment[], reason: Died['reason']): void => {
    for (const { id, owner } of dead) events.push({ type: 'army/died', data: { power: owner, regiment: id, reason } satisfies Died });
    regiments = regiments.filter((r) => !dead.some((d) => d.id === r.id));
  };

  for (const { power, to, moves } of armiesOf(attacks, regiments, turnOrder(playing(ctx.board, ctx.settings, politics), ctx.turn))) {
    const owner = owners[to] ?? null;
    const reason = calledOff(ctx, power, to, owner);
    if (reason) {
      for (const { order } of moves) events.push({ type: 'army/orderDropped', data: { order, reason } });
      continue;
    }
    const defender = owner === null ? null : hostOf(politics, owner); // Й41: в колонии стоят полки хозяина
    const names = new Set(moves.flatMap((m) => m.names));
    const from = [...new Set(regiments.filter((r) => names.has(r.id)).map((r) => r.province))].sort((a, b) => a - b);
    const defends = (r: Regiment): boolean => r.province === to && !away.has(r.id);
    const fort = forts.get(to)!;
    const { roll, luck } = diceOf(ctx.rng); // Ч17
    const { won, rounds, losses, silenced, bloody } = battle(regiments.filter((r) => names.has(r.id)), regiments.filter(defends), fort, gunsOf(ctx.read<TechnologyState>(TECHNOLOGY), defender), roll);
    forts.set(to, silenced ? fort - 1 : fort); // Ч21
    const after = new Map(losses.map((l) => [l.regiment, l.to]));
    // Ш13: победил ли полк; бескровный бой не считается.
    const reward = (r: Regiment): number => (bloody ? (names.has(r.id) === won ? MEDALS.won : MEDALS.lost) : 0);
    const before = new Map(regiments.map((r) => [r.id, r]));
    regiments = regiments.map((r) => (after.has(r.id) ? { ...r, losses: after.get(r.id)!, points: r.points + reward(r) } : r));
    events.push({ type: 'army/battle', data: { province: to, from, attacker: power, defender, won, rounds, losses, fort: { from: fort, to: forts.get(to)! }, luck } satisfies Battle });
    bury(regiments.filter((r) => r.losses >= 100), 'бой'); // Ш14: четыре медали держатся, пока полк жив
    if (won) {
      // Ч19: защитник бежит в соседнюю свою область; некуда — гибнет.
      const fled = new Map<ProvinceId, Regiment[]>();
      for (const r of regiments.filter(defends)) {
        const refuge = refugeOf(ctx.board, politics, owners, to, r.owner);
        if (refuge !== null) fled.set(refuge, [...(fled.get(refuge) ?? []), r]);
      }
      const gone = new Set([...fled.values()].flat().map((r) => r.id));
      bury(regiments.filter((r) => defends(r) && !gone.has(r.id)), 'бой');
      regiments = regiments.map((r) => (gone.has(r.id) ? { ...r, province: [...fled].find(([, list]) => list.some((f) => f.id === r.id))![0] } : r));
      for (const [refuge, list] of fled) events.push({ type: 'army/marched', data: { power: list[0]!.owner, regiments: list.map((r) => r.id), from: to, to: refuge } satisfies Marched });
      regiments = regiments.map((r) => (names.has(r.id) ? { ...r, province: to } : r));
      for (const id of names) away.delete(id); // вошли и уже защищают
      owners[to] = power;
      events.push({ type: 'army/captured', data: { power, from: owner, province: to } satisfies Captured });
    } // Ч20: после неудачи разбитые не гибнут — бегут домой и лечатся
    for (const { id, owner: power, points } of regiments)
      if (medalsOf(points) > medalsOf(before.get(id)!.points)) events.push({ type: 'army/medal', data: { power, regiment: id, medals: medalsOf(points) } satisfies Medal });
  }
  // Ч20: возвращаются после всех боёв, и разбитые тоже; дом уже чужой — в соседнюю с ним свою область (Ч19), а нет такой — погибают.
  const homeless = regiments.filter((r) => away.has(r.id) && hostOf(politics, owners[r.province] ?? '') !== r.owner);
  const refuge = new Map(homeless.map((r) => [r.id, refugeOf(ctx.board, politics, owners, r.province, r.owner)]));
  bury(homeless.filter((r) => refuge.get(r.id) === null), 'некуда вернуться');
  regiments = regiments.map((r) => (refuge.get(r.id) != null ? { ...r, province: refuge.get(r.id)! } : r));
  return { regiments, events };
}

/** Ч19: куда бежит полк владельца `owner` из взятой области — соседняя по суше область его же (или колония его хозяина), с меньшим номером; нет — null. */
function refugeOf(board: PhaseCtx<ArmyState>['board'], politics: PoliticsState, owners: Readonly<Record<ProvinceId, string>>, from: ProvinceId, owner: string): ProvinceId | null {
  const own = (p: ProvinceId): boolean => owners[p] !== undefined && (owners[p] === owner || hostOf(politics, owners[p]!) === owner);
  const near = [...board.provinces.keys()].filter((p) => p !== from && own(p) && borders(board, from, p));
  return near.length ? Math.min(...near) : null;
}
