// Сложность партии (Ъ26–Ъ28): уровень — это фора на старте, человеку или ботам. Сам бот и правила хода на всех уровнях одни и те же.
import type { GameOptions, PowerId } from '@imp/rules';
import { HEAD_START_ITEMS, headStart, type Bundle, type HeadStart, type HeadStartItem, type HeadStartSize } from '@imp/rules/content';

interface Grade {
  readonly to: 'human' | 'bots';
  readonly size: HeadStartSize;
}

/** Пять уровней раздела 6 свода «Соперники», от вводного к «почти невозможному»; null — форы нет. */
export const LEVELS = {
  introductory: { to: 'human', size: 'large' },
  easy: { to: 'human', size: 'small' },
  normal: null,
  hard: { to: 'bots', size: 'small' },
  nearlyImpossible: { to: 'bots', size: 'large' },
} as const satisfies Readonly<Record<string, Grade | null>>;
export type Level = keyof typeof LEVELS;
export const LEVEL_NAMES = Object.keys(LEVELS) as Level[];

/** Ъ28: свой уровень отдельной статьи; остальные статьи — на общем. */
export type LevelsByItem = Readonly<Partial<Record<HeadStartItem, Level>>>;

/** Прибавки модуля, которые складываются: товары (склад) и списки (полки, науки). */
type Extra = Readonly<Record<PowerId, Bundle | readonly string[]>>;
const ADDED: readonly string[] = ['stock', 'army', 'technology'];

const isList = (part: Bundle | readonly string[]): part is readonly string[] => Array.isArray(part);

/** Две прибавки одной державы: список к списку, товар к товару. */
function plus(one: Bundle | readonly string[], two: Bundle | readonly string[]): Bundle | readonly string[] {
  if (isList(one) && isList(two)) return [...one, ...two];
  const sum: Record<string, number> = {};
  for (const bundle of [one, two]) for (const [good, n] of Object.entries(bundle as Bundle)) sum[good] = (sum[good] ?? 0) + n;
  return sum;
}

/** Две прибавки модуля в одну, держава к державе. */
const together = (one: Extra, two: Extra): Extra =>
  Object.fromEntries([...new Set([...Object.keys(one), ...Object.keys(two)])].map((p) => [p, one[p] && two[p] ? plus(one[p], two[p]) : (one[p] ?? two[p])!]));

/** Ъ27: те же настройки партии с форой уровня; `humans` — за кого играют люди. Дальше с ними зовут `createGame`, и в партии уровень уже не сменить.
 *  Склад, полки и науки, которые в настройках уже есть (Ь26, Ь38), складываются с форой; занятые отношения — ошибка. */
export function atLevel(options: GameOptions, humans: readonly PowerId[], level: Level, items: LevelsByItem = {}): GameOptions {
  const share = (side: Grade['to']): HeadStart =>
    Object.fromEntries(HEAD_START_ITEMS.flatMap((item) => {
      const grade: Grade | null = LEVELS[items[item] ?? level];
      return grade?.to === side ? [[item, grade.size]] : [];
    }));
  const given = headStart(Object.fromEntries(options.powers.map((p) => [p, share(humans.includes(p) ? 'human' : 'bots')])));
  const modules: Record<string, unknown> = { ...options.modules };
  for (const [module, { extra }] of Object.entries(given)) {
    const old = modules[module] as { readonly extra?: unknown } | undefined;
    if (old?.extra && !ADDED.includes(module)) throw new Error(`${module}: прибавка на старте уже задана`);
    modules[module] = { ...old, extra: old?.extra ? together(old.extra as Extra, extra as Extra) : extra };
  }
  return { ...options, modules };
}
