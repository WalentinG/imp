// Характеры (Ъ19–Ъ21): строка чисел для одного и того же бота. Кому какой — решает тот, кто ведёт партию; движок и решения бота имён стран не знают (Ъ8).
import type { PowerId } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import type { DoctrineName } from './bot/doctrine.ts';

export interface Character {
  /** С такой армией бот объявляет войну соседу; за море хватает на два полка меньше: области там часто пустые. */
  readonly army: number;
  /** Раньше этого хода бот войны не объявляет. */
  readonly since: number;
  /** Сколько держать купцов и боевых кораблей, если есть к кому плыть. */
  readonly merchants: number;
  readonly raiders: number;
  /** Сколько малых стран обхаживать разом. */
  readonly minors: number;
  /** Со сколькими племенами Нового Света дружить ради колоний. */
  readonly tribes: number;
  /** «Кортес»: земли скольких племён берёт с моря, не дожидаясь войны; это первые племена карты по порядку. Сейчас берут все и у всех, кроме друзей (Ъ43). */
  readonly cortes?: number;
  /** Науки раньше прочих. */
  readonly techs: readonly TechId[];
  /** Ъ156: чью цепочку наук он учит; нет её — общую. */
  readonly doctrine?: DoctrineName;
  /** Из возможных целей берёт того, кто уже воюет. */
  readonly sly?: true;
  /** Ъ86, планы: ранний натиск; малые страны раньше держав; войны ради блокады. */
  readonly rush?: true;
  readonly minorsFirst?: true;
  readonly choke?: true;
  /** Ъ88, повадки: бьёт растущего; помогает союзнику с другой стороны; берёт застроенное; бьёт союзника, который открыл столицу. */
  readonly press?: true;
  readonly pincer?: true;
  readonly raid?: true;
  readonly betray?: true;
}

/** Бот без характера: числа версии 2. */
export const PLAIN: Character = { army: 7, since: 1, merchants: 3, raiders: 2, minors: Infinity, tribes: 0, techs: [] };

/** Таблица раздела 4 свода «Соперники». */
export const CHARACTERS = {
  england: { army: 7, since: 50, merchants: 3, raiders: 4, minors: 1, tribes: 0, cortes: Infinity, techs: ['navigation', 'privateeringCompanies', 'advancedHullDesign'], doctrine: 'choker' },
  spain: { army: 6, since: 40, merchants: 3, raiders: 1, minors: 0, tribes: 0, cortes: Infinity, techs: ['weaponCraftsmanship', 'horseArtillery', 'bayonet'], doctrine: 'hunter' },
  sweden: { army: 4, since: 30, merchants: 2, raiders: 1, minors: 0, tribes: 0, cortes: Infinity, techs: [], doctrine: 'rush' },
  france: { army: 8, since: 50, merchants: 3, raiders: 2, minors: 1, tribes: 0, cortes: Infinity, techs: ['horseArtillery', 'printingPress', 'bayonet', 'roadConstruction'], doctrine: 'hunter', sly: true },
  holland: { army: 7, since: 60, merchants: 4, raiders: 2, minors: 2, tribes: 1, cortes: Infinity, techs: ['moneyLending', 'merchantCompanies', 'diplomaticExpertise'], doctrine: 'suitor' },
  portugal: { army: 8, since: 80, merchants: 4, raiders: 1, minors: 2, tribes: 2, cortes: Infinity, techs: ['landEnclosure', 'animalHusbandry', 'printingPress', 'ironMining', 'diplomaticExpertise'], doctrine: 'settler' },
} as const satisfies Readonly<Record<string, Character>>;

/** Ъ21: нрав партии — сколько полков прибавить к порогу войны и ходов к её началу, всем сразу. */
export const MOODS = { calm: { army: 2, since: 20 }, usual: { army: 0, since: 0 }, warlike: { army: -2, since: -20 } } as const;
export type Mood = keyof typeof MOODS;

export const inMood = (c: Character, mood: Mood): Character => ({ ...c, army: c.army + MOODS[mood].army, since: Math.max(1, c.since + MOODS[mood].since) });

type Cast = Readonly<Record<PowerId, Character>>;

/** Ъ20, «по стране»: у каждой державы характер её имени. */
export const byCountry = (powers: readonly PowerId[], mood: Mood = 'usual'): Cast =>
  Object.fromEntries(powers.map((p) => [p, inMood((CHARACTERS as Cast)[p] ?? PLAIN, mood)]));

/** Ъ20, «вперемешку»: те же шесть характеров без повторов, розданы по номеру партии. */
export function shuffled(powers: readonly PowerId[], number: number, mood: Mood = 'usual'): Cast {
  const left: Character[] = Object.values(CHARACTERS);
  // Номер перестановки: множитель взаимно прост с 720, поэтому соседние партии непохожи, а за 720 партий встретятся все раздачи.
  let code = (number * 427) % 720;
  return Object.fromEntries(powers.map((p) => {
    const at = code % (left.length || 1);
    code = Math.floor(code / (left.length || 1));
    return [p, inMood(left.splice(at, 1)[0] ?? PLAIN, mood)];
  }));
}
