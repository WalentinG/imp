// Счёт турнира «Честной карты»: места по цене и приёмка (Ь29–Ь32).
import type { PowerId } from '@imp/rules';
import { SIX } from '../maps.ts';
import { ratioOf, shareOf, type Share } from '../score.ts';
import type { FairWorld } from './game.ts';

/** Ь30: доля побед каждого места и допуск. */
const FAIR = 1 / SIX.length;
const SLACK = 0.03;
const near = ({ share }: Share): boolean => Math.abs(share - FAIR) <= SLACK + 1e-9;

export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const winners = ({ games }: FairWorld): number[] => games.flatMap(({ place }) => place ?? []);
export const winsIn = (worlds: readonly FairWorld[]): number => sum(worlds.map((w) => winners(w).length));

/** Ь29: места мира от самого дорогого к самому дешёвому. */
export const byPrice = ({ prices }: FairWorld): number[] => prices.map((_, place) => place).sort((a, b) => prices[b]! - prices[a]! || a - b);

/** Ь32: доля побед мест, которые `pick` выбирает в каждом мире; разброс — по мирам. */
export const winsOf = (worlds: readonly FairWorld[], pick: (world: FairWorld) => readonly number[]): Share =>
  shareOf(worlds.map((w) => ({ hits: winners(w).filter((place) => pick(w).includes(place)).length, of: winners(w).length })));

/** Ь41: доля побед державы, где бы она ни сидела. */
export const winsBy = (worlds: readonly FairWorld[], power: PowerId): Share =>
  shareOf(worlds.map((w) => ({ hits: w.games.filter(({ place, seats }) => place !== null && seats?.[place] === power).length, of: winners(w).length })));

/** Ь41: у каждого имени 16,7% побед ± 3 пункта. */
export const areKitsEven = (worlds: readonly FairWorld[]): boolean => SIX.every((power) => near(winsBy(worlds, power)));

/** Ь29, Ь30: доли побед по цене, с самого дорогого места. */
export const ranks = (worlds: readonly FairWorld[]): Share[] => SIX.map((_, rank) => winsOf(worlds, (w) => [byPrice(w)[rank]!]));

/** Ь30: у каждого места по цене 16,7% побед ± 3 пункта. */
export const isEven = (worlds: readonly FairWorld[]): boolean => ranks(worlds).every(near);

/** Ь31: на сколько доля двух самых дорогих мест больше доли двух самых дешёвых. */
export const gap = (worlds: readonly FairWorld[]): Share =>
  ratioOf(worlds.map((w) => {
    const order = byPrice(w);
    const of = (places: readonly number[]): number => winners(w).filter((place) => places.includes(place)).length;
    return { hits: of(order.slice(0, 2)) - of(order.slice(-2)), of: winners(w).length };
  }));

export const predicts = (worlds: readonly FairWorld[]): boolean => gap(worlds).low > 0;

/** Области к концу партии у места по цене, среднее: мера силы и там, где победы не было. */
export const heldAt = (worlds: readonly FairWorld[], pick: (world: FairWorld) => number): Share =>
  ratioOf(worlds.map((w) => ({ hits: sum(w.games.map(({ held }) => held[pick(w)]!)), of: w.games.length })));
