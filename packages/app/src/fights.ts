// Бои хода для листа «Бои»: свои первыми (сперва — где напали на игрока), за ними чужие захваты и прочие чужие бои. Одинаковые полки и корабли с одной судьбой — одной картинкой с числом. DOM нет.
import type { Battle } from '@imp/rules/modules/army';
import type { Battle as SeaBattle } from '@imp/rules/modules/navy';
import type { Good } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { battleView, readRegiment, type BattleView, type Fate, type Troop } from './battleView.ts';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import { seaRaids } from './raids.ts';
import { knowledge } from './unknown.ts';

export interface Crew {
  readonly group: 'regiments' | 'ships';
  readonly kind: string;
  readonly n: number;
  /** Средняя сила до боя и после, 0–100. */
  readonly before: number;
  readonly after: number;
  readonly fate: Fate;
  readonly medal: boolean;
}
export interface Camp {
  readonly who: string | null;
  readonly name: string;
  readonly role: string;
  /** «без потерь», «погибло 2 из 5», «отступило 2 · повезло». */
  readonly toll: string;
  readonly crews: readonly Crew[];
}
export interface Fight {
  /** Номер области; у морского боя — `sea:зона`, у перехвата и погони — `raid:…`, `chase:…`. */
  readonly id: string;
  readonly place: string;
  readonly verdict: string;
  /** Для игрока: хорошо, плохо или не его дело. */
  readonly tone: 'good' | 'bad' | 'far';
  /** Клетка мечей на карте; у моря её нет. */
  readonly cell?: { readonly x: number; readonly y: number };
  readonly overseas: boolean;
  readonly camps: readonly [Camp, Camp];
  readonly lost: { readonly mine: number; readonly theirs: number };
  /** Пойманный груз и кому он достался. */
  readonly goods?: Readonly<Partial<Record<Good, number>>>;
  readonly note?: string;
}

export function crewsOf(group: Crew['group'], troops: readonly Pick<Troop, 'kind' | 'before' | 'after' | 'fate' | 'medal'>[]): Crew[] {
  const groups = new Map<string, typeof troops[number][]>();
  for (const t of troops) groups.set(`${t.kind} ${t.fate}`, [...(groups.get(`${t.kind} ${t.fate}`) ?? []), t]);
  const mean = (list: readonly number[]): number => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  return [...groups.values()].map((list) => ({ group, kind: list[0]!.kind, n: list.length, before: mean(list.map((t) => t.before)), after: mean(list.map((t) => t.after)), fate: list[0]!.fate, medal: list.some((t) => t.medal > 0) }));
}

export const tollOf = (troops: readonly { fate: Fate }[], gone = 'погибло'): string => {
  const [dead, fled] = [troops.filter((t) => t.fate === 'dead').length, troops.filter((t) => t.fate === 'fled').length];
  return !troops.length ? 'никого не было' : dead ? `${gone} ${dead} из ${troops.length}` : fled ? `отступило ${fled}` : 'без потерь';
};
/** Ч17: повезло ли стороне — метких ударов заметно больше, чем слабых, или наоборот. */
const luckOf = (luck?: { readonly strong: number; readonly weak: number }): string => (!luck || Math.abs(luck.strong - luck.weak) < 2 ? '' : luck.strong > luck.weak ? ' · повезло' : ' · не повезло');
/** Ч22: сторона ушла без боя. */
const leftBy = (battle: Battle, side: 'attacker' | 'defender', toll: string, n: number): string => (battle.withdrew === side && n ? 'отошли без боя' : toll);
const deadOf = (troops: readonly { fate: Fate }[]): number => troops.filter((t) => t.fate === 'dead').length;

const TAKEN = 'Область взята';
const VERDICT: Readonly<Record<BattleView['role'], readonly [won: string, lost: string]>> = { defended: ['Область потеряна', 'Нападение отбито'], attacked: [TAKEN, 'Нас отбили'], watched: [TAKEN, 'Нападение отбито'] };

/** Бой на суше. */
export function landFight(party: Party, battle: Battle): Fight {
  const view = battleView(party, battle);
  const { attacker, defender, fort, role } = view;
  const walls = fort.from > 0 ? `, форт ${fort.from}${fort.to < fort.from ? ` → ${fort.to}` : ''}` : '';
  const [ours, theirs] = role === 'attacked' ? [attacker, defender] : [defender, attacker];
  return {
    id: String(battle.province), place: view.place, verdict: battle.withdrew === 'attacker' ? (role === 'attacked' ? 'Мы отошли без боя' : 'Враг отошёл без боя') : VERDICT[role][battle.won ? 0 : 1], tone: role === 'watched' ? 'far' : view.bad ? 'bad' : 'good',
    ...(view.cell ? { cell: view.cell } : {}), overseas: newWorld(party.game.state.settings).has(battle.province),
    camps: [
      { who: attacker.who, name: attacker.name, role: 'нападает', toll: leftBy(battle, 'attacker', tollOf(attacker.troops) + luckOf(battle.luck?.attacker), attacker.troops.length), crews: crewsOf('regiments', attacker.troops) },
      { who: defender.who, name: defender.name, role: `защищается${walls}`, toll: leftBy(battle, 'defender', tollOf(defender.troops) + luckOf(battle.luck?.defender), defender.troops.length), crews: crewsOf('regiments', defender.troops) },
    ],
    lost: { mine: deadOf(ours.troops), theirs: deadOf(theirs.troops) },
  };
}

/** Морской бой: урон корабля 0–100, 100 — потоплен (Щ33). */
function seaFight(party: Party, d: SeaBattle, name: (id: string) => string): Fight {
  const { me } = party;
  const camp = (who: string, role: string): Camp & { dead: number } => {
    const ships = d.ships.filter((s) => s.owner === who).map((s) => ({ kind: readRegiment(s.id).kind, before: 100 - s.before, after: Math.max(0, 100 - s.after), fate: (s.after >= 100 ? 'dead' : d.winner === who ? 'held' : 'fled') as Fate, medal: 0 }));
    return { who, name: name(who), role, toll: tollOf(ships), crews: crewsOf('ships', ships), dead: deadOf(ships) };
  };
  const [a, b] = [camp(d.seeker, 'нападает'), camp(d.found, 'защищается')];
  const mine = d.seeker === me || d.found === me;
  return {
    id: `sea:${d.zone}`, place: 'Морской бой', verdict: mine ? (d.winner === me ? 'Победа' : 'Поражение') : `Победитель — ${name(d.winner)}`, tone: mine ? (d.winner === me ? 'good' : 'bad') : 'far', overseas: false, camps: [a, b],
    lost: mine ? { mine: (d.seeker === me ? a : b).dead, theirs: (d.seeker === me ? b : a).dead } : { mine: 0, theirs: 0 },
  };
}

/** Все бои хода, о которых игрок знает: свои, за ними чужие захваты, потом остальное. Ни своих, ни захватов — листа «Бои» нет, и список пуст. */
export function fightsOf(party: Party): Fight[] {
  const { me } = party;
  const known = knowledge(party);
  const events = party.events.filter((e) => !known.secret(e));
  const land = events.filter((e) => e.type === 'army/battle').map((e) => e.data as Battle).sort((a, b) => Number(b.defender === me) - Number(a.defender === me));
  const all = [...land.map((b) => landFight(party, b)), ...events.filter((e) => e.type === 'navy/battle').map((e) => seaFight(party, e.data as SeaBattle, known.name)), ...seaRaids(party, known.name)];
  const own = all.filter((f) => f.tone !== 'far');
  const far = all.filter((f) => f.tone === 'far');
  const taken = far.filter((f) => f.verdict === TAKEN);
  return own.length || taken.length ? [...own, ...taken, ...far.filter((f) => f.verdict !== TAKEN)] : [];
}

/** Итог своих боёв хода: взято и потеряно областей, погибло у нас и у врага. */
export function scoreOf(fights: readonly Fight[]): { readonly taken: number; readonly gone: number; readonly mine: number; readonly theirs: number } {
  const own = fights.filter((f) => f.tone !== 'far');
  const count = (verdict: string): number => own.filter((f) => f.verdict === verdict).length;
  return { taken: count(TAKEN), gone: count('Область потеряна'), mine: own.reduce((n, f) => n + f.lost.mine, 0), theirs: own.reduce((n, f) => n + f.lost.theirs, 0) };
}
