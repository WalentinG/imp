// Летопись, страницы «Составы» и «Ошибки»: какие полки вести вместе и как не надо. Сколько боёв из десяти выиграно — спрашиваем расчёт боя движка (odds.ts), а не пишем рукой:
// совет, который бой больше не подтверждает, на лист не попадает. Рисует loreSheet.ts. DOM нет.
import { REGIMENTS, type Arm, type GunKind, type RegimentKind } from '@imp/rules/content';
import type { Fighter } from '@imp/rules/modules/army';
import { eraOf } from './economyKinds.ts';
import { kindIn } from './hireDuels.ts';
import type { Man, Mark, Scene } from './loreScenes.ts';
import { oddsOf } from './odds.ts';

type Troop = readonly Arm[];
interface Advice {
  readonly title: string;
  readonly why: string;
  readonly ours: Troop;
  readonly foes: Troop;
  /** Форт врага. */
  readonly fort?: number;
  /** Наши стоят в обороне: нападает враг. */
  readonly hold?: true;
}
export interface Squad {
  readonly title: string;
  readonly why: string;
  readonly ours: readonly RegimentKind[];
  readonly foes: readonly RegimentKind[];
  readonly fort: number;
  /** Побед из десяти. */
  readonly wins: number;
  readonly scene: Scene;
}

/** Совет верен, если выиграно не меньше стольких боёв из ста, ошибка — если не больше стольких. */
export const [GOOD, BAD] = [70, 25];
/** Больше на страницу не влезает. */
export const PAGE = 4;

const [I, L, H, B] = ['lightInfantry', 'lineInfantry', 'heavyInfantry', 'archers'] as const;
const [Y, G, HORSE, CANNON] = ['lightCavalry', 'heavyArtillery', ['lanceCavalry', 'heavyCavalry', 'lightCavalry'], ['lightArtillery', 'heavyArtillery']] as const;

/** Советы роду, важный первым. */
function squadsFor(me: Arm): Advice[] {
  const shield: Advice = { title: 'Щит, огонь и клинок', why: 'Лёгкая пехота принимает первый удар, стрелки редят врага, строй добивает.', ours: [I, L, H, H], foes: [L, L, L, L] };
  const siege = (gun: Arm): Advice => ({ title: 'Штурм с пушками', why: 'Пушки гасят орудия форта, пехота идёт на стену. Орудия смолкли — стена больше не помеха.', ours: [gun, gun, L, L, L, L, L, L], foes: [L, L], fort: 1 });
  const covered = (gun: Arm): Advice => ({ title: 'Пушки за строем', why: 'Строй держит конницу, а пушки тем временем бьют. Без него до них доскакали бы сразу.', ours: [gun, gun, L, L], foes: [Y, Y, Y, Y], hold: true });
  const stand: Advice = { title: 'Заслон и стрелки', why: 'Строй принимает удар, стрелки бьют с места: враг тает раньше, чем дойдёт.', ours: [H, H, L, L], foes: [L, L, L, L], hold: true };
  const great = (gun: Arm): Advice => ({ title: 'Большая осада', why: 'Пушки бьют форт издали, стрелки чистят стену, пехота входит внутрь.', ours: [gun, gun, H, H, L, L], foes: [H, H, L, L], fort: 1 });
  if (me === I) return [
    shield,
    { title: 'Огонь в два ряда', why: 'Стреляют и лёгкая пехота, и стрелки за ней: к сшибке враг доходит уже ослабевшим.', ours: [H, H, I, I], foes: [L, L, L, L] },
    { title: 'К стене под прикрытием', why: 'Огонь форта достаётся лёгкой пехоте, и строй доходит до стены целым.', ours: [I, I, L, L, L], foes: [L, L], fort: 1 },
    // Первые два состава в эпохах 1 и 3 расчёт не подтверждает; этот — во всех. В обороне: там место тяжёлых пушек (Ч28).
    { title: 'Щит для пушек', why: 'Пока лёгкая пехота держится, до пушек не дойти, а они бьют без перерыва, даже вплотную.', ours: [I, I, G, G], foes: [L, L, L, L], hold: true },
  ];
  if (me === L) return [
    stand, siege(G),
    { title: 'Строй против конницы', why: 'Плотный строй лёгкая конница не ломает: он держит удар и отвечает.', ours: [L, L, L], foes: [Y, Y, Y] },
    shield,
  ];
  if (me === H) return [
    stand, shield,
    { title: 'Огонь по плотному строю', why: 'Залп стрелков сильнее, и строй тает ещё на подходе.', ours: [H, H, H, H], foes: [L, L, L, L] },
    great(G),
  ];
  if (me === B) return [
    { title: 'Лучники за строем', why: 'Пока враг идёт к вашему строю, стрелы его редят.', ours: [B, B, L, L], foes: [L, L, L], hold: true },
    { title: 'Стрелы и лестницы', why: 'Лучники прикрывают огнём, а на стену лезет пехота.', ours: [B, B, L, L, L, L], foes: [L, L], fort: 1 },
    { title: 'Лишний лучник', why: 'Он дёшев: одна ткань и одна доска. А второй залп встречает врага раньше сшибки.', ours: [B, B, L, L], foes: [B, L, L] },
  ];
  if (me === 'lightArtillery' || me === 'heavyArtillery') return [siege(me), covered(me), great(me)];
  return [
    { title: 'Три рода вместе', why: 'Строй держит, стрелки бьют, конница добивает. И полков больше, чем у врага.', ours: [H, H, L, L, me, me], foes: [H, H, L, L] },
    { title: 'Пехота открывает форт', why: 'Она берёт стену и рубит пушки. Как только те смолкли, входит конница.', ours: [L, L, L, L, me, me], foes: [L, L], fort: 1 },
    { title: 'Налёт на пушки', why: 'Рядом с ними никого: залп-другой, и конница уже среди прислуги.', ours: [me, me, me, me], foes: [G, G] },
    { title: 'Перевес у орудий', why: 'Ваша пехота вяжет вражеский строй, а конница доходит до пушек.', ours: [L, L, L, me, me, me], foes: [G, G, L, L] },
  ];
}

/** Ошибки рода, частая первой. */
function slipsFor(me: Arm): Advice[] {
  const few: Advice = { title: 'Бить по частям', why: 'Два полка против четырёх гибнут зря. Соберите полки и ударьте разом.', ours: [me, me], foes: [L, L, L, L] };
  const bold: Advice = { title: 'На форт малым числом', why: 'На стене ждут и пушки, и пехота: двоим её не взять. Возьмите втрое больше полков.', ours: [me, me], foes: [L, L], fort: 2 };
  if ((CANNON as Troop).includes(me)) return [
    { title: 'Одни пушки в атаку', why: 'Залп-другой, и враг рядом, а врукопашную прислуга беспомощна. Впереди нужен строй.', ours: [me, me], foes: [L, L, L, L] },
    { title: 'Пушки без охраны', why: 'Конница доскачет раньше второго залпа. Рядом с пушками всегда держите пехоту.', ours: [me, me], foes: [Y, Y, Y, Y], hold: true },
    { title: 'Одни пушки на форт', why: 'Орудия форта ответят, а войти внутрь некому. Ведите с ними пехоту.', ours: [me, me], foes: [H, H, L, L], fort: 2 },
  ];
  if ((HORSE as Troop).includes(me)) return [
    { title: 'Конницей на стену', why: 'Клинок до стены не достаёт, а пушки форта бьют. Сперва нужна пехота или пролом.', ours: [me, me, me, me], foes: [L, L], fort: 2 },
    { title: 'Конницей на строй со стрелками', why: 'Строй держит, стрелки бьют в упор. Ищите стрелков и пушки без заслона.', ours: [me, me, me, me], foes: [H, H, L, L] },
    few,
  ];
  if (me === B) return [
    { title: 'Лучниками на строй', why: 'Латы стрела берёт вполсилы, а врукопашную лучник слаб.', ours: [B, B, B, B], foes: [L, L, L, L] },
    { title: 'Лучники одни', why: 'Конница доскачет и вырубит их. Впереди нужны пики.', ours: [B, B, B, B], foes: ['lanceCavalry', 'lanceCavalry', 'lanceCavalry', 'lanceCavalry'], hold: true },
    bold,
  ];
  if (me === I) return [
    { title: 'Одной на стрелков', why: 'Её дело — прикрыть своих стрелков, а не сходиться с чужими.', ours: [I, I, I, I], foes: [H, H, H, H] },
    few, bold,
  ];
  if (me === L) return [
    { title: 'Строем на стрелков', why: 'Пока строй идёт, его расстреливают. Ведите с ним своих стрелков или конницу.', ours: [L, L, L, L], foes: [H, H, H, H] },
    few, bold,
  ];
  return [
    { title: 'Перестрелка без перевеса', why: 'Огонь на огонь решает счёт: у врага на полк больше — и бой проигран. Поставьте впереди щит.', ours: [H, H, H, H], foes: [H, H, H, H, H] },
    few, bold,
  ];
}

const GUNS_AT: readonly GunKind[] = ['royal', 'royal', 'royal', 'heavy', 'siege'];
const fresh = (kinds: readonly RegimentKind[], side: string): Fighter[] => kinds.map((kind, i) => ({ id: `${side}-${i}`, kind, losses: 0, points: 0 }));

/** Стрелки и пушки стоят во втором ряду. */
const BACK: Troop = [H, B, ...CANNON];

/** Строй на листе: первый ряд ближе и крупнее, второй за ним; враг — зеркально или на стене. */
function lineUp(kinds: readonly RegimentKind[], foe: boolean, walled: boolean): Man[] {
  const x = (at: number): number => (foe ? 400 - at : at);
  const arm = (kind: RegimentKind): Arm => REGIMENTS[kind].arm;
  if (walled) return kinds.map((kind, i): Man => [arm(kind), 268 + i * (100 / Math.max(1, kinds.length - 1)), 86, 50]);
  const back = kinds.filter((kind) => BACK.includes(arm(kind)));
  const front = kinds.filter((kind) => !BACK.includes(arm(kind)));
  const row = (list: readonly RegimentKind[], left: number, right: number, y: number, tall: number): Man[] =>
    list.map((kind, i): Man => [arm(kind), x(list.length > 1 ? left + (i * (right - left)) / (list.length - 1) : (left + right) / 2), y - (i % 2) * 3, tall]);
  // Один ряд занимает всю землю; два делят её: задние левее и выше.
  if (!back.length || !front.length) return row([...back, ...front], 42, Math.min(160, 42 + 46 * (kinds.length - 1)), 154, 74);
  return [...row(back, 40, 94, 118, 58), ...row(front, front.length > 2 ? 40 : 92, 158, 157, 70)];
}

function sceneOf(ours: readonly RegimentKind[], foes: readonly RegimentKind[], fort: number, hold: boolean): Scene {
  const mark: Mark = hold ? { how: 'go', foe: true, from: [234, 60], to: [178, 60], bend: -8 }
    : fort ? { how: 'go', from: [198, 104], to: [250, 62], bend: -20 } : { how: 'go', from: [172, 60], to: [228, 60], bend: -8 };
  return { ...(fort ? { wall: [236, 'whole'] as const } : {}), ours: lineUp(ours, false, false), foes: lineUp(foes, true, fort > 0), marks: [mark] };
}

/** Совет для вида: в войсках обеих сторон — полки его эпохи. Рода тогда ещё нет — `null`. */
function squad({ title, why, ours, foes, fort = 0, hold }: Advice, kind: RegimentKind): (Squad & { chance: number }) | null {
  const era = eraOf(kind);
  const of = (troop: Troop): RegimentKind[] => troop.flatMap((arm) => (REGIMENTS[kind].arm === arm ? kind : kindIn(arm, era)) ?? []);
  const [mine, theirs] = [of(ours), of(foes)];
  if (mine.length < ours.length || theirs.length < foes.length) return null;
  const [us, them] = [fresh(mine, 'us'), fresh(theirs, 'them')];
  const chance = hold ? 100 - oddsOf(them, us, fort, GUNS_AT[era]!).chance : oddsOf(us, them, fort, GUNS_AT[era]!).chance;
  return { title, why, ours: mine, foes: theirs, fort, wins: Math.round(chance / 10), chance, scene: sceneOf(mine, theirs, fort, !!hold) };
}

const checked = (list: readonly Advice[], kind: RegimentKind, fits: (chance: number) => boolean): Squad[] =>
  list.flatMap((advice) => squad(advice, kind) ?? []).filter(({ chance }) => fits(chance)).slice(0, PAGE);

/** Составы, с которыми этот вид побеждает. */
export const squads = (kind: RegimentKind): Squad[] => checked(squadsFor(REGIMENTS[kind].arm), kind, (chance) => chance >= GOOD);
/** Как этот вид губят зря. */
export const slips = (kind: RegimentKind): Squad[] => checked(slipsFor(REGIMENTS[kind].arm), kind, (chance) => chance <= BAD);
