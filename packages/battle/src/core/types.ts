// Бой на поле: что лежит в состоянии. Ядро не знает ни об экране, ни о партии.
import { REGIMENTS, type Arm, type GunKind } from '@imp/rules/content';

/** 0 — атакует, стоит слева; 1 — обороняется, стоит справа. */
export type Side = 0 | 1;
export type Ground = 'open' | 'crops' | 'woods' | 'hill' | 'wall' | 'breach';
export type Land = 'plain' | 'woods' | 'hills' | 'crops';

export interface Spec {
  readonly arm: Arm | 'general';
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  readonly speed: number;
}

/** Генерал — только на поле боя: сам не бьётся, возвращает дух соседям. Числа — с экрана оригинала. */
export const GENERAL: Spec = { arm: 'general', fire: 0, melee: 1, range: 0, armor: 3, speed: 5 };
export const SPECS: Readonly<Record<string, Spec>> = { ...REGIMENTS, general: GENERAL };

/** ok — в строю; broken — разбит и бежит; fled — убежал с поля; dead — погиб; captured — сдался; away — отведён приказом. */
export type Fate = 'ok' | 'broken' | 'fled' | 'dead' | 'captured' | 'away';

export interface Unit {
  readonly id: number;
  readonly side: Side;
  readonly kind: string;
  readonly medals: number;
  /** Пушка форта: стоит в стене, не ходит. */
  readonly gun: boolean;
  /** Потери до боя — чтобы после боя сказать, сколько потеряно здесь. */
  readonly before: number;
  /** Красное: выбывшие, 0–100. */
  red: number;
  /** Серое: целы, но не бьются. Зелёное — остаток. */
  gray: number;
  /** Клетка поля. */
  at: number;
  mp: number;
  /** Сколько клеток прошёл в этот ход. */
  moved: number;
  /** Уже стрелял или бил в этот ход. */
  acted: boolean;
  done: boolean;
  /** Сбережённые выстрелы: в чужой ход — по первому, кто подойдёт. У пушек форта их два. */
  reserved: number;
  /** Копейная конница после тарана: следующий ход идёт вполовину. */
  winded: boolean;
  fate: Fate;
}

export interface Battle {
  readonly w: number;
  readonly h: number;
  readonly ground: Ground[];
  /** Колонка стены форта; −1 — поле. */
  readonly wall: number;
  readonly fort: number;
  readonly guns: GunKind;
  readonly limit: number;
  /** Прочность стены по клеткам; 0 — не стена или пролом. */
  readonly wallHp: number[];
  readonly units: Unit[];
  turn: number;
  side: Side;
  rng: number;
  over: { winner: Side; why: 'rout' | 'time' | 'retreat' } | null;
}

export type Action =
  | { readonly type: 'move'; readonly unit: number; readonly to: number }
  | { readonly type: 'attack'; readonly unit: number; readonly target: number }
  | { readonly type: 'shell'; readonly unit: number; readonly cell: number }
  | { readonly type: 'rally'; readonly unit: number }
  | { readonly type: 'done'; readonly unit: number }
  | { readonly type: 'endTurn' }
  | { readonly type: 'retreat' };

/** Что случилось — по порядку; экран проигрывает это как кино. */
export type Happening =
  | { readonly type: 'move'; readonly unit: number; readonly path: number[] }
  | { readonly type: 'fire'; readonly unit: number; readonly target: number; readonly from: number; readonly hit: number; readonly luck: -1 | 0 | 1; readonly chance: boolean }
  | { readonly type: 'melee'; readonly unit: number; readonly target: number; readonly hit: number; readonly back: number; readonly charge: boolean }
  | { readonly type: 'fate'; readonly unit: number; readonly fate: Fate }
  | { readonly type: 'flee'; readonly unit: number; readonly path: number[] }
  | { readonly type: 'shell'; readonly unit: number; readonly cell: number; readonly hit: number }
  | { readonly type: 'breach'; readonly cells: number[] }
  | { readonly type: 'rally'; readonly unit: number; readonly healed: { unit: number; by: number }[] }
  | { readonly type: 'turn'; readonly side: Side; readonly turn: number }
  | { readonly type: 'over'; readonly winner: Side; readonly why: 'rout' | 'time' | 'retreat' };

export const green = (u: Pick<Unit, 'red' | 'gray'>): number => Math.max(0, 100 - u.red - u.gray);
export const specOf = (b: Pick<Battle, 'guns'>, u: Pick<Unit, 'kind' | 'gun'>): Spec => (u.gun ? gunSpec(b.guns) : SPECS[u.kind]!);
export const isArtillery = (s: Spec): boolean => s.arm === 'lightArtillery' || s.arm === 'heavyArtillery';
export const isCavalry = (s: Spec): boolean => s.arm === 'lightCavalry' || s.arm === 'heavyCavalry' || s.arm === 'lanceCavalry';
/** Линейная пехота: пики, алебарды, потом штык — конницу встречает остриём и держит строй. */
export const isPike = (s: Spec): boolean => s.arm === 'lineInfantry';
/** Рассыпной строй: лёгкая пехота с ружьём. Ополчение и дубинщики идут толпой. */
export const isLoose = (s: Spec): boolean => s.arm === 'lightInfantry' && s.fire > 0;

import { GUNS } from '@imp/rules/content';
const gunSpec = (kind: GunKind): Spec => ({ arm: 'heavyArtillery', melee: 0, speed: 0, ...GUNS[kind] });
