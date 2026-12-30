// Атаки хода (Ч3–Ч6, Ч19–Ч24, Ш13, Ю5): кто с кем и в каком порядке бьётся, кто входит, возвращается и гибнет.
// Сам бой — battle.ts, куда и когда отходят — retreat.ts. Новых владельцев записывает politics, уровень форта — civilians, по событиям отсюда.

import type { GameEvent, PowerId } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { MEDALS, REGIMENTS } from '../../content/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { CIVILIANS, fortOf, type CiviliansState } from '../civilians/api.ts';
import { noWarWith, type Pact } from '../diplomacy/api.ts';
import { NAVY, type NavyState } from '../navy/api.ts';
import { POLITICS, capitalOf, hostOf, playing, type PoliticsState } from '../politics/api.ts';
import { TECHNOLOGY, gunsOf, type TechnologyState } from '../technology/api.ts';
import { turnOrder } from '../trade/api.ts';
import { isBroken, medalsOf, type ArmyState, type Battle, type Captured, type Died, type Marched, type Medal, type Regiment } from './api.ts';
import { battle, unhurt, type BattleResult } from './battle.ts';
import { limitsOf } from './deploy.ts';
import { diceOf } from './luck.ts';
import type { Move } from './march.ts';
import { fieldOf } from './ground.ts';
import { escaped, hopelessAttack, hopelessDefence, refugeIn } from './retreat.ts';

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

  const refuge = refugeIn(ctx.board, politics, ctx.read<NavyState>(NAVY), owners);
  const powers = playing(ctx.board, ctx.settings, politics);

  for (const { power, to, moves } of armiesOf(attacks, regiments, turnOrder(powers, ctx.turn))) {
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
    const science = ctx.read<TechnologyState>(TECHNOLOGY);
    const guns = gunsOf(science, defender);
    const ours = regiments.filter((r) => names.has(r.id));
    const theirs = regiments.filter(defends);
    // Ч22: страны и племена свою землю не бросают, столицу — никто.
    const mayLeave = (): boolean => defender !== null && powers.includes(defender) && ctx.board.cells[capitalOf(politics, owner!)]!.province !== to
      && theirs.some((r) => !isBroken(r)) && refuge.find(to, theirs).size === theirs.length;
    const field = { ...fieldOf(ctx.board, to, ours), limits: limitsOf(science, power, defender) }; // Ч44, Ч45, Ч47
    const withdrew = hopelessAttack(ours, theirs, fort, guns, field) ? 'attacker' : mayLeave() && hopelessDefence(ours, theirs, fort, guns, field) ? 'defender' : null;
    const { won, rounds, losses, reserve, silenced, bloody, fell } = withdrew === 'attacker' ? standoff(ours, theirs) : clash(ours, theirs, withdrew === 'defender', (enemy) => battle(ours, enemy, fort, guns, roll, field));
    forts.set(to, silenced ? fort - 1 : fort); // Ч21
    const after = new Map(losses.map((l) => [l.regiment, l.to]));
    // Ш13: победил ли полк; бескровный бой и запас (Ч47) не считаются.
    const reward = (r: Regiment): number => (bloody && !reserve.includes(r.id) ? (names.has(r.id) === won ? MEDALS.won : MEDALS.lost) : 0);
    const before = new Map(regiments.map((r) => [r.id, r]));
    regiments = regiments.map((r) => (after.has(r.id) ? { ...r, losses: after.get(r.id)!, points: r.points + reward(r) } : r));
    events.push({ type: 'army/battle', data: { province: to, from, attacker: power, defender, won, rounds, losses, fort: { from: fort, to: forts.get(to)! }, ...(fell && { fell }), ...(!fort && field.ground && { ground: field.ground }), ...(field.landing && { landing: true as const }), luck, ...(withdrew && { withdrew }), ...(reserve.length && { reserve }) } satisfies Battle });
    if (won) {
      regiments = regiments.map((r) => (names.has(r.id) ? escaped(r) : r)); // Ч23: поле за ними
      // Ч19, Ч24: защитник уходит в свою область или на корабли; некуда — гибнет.
      const fleeing = regiments.filter(defends);
      const gone = refuge.take(to, fleeing);
      bury(fleeing.filter((r) => !gone.has(r.id)), 'бой');
      regiments = regiments.map((r) => (gone.has(r.id) ? { ...escaped(r), province: gone.get(r.id)! } : r));
      for (const shelter of new Set(gone.values())) events.push({ type: 'army/marched', data: { power: fleeing[0]!.owner, regiments: fleeing.filter((r) => gone.get(r.id) === shelter).map((r) => r.id), from: to, to: shelter } satisfies Marched });
      regiments = regiments.map((r) => (names.has(r.id) ? { ...r, province: to } : r));
      for (const id of names) away.delete(id); // вошли и уже защищают
      owners[to] = power;
      events.push({ type: 'army/captured', data: { power, from: owner, province: to } satisfies Captured });
    } else regiments = regiments.map((r) => (names.has(r.id) || defends(r) ? escaped(r) : r)); // Ч20, Ч23: атакующие бегут домой, защитники остались у себя
    for (const { id, owner: power, points } of regiments)
      if (medalsOf(points) > medalsOf(before.get(id)!.points)) events.push({ type: 'army/medal', data: { power, regiment: id, medals: medalsOf(points) } satisfies Medal });
  }
  // Ч20: возвращаются после всех боёв, и разбитые тоже; дом уже чужой — отходят, как в Ч19 и Ч24, а некуда — погибают.
  const homeless = regiments.filter((r) => away.has(r.id) && hostOf(politics, owners[r.province] ?? '') !== r.owner);
  const shelter = new Map<string, ProvinceId>();
  for (const key of new Set(homeless.map((r) => `${r.owner}|${r.province}`))) {
    const group = homeless.filter((r) => `${r.owner}|${r.province}` === key);
    for (const [id, province] of refuge.take(group[0]!.province, group)) shelter.set(id, province);
  }
  bury(homeless.filter((r) => !shelter.has(r.id)), 'некуда вернуться');
  regiments = regiments.map((r) => (shelter.has(r.id) ? { ...r, province: shelter.get(r.id)! } : r));
  return { regiments, events };
}

/** Ч22: атакующие ушли — никто не пострадал. */
const standoff = (ours: readonly Regiment[], theirs: readonly Regiment[]): BattleResult => ({ won: false, rounds: 0, losses: [...unhurt(ours), ...unhurt(theirs)], reserve: [], silenced: false, bloody: false });

/** Бой; ушли защитники (Ч22) — бьются одни пушки форта, а ушедшие названы без потерь. */
function clash(ours: readonly Regiment[], theirs: readonly Regiment[], left: boolean, fight: (enemy: readonly Regiment[]) => BattleResult): BattleResult {
  if (!left) return fight(theirs);
  const result = fight([]);
  return { ...result, losses: [...result.losses, ...unhurt(theirs)] };
}
