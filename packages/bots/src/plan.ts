// План партии и повадки (Ъ86–Ъ88): что бот задумал на эту партию. Жребий бросает раздача по номеру партии, у самого бота случайности по-прежнему нет (Ъ2): план — это поправка к числам характера.
import type { PowerId } from '@imp/rules';
import { CHARACTERS, PLAIN, inMood, type Character, type Mood } from './character.ts';

type Country = keyof typeof CHARACTERS;

/** Ъ86: шесть планов — чем план отличается от характера страны. */
export const PLANS = {
  /** Ранний натиск. */
  rush: (c) => ({ ...c, doctrine: 'rush' as const, army: 4, since: 25, rush: true }),
  /** Хищник: малые страны раньше держав. */
  hunter: (c) => ({ ...c, doctrine: 'hunter' as const, since: Math.min(c.since, 35), minorsFirst: true }),
  /** Морской душитель: боевые корабли раньше третьего купца, войны ради блокады. */
  choker: (c) => ({ ...c, doctrine: 'choker' as const, merchants: 2, raiders: Math.max(c.raiders, 3), choke: true }),
  /** Колонизатор: больше трюмов, война дома позже. */
  settler: (c) => ({ ...c, doctrine: 'settler' as const, merchants: c.merchants + 1, since: c.since + 10 }),
  /** Собиратель: дружит и присоединяет. */
  suitor: (c) => ({ ...c, doctrine: 'suitor' as const, minors: Math.max(c.minors, 2), tribes: Math.max(c.tribes, 1), since: c.since + 10 }),
  /** Тихий рывок: поздняя война новыми полками. */
  sprint: (c) => ({ ...c, doctrine: 'sprint' as const, army: 8, since: Math.max(c.since, 70), techs: [...new Set([...c.techs, 'weaponCraftsmanship', 'bayonet'] as const)] }),
} as const satisfies Record<string, (c: Character) => Character>;
export type Plan = keyof typeof PLANS;

/** Ъ87: шансы плана у страны, в процентах. */
export const PLAN_ODDS: Readonly<Record<Country, Readonly<Record<Plan, number>>>> = {
  sweden: { rush: 60, hunter: 25, choker: 0, settler: 5, suitor: 0, sprint: 10 },
  spain: { rush: 30, hunter: 25, choker: 5, settler: 40, suitor: 0, sprint: 0 },
  france: { rush: 25, hunter: 40, choker: 5, settler: 10, suitor: 5, sprint: 15 },
  england: { rush: 0, hunter: 10, choker: 55, settler: 25, suitor: 5, sprint: 5 },
  holland: { rush: 5, hunter: 10, choker: 30, settler: 25, suitor: 25, sprint: 5 },
  portugal: { rush: 5, hunter: 5, choker: 10, settler: 30, suitor: 25, sprint: 25 },
};

export type Habit = 'press' | 'pincer' | 'raid' | 'betray';
/** Ъ88: шансы повадок у страны, в процентах; каждая бросается отдельно. */
export const HABIT_ODDS: Readonly<Record<Country, Readonly<Record<Habit, number>>>> = {
  sweden: { press: 70, pincer: 50, raid: 80, betray: 10 },
  spain: { press: 80, pincer: 40, raid: 60, betray: 10 },
  france: { press: 80, pincer: 70, raid: 50, betray: 20 },
  england: { press: 80, pincer: 60, raid: 50, betray: 10 },
  holland: { press: 60, pincer: 50, raid: 50, betray: 5 },
  portugal: { press: 50, pincer: 50, raid: 50, betray: 5 },
};

/** Число от 0 до 99 по номеру партии и названию жребия. */
function roll(number: number, name: string): number {
  let h = 2166136261 ^ number;
  for (const letter of name) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) % 100;
}

/** План страны в этой партии. */
export function planOf(country: Country, number: number): Plan {
  let left = roll(number, `${country}:plan`);
  return (Object.entries(PLAN_ODDS[country]) as [Plan, number][]).find(([, odds]) => (left -= odds) < 0)![0];
}

/** Характеры «по стране» с планом и повадками этой партии. */
export function planned(powers: readonly PowerId[], number: number, mood: Mood = 'usual'): Readonly<Record<PowerId, Character>> {
  return Object.fromEntries(powers.map((p) => {
    if (!(p in CHARACTERS)) return [p, inMood(PLAIN, mood)];
    const country = p as Country;
    const habits = (Object.entries(HABIT_ODDS[country]) as [Habit, number][]).filter(([name, odds]) => roll(number, `${country}:${name}`) < odds).map(([name]) => [name, true]);
    return [p, inMood({ ...PLANS[planOf(country, number)](CHARACTERS[country]), ...Object.fromEntries(habits) }, mood)];
  }));
}
