// Отчёт о бое (как «Отчёты о боях» Imperialism II): кто на кого напал, силы сторон, каждый полк — свойства, сила до и после, судьба;
// форт, раунды, чем кончилось для области. DOM нет.
import type { PowerId } from '@imp/rules';
import { borders } from '@imp/rules/board';
import { REGIMENTS, isRegiment, type RegimentKind } from '@imp/rules/content';
import { ARMY, medalsOf, strengthOf, type ArmyState, type Battle, type Died, type Marched, type Medal } from '@imp/rules/modules/army';
import type { Declared } from '@imp/rules/modules/diplomacy';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { knowledge } from './unknown.ts';

/** Что стало с полком после боя: погиб, вошёл в область, бежал домой лечиться (Ч20), устоял, ждал в запасе (Ч47). */
export type Fate = 'dead' | 'entered' | 'fled' | 'held' | 'spare';

/** Полк в бою. Потери 0–100: 100 — полка больше нет; сила — как на карточке полка (Ш14), 0 — разбит. */
export interface Troop {
  readonly id: string;
  readonly kind: string;
  readonly from: number;
  readonly to: number;
  /** Сила до боя и после, 0–100. */
  readonly before: number;
  readonly after: number;
  /** Погиб в этом ходу. */
  readonly lost: boolean;
  readonly fate: Fate;
  /** Огонь, удар и броня вида — из таблицы полков. */
  readonly fire: number;
  readonly melee: number;
  readonly armor: number;
  /** Медалей стало после боя; не прибавилось — 0. */
  readonly medal: number;
}

export interface Side {
  /** Держава, малая страна или племя; null — ничья область. */
  readonly who: string | null;
  readonly name: string;
  readonly won: boolean;
  readonly troops: readonly Troop[];
  /** Мощь тех, кто бился, до боя и после: сумма (огонь + удар) × сила полков, как у карты в `mapData.ts`. */
  readonly might: { readonly before: number; readonly after: number };
  /** Сколько полков погибло. */
  readonly dead: number;
}

/** Кем игрок был в бою: на него напали, напал он, или бой чужой. */
export type Role = 'defended' | 'attacked' | 'watched';

export interface BattleView {
  /** Имя области — как в итоге хода. */
  readonly place: string;
  readonly cell?: { readonly x: number; readonly y: number };
  readonly rounds: number;
  /** Форт защитника до боя и после; 0 — форта нет. */
  readonly fort: Battle['fort'];
  /** Как форт потерял уровень: стену проломили с края или разбили пушки (Ч9, Ч21, Ч26). */
  readonly fell?: Battle['fell'];
  readonly attacker: Side;
  readonly defender: Side;
  readonly role: Role;
  /** Одной строкой, крупно: что случилось для игрока. */
  readonly verdict: string;
  /** Плохо для игрока: на него напали и взяли, или он напал и не взял. */
  readonly bad: boolean;
  /** Чем кончилось: строки по одной на следствие. */
  readonly after: readonly string[];
}

/** `portugal-pikemen-1` → хозяин при найме и вид. Имя полка не меняется, даже если он сменил вид или хозяина (Ш12). */
export function readRegiment(id: string): { owner: string; kind: string } {
  const parts = id.split('-');
  return { owner: parts.slice(0, -2).join('-'), kind: parts.at(-2) ?? id };
}

const plural = (n: number, [one, few, many]: readonly [string, string, string]): string =>
  `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
export const regimentsWord = (n: number): string => plural(n, ['полк', 'полка', 'полков']);
export const roundsWord = (n: number): string => plural(n, ['раунд', 'раунда', 'раундов']);

/** Ч21: как форт потерял уровень — строкой следствия и коротко у форта на листе. */
const FELL: Readonly<Record<NonNullable<Battle['fell']>, readonly [string, string]>> = { breach: ['Стена форта проломлена', 'стена проломлена'], guns: ['Пушка форта сбита — в стене дыра', 'пушка сбита — в стене дыра'] };
/** Слова для способа; в записях старых партий встречается и снятый штурм — о нём говорим как о пушках. */
export const fellWords = (fell: string | undefined): readonly [string, string] => FELL[fell === 'breach' ? 'breach' : 'guns'];

/** Ч44, Ч45: что повлияло из земли и высадки — строками листа; у форта земля не в счёт. */
const GROUND_SAY: Readonly<Record<string, string>> = {
  forest: 'Лес: огонь слабее на 30%, конница на 40%, разгона нет',
  hills: 'Холмы: нападающий слабее на 15%, стрелки защитника бьют дальше',
  mountains: 'Горы: нападающий слабее на 30%, конница вдвое, разгона нет',
  swamp: 'Болото: нападающий слабее на 20%, его конница и пушки — вдвое, разгона нет',
};
export const fieldLines = (ground: string | undefined, landing: boolean | undefined, fort: number): string[] =>
  [!fort && ground ? GROUND_SAY[ground] ?? '' : '', landing ? 'Высадка с моря: в первой сшибке нападающий слабее на 10%, разгона нет' : ''].filter(Boolean);

/** Ч47: сколько полков ждало в запасе; все бились — пусто. */
export function spareLine(name: string, troops: readonly { readonly fate: Fate }[]): string {
  const n = troops.filter((t) => t.fate === 'spare').length;
  return n ? `${name}: в запасе ${regimentsWord(n)} — в одном бою бьются не больше ${troops.length - n}` : '';
}

/** Что сказать игроку одной строкой. */
function verdictOf(role: Role, won: boolean, attacker: string, defender: string): { verdict: string; bad: boolean } {
  if (role === 'defended') return won ? { verdict: `${attacker} взяла область`, bad: true } : { verdict: `Вы отбили нападение: ${attacker}`, bad: false };
  if (role === 'attacked') return won ? { verdict: 'Область взята', bad: false } : { verdict: 'Нападение отбито', bad: true };
  return { verdict: won ? `${attacker} взяла область у: ${defender}` : `${defender} отбила нападение`, bad: false };
}

/** Полк для листа: свойства вида, сила до и после по потерям (Ш14). `had` — медалей до боя, `got` — после, если прибавилось. */
export function troopOf(id: string, kind: RegimentKind, from: number, to: number, lost: boolean, had: number, got: number, fate: Fate): Troop {
  const spec = REGIMENTS[kind];
  return { id, kind, from, to: lost ? 100 : to, lost, before: strengthOf(from, had), after: lost ? 0 : strengthOf(to, got || had), fire: spec.fire, melee: spec.melee, armor: spec.armor, medal: got, fate };
}

/** Сторона боя: мощь до и после — (огонь + удар) × сила, как у карты в `mapData.ts`. */
export function sideOf(who: string | null, name: string, won: boolean, troops: readonly Troop[]): Side {
  const might = (pick: (t: Troop) => number): number => Math.round(troops.filter((t) => t.fate !== 'spare').reduce((sum, t) => sum + ((t.fire + t.melee) * pick(t)) / 100, 0));
  // Запас — в конце списка: сперва те, кто бьётся.
  const listed = [...troops.filter((t) => t.fate !== 'spare'), ...troops.filter((t) => t.fate === 'spare')];
  return { who, name, won, troops: listed, might: { before: might((t) => t.before), after: might((t) => t.after) }, dead: troops.filter((t) => t.lost).length };
}

/** Э6, Э9: чья сторона; в ничьей области бьётся гарнизон павшей страны — её и называем. */
export const sideName = (who: string | null, owners: readonly string[], name: (who: string) => string): string =>
  who ? name(who) : owners.length ? `ничья область, гарнизон: ${name(owners[0]!)}` : 'ничья область';

/** Что сказать игроку о бое одной строкой и плохо ли это для него. */
export const verdictFor = (me: string, attacker: Side, defender: Side, won: boolean): { role: Role; verdict: string; bad: boolean } => {
  const role: Role = attacker.who === me ? 'attacked' : defender.who === me ? 'defended' : 'watched';
  return { role, ...verdictOf(role, won, attacker.name, defender.name) };
};

/** Бой из итога хода глазами игрока: вид и хозяин полка — по видимым полкам, у погибших и невидимых — по имени. */
export function battleView(party: Party, battle: Battle): BattleView {
  const { me, events } = party;
  const seen = seenOf(party);
  const known = knowledge(party);
  const alive = new Map(((seen.state.modules[ARMY] as ArmyState | undefined)?.regiments ?? []).map((r) => [r.id, r]));
  /** Хозяин и причина гибели: событие о гибели его называет; бой о нём и так знают все. */
  const died = new Map(events.filter((e) => e.type === 'army/died').map((e) => [(e.data as Died).regiment, e.data as Died]));
  const medals = new Map(events.filter((e) => e.type === 'army/medal').map((e) => [(e.data as Medal).regiment, (e.data as Medal).medals]));
  /** Ч19: защитники, бежавшие из взятой области. */
  const retreated = new Set(events.filter((e) => e.type === 'army/marched' && (e.data as Marched).from === battle.province).flatMap((e) => (e.data as Marched).regiments));
  const rows = battle.losses.map(({ regiment, from, to }) => {
    const now = alive.get(regiment);
    const named = readRegiment(regiment);
    const dead = died.get(regiment);
    const lost = !now && !!dead;
    const kind = (now?.kind ?? (isRegiment(named.kind) ? named.kind : 'pikemen')) as RegimentKind;
    const owner = now?.owner ?? dead?.power ?? named.owner;
    // Медали до боя неизвестны у погибших; у живых — нынешние, без полученной в этом бою.
    const got = medals.get(regiment) ?? 0;
    const had = now ? (got ? got - 1 : medalsOf(now.points)) : 0;
    return { owner, regiment, kind, from, to, lost, had, got };
  });
  // Сперва в списке атакующие, потом защитники: сторона — по хозяину у первого же полка не атакующего.
  const split = rows.findIndex(({ owner }) => owner !== battle.attacker);
  const cut = split < 0 ? rows.length : split;
  // Ч20: нападавший после неудачи уходит домой; Ч19: защитник взятой области бежит в соседнюю свою.
  const fateOf = (attacking: boolean, lost: boolean, id: string): Fate => (lost ? 'dead' : battle.reserve?.includes(id) ? 'spare' : attacking ? (battle.won ? 'entered' : 'fled') : retreated.has(id) || battle.won ? 'fled' : 'held');
  const side = (who: string | null, won: boolean, attacking: boolean, list: typeof rows): Side =>
    sideOf(who, sideName(who, list.map((r) => r.owner), known.name), won, list.map((r) => troopOf(r.regiment, r.kind, r.from, r.to, r.lost, r.had, r.got, fateOf(attacking, r.lost, r.regiment))));
  const attacker = side(battle.attacker, battle.won, true, rows.slice(0, cut));
  const defender = side(battle.defender, !battle.won, false, rows.slice(cut));
  const cell = provinceCell(seen, me, battle.province);
  return {
    place: provinceName(seen, me, battle.province),
    ...(cell ? { cell } : {}),
    rounds: battle.rounds,
    fort: battle.fort,
    ...(battle.fell && { fell: battle.fell }),
    attacker,
    defender,
    ...verdictFor(me, attacker, defender, battle.won),
    after: aftermath(battle, attacker, defender, events, known.name, ((battle.from as Battle['from'] | undefined) ?? []).filter((id) => provinceCell(seen, me, id)).map((id) => `${provinceName(seen, me, id)}${borders(seen.board, id, battle.province) ? '' : ' (морем)'}`).join(', ')),
  };
}

/** Следствия боя для области и полков, по порядку: война, форт, область, полки. */
function aftermath(battle: Battle, attacker: Side, defender: Side, events: Party['events'], name: (who: string) => string, came: string): string[] {
  const war = events.some((e) => e.type === 'diplomacy/war' && (e.data as Declared).power === battle.attacker && (e.data as Declared).to === battle.defender);
  const fled = attacker.troops.filter((t) => t.fate === 'fled').length;
  const spare = (s: Side): string => spareLine(s.name, s.troops);
  // Ч20: дом уже чужой — уходят в соседнюю свою область, нет такой — гибнут.
  const stranded = attacker.troops.filter((t) => t.lost).length;
  return [
    came ? `Нападавшие пришли: ${came}` : '',
    ...(battle.rounds ? fieldLines(battle.ground, battle.landing, battle.fort.from) : []),
    spare(attacker), spare(defender),
    war ? `Война объявлена в этот ход: ${attacker.name} → ${defender.name}` : '',
    battle.fort.to < battle.fort.from ? `${fellWords(battle.fell)[0]}: уровень ${battle.fort.from} → ${battle.fort.to}` : '',
    battle.won ? `Область теперь у: ${attacker.name}` : `Область осталась у: ${battle.defender ? name(battle.defender) : 'никого'}`,
    battle.won && defender.dead ? `Защитники погибли: ${regimentsWord(defender.dead)}` : '',
    battle.won && defender.troops.length > defender.dead ? `${battle.withdrew === 'defender' ? 'Защитники отошли без боя' : 'Защитники отступили'}: ${regimentsWord(defender.troops.length - defender.dead)}` : '',
    !battle.won && fled ? `${battle.withdrew === 'attacker' ? 'Нападавшие отошли без боя' : 'Нападавшие отступили лечиться'}: ${regimentsWord(fled)}` : '',
    !battle.won && stranded ? `Погибли у нападавших: ${regimentsWord(stranded)}` : '',
    battle.won && defender.might.before === 0 && !battle.fort.from ? 'Область не защищали' : '',
  ].filter(Boolean);
}

/** Бои хода, где игрок — сторона: сперва те, где на него напали. */
export function myBattles(party: Party): Battle[] {
  const all = party.events.filter((e) => e.type === 'army/battle').map((e) => e.data as Battle);
  const mine = (b: Battle, who: PowerId): boolean => b.attacker === who || b.defender === who;
  return all.filter((b) => mine(b, party.me)).sort((a, b) => Number(b.defender === party.me) - Number(a.defender === party.me));
}
