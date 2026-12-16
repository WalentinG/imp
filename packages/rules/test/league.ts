// Карта тестов договоров: четыре державы и малая страна на карте тестов войны (front.ts).
// Португалия — область 1, Испания — 4, Франция — 5, Голландия — 8 (столица в городе Eight), Альба — области 2 и 3 (столица в городе Three).
// Война с Альбой ведётся из областей 1 и 4; Франция и Голландия до неё не дотягиваются, но с Португалией граничат.
import { createGame, type Game } from '../src/index.ts';
import { GRID, post } from './front.ts';
import { arm, patch } from './helpers.ts';

/** Полки как в `post`, к гарнизону Альбы; денег и еды хватает. */
export function league(posts: Parameters<typeof post>[1] = []): Game {
  const game = createGame(GRID, {
    powers: ['portugal', 'spain', 'france', 'holland'],
    modules: {
      politics: {
        powers: { portugal: { provinces: [1] }, spain: { provinces: [4] }, france: { provinces: [5] }, holland: { provinces: [8], capital: [6, 3] } },
        minors: { alba: { provinces: [2, 3], capital: [4, 0] } },
      },
      stock: { start: { grain: 500, money: 20_000 } },
      technology: { known: ['diplomaticExpertise'] },
    },
  }, 1);
  return patch(game, 'army', { regiments: [...arm(game), ...arm(post(game, posts))] });
}
