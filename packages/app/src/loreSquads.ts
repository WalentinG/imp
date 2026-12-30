// Летопись, страницы «Составы» и «Ошибки»: какие полки вести вместе и как не надо. Сколько боёв из десяти выиграно — спрашиваем расчёт боя движка (odds.ts), а не пишем рукой:
// совет, который бой больше не подтверждает, на лист не попадает. Рисует loreSheet.ts. DOM нет.
import { REGIMENTS, type Arm, type GunKind, type RegimentKind } from '@imp/rules/content';
import type { Fighter } from '@imp/rules/modules/army';
import { eraOf } from './economyKinds.ts';
import { kindIn } from './hireDuels.ts';
import { HOLE } from './lorePen.ts';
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

/** Советы роду, важный первым. На форт идёт лёгкая пушка, пока её нет — тяжёлая (Ч28). */
function squadsFor(me: Arm, era: number): Advice[] {
  const siegeGun: Arm = kindIn('lightArtillery', era) ? 'lightArtillery' : G;
  const shield: Advice = { title: 'Щит, огонь и клинок', why: 'Лёгкая пехота принимает первый удар, стрелки редят врага, строй добивает.', ours: [I, L, H, H], foes: [L, L, L, L] };
  const siege = (gun: Arm): Advice => ({ title: 'Пушки и заслон к форту', why: 'Сбитая пушка форта рушит стену под собой, и пехота входит в дыру. Без своих пушек её почти не открыть.', ours: [gun, gun, L, L, L, L, L], foes: [L, L], fort: 1 });
  const covered = (gun: Arm): Advice => ({ title: 'Пушки за строем', why: 'Строй держит конницу, а пушки тем временем бьют. Без него до них доскакали бы сразу.', ours: [gun, gun, L, L], foes: [Y, Y, Y, Y], hold: true });
  const stand: Advice = { title: 'Заслон и стрелки', why: 'Строй принимает удар, стрелки бьют с места: враг тает раньше, чем дойдёт.', ours: [H, H, L, L], foes: [L, L, L, L], hold: true };
  const big = (gun: Arm): Advice => ({ title: 'На каждую пушку — своя', why: 'В этом форте пушек две: ведите не меньше двух своих и строй, что примет ядра, пока их катят.', ours: [gun, gun, L, L, L, L, L, L], foes: [], fort: 2 });
  if (me === I) return [
    shield,
    { title: 'Огонь в два ряда', why: 'Стреляют и лёгкая пехота, и стрелки за ней: к сшибке враг доходит уже ослабевшим.', ours: [H, H, I, I], foes: [L, L, L, L] },
    { title: 'Первыми к форту', why: 'Пока пушки катят, форт бьёт по первым в строю. Щит берёт эти ядра на себя.', ours: [I, I, siegeGun, siegeGun, L, L, L, L], foes: [L, L], fort: 1 },
    // Первые два состава в эпохах 1 и 3 расчёт не подтверждает; этот — во всех. В обороне: там место тяжёлых пушек (Ч28).
    { title: 'Щит для пушек', why: 'Пока лёгкая пехота держится, до пушек не дойти, а они бьют без перерыва, даже вплотную.', ours: [I, I, G, G], foes: [L, L, L, L], hold: true },
  ];
  if (me === L) return [
    stand, siege(siegeGun),
    { title: 'Строй против конницы', why: 'Плотный строй лёгкая конница не ломает: он держит удар и отвечает.', ours: [L, L, L], foes: [Y, Y, Y] },
    shield,
  ];
  if (me === H) return [
    stand, shield,
    { title: 'Огонь по плотному строю', why: 'Залп стрелков сильнее, и строй тает ещё на подходе.', ours: [H, H, H, H], foes: [L, L, L, L] },
    { title: 'Дыра и залп', why: 'Пушки сбивают орудие форта, стрелки бьют защитников, пехота входит в дыру.', ours: [siegeGun, siegeGun, H, H, L, L, L, L], foes: [L, L], fort: 1 },
  ];
  if (me === B) return [
    { title: 'Лучники за строем', why: 'Пока враг идёт к вашему строю, стрелы его редят.', ours: [B, B, L, L], foes: [L, L, L], hold: true },
    { title: 'Стрелы поверх стены', why: 'Пушки открывают стену, а стрелы бьют защитников прямо за ней: укрытие их не спасает.', ours: [B, B, siegeGun, siegeGun, L, L, L, L], foes: [L, L], fort: 1 },
    { title: 'Лишний лучник', why: 'Он дёшев: одна ткань и одна доска. А второй залп встречает врага раньше сшибки.', ours: [B, B, L, L], foes: [B, L, L] },
  ];
  if (me === 'lightArtillery') return [siege(me), big(me), { title: 'Пушки в наступлении', why: 'Они бьют на ходу: враг тает, пока ваш строй идёт. Меньшим числом, а победа ваша.', ours: [me, me, L, L, L], foes: [L, L, L, L] }, covered(me)];
  if (me === 'heavyArtillery') return [{ title: 'Держаться меньшим числом', why: 'Стоя тяжёлая пушка стреляет без перерыва. Трёх полков перед ней хватает против пяти.', ours: [me, me, L, L, L], foes: [L, L, L, L, L], hold: true }, siege(me), covered(me), big(me)];
  return [
    { title: 'Три рода вместе', why: 'Строй держит, стрелки бьют, конница добивает. И полков больше, чем у врага.', ours: [H, H, L, L, me, me], foes: [H, H, L, L] },
    { title: 'В дыру за пехотой', why: 'Пушки сбили орудие форта — под ним пала и стена. Тогда внутрь входит и конница.', ours: [siegeGun, siegeGun, L, L, L, L, me, me], foes: [L, L], fort: 1 },
    { title: 'Налёт на пушки', why: 'Рядом с ними никого: залп-другой, и конница уже среди прислуги.', ours: [me, me, me, me], foes: [G, G] },
    { title: 'Перевес у орудий', why: 'Ваша пехота вяжет вражеский строй, а конница доходит до пушек.', ours: [L, L, L, me, me, me], foes: [G, G, L, L] },
  ];
}

/** Ошибки рода, частая первой. */
function slipsFor(me: Arm): Advice[] {
  const few: Advice = { title: 'Бить по частям', why: 'Два полка против четырёх гибнут зря. Соберите полки и ударьте разом.', ours: [me, me], foes: [L, L, L, L] };
  const bold: Advice = { title: 'На форт без пушек', why: 'Своих пушек нет — стену не открыть. Полки стоят под ней, а форт бьёт.', ours: [me, me, me, me], foes: [L, L], fort: 1 };
  if ((CANNON as Troop).includes(me)) return [
    { title: 'Одни пушки в атаку', why: 'Залп-другой, и враг рядом, а врукопашную прислуга беспомощна. Впереди нужен строй.', ours: [me, me], foes: [L, L, L, L] },
    { title: 'Пушки без охраны', why: 'Конница доскачет раньше второго залпа. Рядом с пушками всегда держите пехоту.', ours: [me, me], foes: [Y, Y, Y, Y], hold: true },
    { title: 'Одни пушки на форт', why: 'Форт бьёт по пушкам первым, а закрыть их некому. Ведите впереди пехоту.', ours: [me, me], foes: [L, L], fort: 2 },
  ];
  if ((HORSE as Troop).includes(me)) return [
    { title: 'Конницей на стену', why: 'Пока стена цела, саблей за неё не достать. Сперва пушки должны сбить орудие форта.', ours: [me, me, me, me], foes: [L, L], fort: 1 },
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

/** Пушки форта у ровни: по эпохе. */
export const GUNS_AT: readonly GunKind[] = ['royal', 'royal', 'royal', 'heavy', 'siege'];
const fresh = (kinds: readonly RegimentKind[], side: string): Fighter[] => kinds.map((kind, i) => ({ id: `${side}-${i}`, kind, losses: 0, points: 0 }));

/** Стрелки и пушки стоят во втором ряду. */
const BACK: Troop = [H, B, ...CANNON];

/** Строй на листе: первый ряд ближе и крупнее, второй за ним; враг — зеркально или на стене, с x `wall`. */
function lineUp(kinds: readonly RegimentKind[], foe: boolean, wall = 0): Man[] {
  const x = (at: number): number => (foe ? 400 - at : at);
  const arm = (kind: RegimentKind): Arm => REGIMENTS[kind].arm;
  // У дыры стоять негде: уцелевшая стена начинается правее.
  if (wall) return kinds.map((kind, i): Man => [arm(kind), kinds.length > 1 ? wall + (i * (386 - wall)) / (kinds.length - 1) : (wall + 386) / 2, 86, 50]);
  const back = kinds.filter((kind) => BACK.includes(arm(kind)));
  const front = kinds.filter((kind) => !BACK.includes(arm(kind)));
  const row = (list: readonly RegimentKind[], left: number, right: number, y: number, tall: number): Man[] =>
    list.map((kind, i): Man => [arm(kind), x(list.length > 1 ? left + (i * (right - left)) / (list.length - 1) : (left + right) / 2), y - (i % 2) * 3, tall]);
  // Один ряд занимает всю землю; два делят её: задние левее и выше.
  if (!back.length || !front.length) return row([...back, ...front], 42, Math.min(160, 42 + 46 * (kinds.length - 1)), 154, 74);
  return [...row(back, 40, 94, 118, 58), ...row(front, front.length > 2 ? 40 : 92, 158, 157, 70)];
}

/** Пушки в форте стоят на стене рядом с полками. Есть свои орудия — одна уже сбита, и под ней дыра; нет — к стене подошли и встали. */
function sceneOf(ours: readonly RegimentKind[], foes: readonly RegimentKind[], fort: number, hold: boolean, won: boolean): Scene {
  const from = 236;
  const wall = fort && ([from, won ? 'hole' : 'whole'] as const);
  const guns = Array.from({ length: won ? fort - 1 : fort }, () => kindIn(G, eraOf(ours[0]!))!);
  const mark: Mark = hold ? { how: 'go', foe: true, from: [234, 60], to: [178, 60], bend: -8 }
    : wall ? (won ? { how: 'go', from: [206, 116], to: [274, 132], bend: -10 } : { how: 'halt', from: [184, 70], to: [228, 70] }) : { how: 'go', from: [172, 60], to: [228, 60], bend: -8 };
  return { ...(wall && { wall }), ours: lineUp(ours, false), foes: lineUp([...guns, ...foes], true, wall ? from + (won ? HOLE + 14 : 40) : 0), marks: [mark] };
}

/** Совет для вида: в войсках обеих сторон — полки его эпохи. Рода тогда ещё нет — `null`. */
function squad({ title, why, ours, foes, fort = 0, hold }: Advice, kind: RegimentKind): (Squad & { chance: number }) | null {
  const era = eraOf(kind);
  const of = (troop: Troop): RegimentKind[] => troop.flatMap((arm) => (REGIMENTS[kind].arm === arm ? kind : kindIn(arm, era)) ?? []);
  const [mine, theirs] = [of(ours), of(foes)];
  if (mine.length < ours.length || theirs.length < foes.length) return null;
  const [us, them] = [fresh(mine, 'us'), fresh(theirs, 'them')];
  const chance = hold ? 100 - oddsOf(them, us, fort, GUNS_AT[era]!).chance : oddsOf(us, them, fort, GUNS_AT[era]!).chance;
  return { title, why, ours: mine, foes: theirs, fort, wins: Math.round(chance / 10), chance, scene: sceneOf(mine, theirs, fort, !!hold, chance >= GOOD) };
}

const checked = (list: readonly Advice[], kind: RegimentKind, fits: (chance: number) => boolean): Squad[] =>
  list.flatMap((advice) => squad(advice, kind) ?? []).filter(({ chance }) => fits(chance)).slice(0, PAGE);

/** Составы, с которыми этот вид побеждает. */
export const squads = (kind: RegimentKind): Squad[] => checked(squadsFor(REGIMENTS[kind].arm, eraOf(kind)), kind, (chance) => chance >= GOOD);
/** Как этот вид губят зря. */
export const slips = (kind: RegimentKind): Squad[] => checked(slipsFor(REGIMENTS[kind].arm), kind, (chance) => chance <= BAD);
