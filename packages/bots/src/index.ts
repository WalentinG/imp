// Открытый API @imp/bots. Правила о ботах не знают (Ъ1).
export { bot } from './bot/index.ts';
/** План науки бота; экран зовёт его для «Авто» с целью игрока. */
export { study } from './bot/science.ts';
/** Версии для турнира (Ъ37, Ъ38): прежняя и первая. */
export { bot as previous } from './previous/index.ts';
export { bot as first } from './first/index.ts';
/** Боты Нового Света: колонизатор и воин с флотом. */
export { colonist, warrior } from './overseas/index.ts';
export type { Bot } from './type.ts';
/** Характеры (Ъ19–Ъ21): таблица и раздача; бот берёт характер третьим доводом. */
export { CHARACTERS, MOODS, PLAIN, byCountry, inMood, shuffled, type Character, type Mood } from './character.ts';
/** План партии и повадки (Ъ86–Ъ88): их раздаёт тот, кто ведёт партию, по её номеру. */
export { HABIT_ODDS, PLANS, PLAN_ODDS, planOf, planned, type Habit, type Plan } from './plan.ts';
/** Сложность (Ъ26–Ъ28): уровень партии — фора на старте человеку или ботам. */
export { LEVELS, LEVEL_NAMES, atLevel, type Level, type LevelsByItem } from './level.ts';
