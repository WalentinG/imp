import type { Game, Order, PowerId } from '@imp/rules';

/** Ъ2: бот — чистая функция «партия глазами державы → приказы». Памяти и случайности у него нет. */
export type Bot = (game: Game, power: PowerId) => Order[];
