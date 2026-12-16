// Ь49: свобода стратегии — держатся ли победы земли на одном характере.
import { CHARACTERS } from '../../src/index.ts';
import type { FairWorld } from './game.ts';
import { sum } from './score.ts';

/** Столько характеров берут не меньше такой доли побед земли. */
const STYLES = 3;
const LEAST = 0.1;

export const STYLE_NAMES = Object.keys(CHARACTERS);

/** Победы земли `place` по характерам, в порядке STYLE_NAMES. */
export const styleWins = (worlds: readonly FairWorld[], place: number): number[] =>
  STYLE_NAMES.map((name) => sum(worlds.map(({ games }) => games.filter((g) => g.place === place && g.characters?.[place] === name).length)));

/** Победы земли не держатся на одном характере. */
export function isFree(worlds: readonly FairWorld[], place: number): boolean {
  const wins = styleWins(worlds, place);
  const all = sum(wins);
  return all > 0 && wins.filter((n) => n / all >= LEAST).length >= STYLES;
}
