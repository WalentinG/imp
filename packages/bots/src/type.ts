import type { Game, Order, PowerId } from '@imp/rules';
import type { Character } from './character.ts';

/** Ъ2: бот — чистая функция «партия глазами державы, характер → приказы». Памяти и случайности у него нет. Версии до характеров третий довод не читают. */
export type Bot = (game: Game, power: PowerId, character?: Character) => Order[];
