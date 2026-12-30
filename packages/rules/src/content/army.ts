// Полки и бой. Источник: «Свод правил — армия и бой», разделы 2, 3 и 5.

import type { Bundle } from './goods.ts';
import { isTribal } from './tribes.ts';

/** Ч13: строй рода войск от первых к последним; пушки форта стоят перед всеми [Н]. */
export const LINE = ['lightInfantry', 'lineInfantry', 'heavyInfantry', 'archers', 'heavyCavalry', 'lanceCavalry', 'lightCavalry', 'lightArtillery', 'heavyArtillery'] as const;
export type Arm = (typeof LINE)[number];

export interface RegimentSpec {
  readonly arm: Arm;
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  /** «Ход»: из него складывается инициатива (Ч5). */
  readonly speed: number;
  /** Ш3: материалы за полк; к ним — один крестьянин. */
  readonly cost: Bundle;
}

/** Войска племён державы не нанимают. */
const FREE: Bundle = {};

/** Таблица полков раздела 2: свойства [М], цены [Н]. Виды одного рода стоят от старого к новому (У24); какая наука открывает вид, записано в её строке. */
export const REGIMENTS = Object.freeze({
  // Эпоха 1.
  levies: { arm: 'lightInfantry', fire: 0, melee: 3, range: 1, armor: 3, speed: 3, cost: { cloth: 1 } },
  pikemen: { arm: 'lineInfantry', fire: 0, melee: 5, range: 1, armor: 5, speed: 3, cost: { cloth: 1, castIron: 1 } },
  arquebusiers: { arm: 'heavyInfantry', fire: 5, melee: 1, range: 3, armor: 3, speed: 2, cost: { cloth: 1, castIron: 1, bronze: 1 } },
  bowmen: { arm: 'archers', fire: 3, melee: 1, range: 4, armor: 2, speed: 3, cost: { cloth: 1, lumber: 1 } },
  squires: { arm: 'lightCavalry', fire: 0, melee: 4, range: 1, armor: 4, speed: 6, cost: { cloth: 1, horses: 1 } },
  knights: { arm: 'lanceCavalry', fire: 0, melee: 6, range: 1, armor: 6, speed: 4, cost: { cloth: 1, castIron: 1, horses: 1 } },
  culverin: { arm: 'heavyArtillery', fire: 8, melee: 1, range: 5, armor: 2, speed: 2, cost: { lumber: 1, bronze: 2 } },
  // Эпоха 2.
  calivermen: { arm: 'lightInfantry', fire: 3, melee: 2, range: 5, armor: 5, speed: 4, cost: { cloth: 1, bronze: 1 } },
  halberdiers: { arm: 'lineInfantry', fire: 0, melee: 7, range: 1, armor: 6, speed: 4, cost: { cloth: 1, castIron: 1 } },
  musketeers: { arm: 'heavyInfantry', fire: 7, melee: 2, range: 4, armor: 4, speed: 3, cost: { cloth: 1, bronze: 2 } },
  cossacks: { arm: 'lightCavalry', fire: 0, melee: 5, range: 1, armor: 5, speed: 8, cost: { cloth: 1, horses: 1 } },
  lancers: { arm: 'lanceCavalry', fire: 0, melee: 8, range: 1, armor: 5, speed: 6, cost: { cloth: 1, castIron: 1, horses: 1 } },
  harquebusiers: { arm: 'heavyCavalry', fire: 2, melee: 6, range: 3, armor: 5, speed: 6, cost: { cloth: 1, bronze: 1, horses: 1 } },
  horseArtillery: { arm: 'lightArtillery', fire: 5, melee: 2, range: 7, armor: 2, speed: 3, cost: { lumber: 1, bronze: 2, horses: 1 } },
  royalArtillery: { arm: 'heavyArtillery', fire: 9, melee: 2, range: 8, armor: 2, speed: 2, cost: { lumber: 1, bronze: 3 } },
  // Эпоха 3.
  skirmishers: { arm: 'lightInfantry', fire: 4, melee: 3, range: 5, armor: 6, speed: 6, cost: { cloth: 2, steel: 1 } },
  regulars: { arm: 'lineInfantry', fire: 7, melee: 7, range: 5, armor: 5, speed: 4, cost: { cloth: 1, steel: 2 } },
  grenadiers: { arm: 'heavyInfantry', fire: 10, melee: 8, range: 5, armor: 5, speed: 4, cost: { cloth: 2, steel: 2 } },
  hussars: { arm: 'lightCavalry', fire: 2, melee: 8, range: 3, armor: 6, speed: 11, cost: { cloth: 1, steel: 1, horses: 1 } },
  cuirassiers: { arm: 'heavyCavalry', fire: 5, melee: 13, range: 3, armor: 5, speed: 9, cost: { cloth: 1, steel: 2, horses: 1 } },
  lightArtillery: { arm: 'lightArtillery', fire: 8, melee: 3, range: 9, armor: 3, speed: 4, cost: { lumber: 1, steel: 2, horses: 1 } },
  heavyArtillery: { arm: 'heavyArtillery', fire: 13, melee: 2, range: 10, armor: 2, speed: 3, cost: { lumber: 1, steel: 4 } },
  // Эпоха 4.
  sharpshooters: { arm: 'lightInfantry', fire: 5, melee: 4, range: 7, armor: 7, speed: 7, cost: { cloth: 2, steel: 2 } },
  rifleInfantry: { arm: 'lineInfantry', fire: 9, melee: 9, range: 6, armor: 6, speed: 4, cost: { cloth: 1, steel: 3 } },
  guards: { arm: 'heavyInfantry', fire: 12, melee: 10, range: 6, armor: 6, speed: 4, cost: { cloth: 2, steel: 3 } },
  scouts: { arm: 'lightCavalry', fire: 5, melee: 11, range: 5, armor: 6, speed: 11, cost: { cloth: 1, steel: 1, horses: 1 } },
  carbineers: { arm: 'heavyCavalry', fire: 7, melee: 17, range: 5, armor: 5, speed: 9, cost: { cloth: 1, steel: 2, horses: 1 } },
  fieldArtillery: { arm: 'lightArtillery', fire: 10, melee: 3, range: 11, armor: 4, speed: 5, cost: { lumber: 1, steel: 3, horses: 1 } },
  siegeArtillery: { arm: 'heavyArtillery', fire: 17, melee: 2, range: 12, armor: 3, speed: 3, cost: { lumber: 1, steel: 5 } },
  // Племена Нового Света (Й15): державы их не нанимают. Конных подогнали под бой с вики: девять отбились от десяти полков.
  clubmen: { arm: 'lightInfantry', fire: 0, melee: 4, range: 1, armor: 3, speed: 4, cost: FREE },
  spearmen: { arm: 'lineInfantry', fire: 0, melee: 5, range: 1, armor: 4, speed: 3, cost: FREE },
  archers: { arm: 'archers', fire: 3, melee: 1, range: 4, armor: 2, speed: 3, cost: FREE },
  horseWarriors: { arm: 'lightCavalry', fire: 3, melee: 9, range: 3, armor: 6, speed: 9, cost: FREE },
} as const satisfies Readonly<Record<string, RegimentSpec>>);
export type RegimentKind = keyof typeof REGIMENTS;
/** Виды, которые нанимают державы; войск племён здесь нет. */
export const REGIMENT_KINDS = Object.freeze(Object.keys(REGIMENTS).filter((kind) => !isTribal(kind))) as readonly RegimentKind[];
export const isRegiment = (name: unknown): name is RegimentKind => typeof name === 'string' && Object.hasOwn(REGIMENTS, name);

/** Эпоха полка, 1–4: в каждой эпохе один вид лёгкой пехоты, и он стоит в таблице её первым. */
export const eraOf = (kind: RegimentKind): number => REGIMENT_KINDS.slice(0, REGIMENT_KINDS.indexOf(kind) + 1).filter((k) => REGIMENTS[k].arm === 'lightInfantry').length;
/** Ч29: сколько стоит послать в атаку один полк, по его эпохе 1–4 [Н]. */
export const ATTACK_PRICE = Object.freeze([50, 75, 100, 125]) as readonly number[];
/** Ч29: во сколько раз дешевле атаки у державы с наукой `cheapAttacks` [Н]. */
export const CHEAP_ATTACKS = 2;

/** Ч47: сколько полков стороны бьётся в одном бою [М]; наука поднимает предел полем `battleLimit`. */
export const BATTLE_LIMIT = 10;
/** Ч47: какую долю мест отдают орудиям, если есть кому стоять рядом [Н]. */
export const GUN_SHARE = 1 / 2;

/** Ш2: полки в столице малой страны в начале партии [Н]. */
export const GARRISON: readonly RegimentKind[] = ['pikemen', 'pikemen', 'arquebusiers', 'arquebusiers'];
/** Ш8: потери полка за ход без еды; на 100 полк погибает [Н]. */
export const HUNGER_LOSS = 25;
/** Ш9: сколько потерь восстанавливает за ход сытый полк [Н]. */
export const REST = 10;

/** Ш13: очки полку за победу и за поражение, сколько очков на медаль и предел медалей [М]. */
export const MEDALS = Object.freeze({ won: 5, lost: 3, points: 15, max: 4 });
/** Э13: сколько процентов казны павшей державы забирает захватчик столицы [Н]; подбирается на балансе. */
export const PLUNDER = 50;
/** Г28, У25: пушки фортов от слабых к сильным [М]. */
export const GUNS = Object.freeze({
  royal: { fire: 9, range: 9, armor: 2 },
  heavy: { fire: 13, range: 11, armor: 2 },
  siege: { fire: 17, range: 13, armor: 3 },
});
export type GunKind = keyof typeof GUNS;
/** Ч7: дистанции раундов под стенами и в поле [Н]. */
export const SIEGE_ROUNDS: readonly number[] = [13, 11, 9, 7, 5, 3, 1, 1, 1, 1];
export const FIELD_ROUNDS: readonly number[] = [6, 4, 2, 1, 1, 1, 1, 1];
/** Ч17: разброс удара в процентах; один удар из `odds` слабый и один меткий, их сила — тоже в процентах [Н]. */
export const LUCK = Object.freeze({ spread: 30, odds: 10, weak: 50, strong: 150 });
/** Ч23: потери полка, который разбили совсем, но которому было куда уйти [Н]. */
export const ESCAPED = 90;
/** Ч12: на сколько процентов меньше потери за целой стеной, по уровню форта [Н]. */
export const COVER: Readonly<Record<number, number>> = Object.freeze({ 1: 10, 2: 20, 3: 30 });
/** Ч25: сила рукопашной через целую стену в процентах, по уровню форта [Н]. */
export const STORM: Readonly<Record<number, number>> = Object.freeze({ 1: 100, 2: 75, 3: 50 });
/** Ч25: кто штурмует стену на дистанции 1. Конница и пушки не лезут. */
export const STORMERS: readonly Arm[] = ['lightInfantry', 'lineInfantry', 'heavyInfantry', 'archers'];
/** Ч26: сколько потерь держит стена на уровень форта; защита у неё — как у пушки [Н]. */
export const WALL = 100;
/** Ч27, Ч46: дальше какой дистанции пушки форта бьют вполсилы и дальше какой защитники бьют только по полкам с огнём, а по заслону артиллерии — вполсилы [Н]. */
export const FAR = Object.freeze({ half: 5, picky: 3 });
/** Ч28: во сколько раз сильнее артиллерия атакующего бьёт по пушкам форта и по стене [Н]. */
export const BREACH = 2;
