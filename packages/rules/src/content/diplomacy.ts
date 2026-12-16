// Числа дипломатии. Источник: «Свод правил — дипломатия», разделы 3–5, и «Свод правил — договоры», разделы 2–7.

import type { Bundle } from './goods.ts';

/** Представительства от низшего к высшему; их имена — это и имена приказов. */
export const MISSIONS = ['consulate', 'embassy'] as const;
export type Mission = (typeof MISSIONS)[number];

/** А1: цена представительства [М]. */
export const MISSION_COST: Readonly<Record<Mission, Bundle>> = Object.freeze({
  consulate: Object.freeze({ money: 500 }),
  embassy: Object.freeze({ money: 1000 }),
});

/** А7: сколько отношений даёт одна сделка за ход [Н]. */
export const DEAL_RELATION = 1;
/** А8: подарок за ход в долларах → сколько отношений он даёт [Н]. */
export const GIFTS: ReadonlyMap<number, number> = new Map([[100, 1], [300, 2], [1000, 4], [3000, 7]]);

/** А10: отношения, с которых страну можно звать в империю [Н]. */
export const JOIN_RELATION = 100;
/** А16: на сколько падают отношения с остальными странами за каждую присоединённую или захваченную область (А16, Э10) [Н]. */
export const PROVINCE_PENALTY = 5;

/** Ы1: пределы отношений двух держав [Н]. */
export const STANDING_MIN = -100;
export const STANDING_MAX = 100;
/** Ы3: на сколько за ход отношения ниже нуля растут к нулю [Н]. */
export const STANDING_RECOVERY = 1;
/** Ы5: на сколько падают отношения двух держав, когда одна объявила войну другой [Н]. */
export const WAR_STANDING = 20;

/** Ы6: с каких отношений страна считается другом [Н]. */
export const FRIEND_RELATION = 50;
/** Ы6: сколько отношений теряет объявивший войну с каждым другом жертвы [Н]. */
export const WAR_FRIENDS_PENALTY = 10;
/** Ы7: на сколько лучше относятся к объявившему державы, у которых с жертвой отношения ниже нуля [Н]. */
export const WAR_ENEMIES_BONUS = 5;

/** Ы9: сколько отношений даёт пакт о ненападении, один раз [Н]. */
export const PACT_RELATION = 10;
/** Ы11: на сколько падают отношения со всеми, когда держава нарушила слово [Н]. */
export const BREACH_PENALTY = 30;

/** У27: во сколько раз «пропаганда» уменьшает Ы6 и Ы11 за объявление войны [Н]. */
export const MILD_WARS = 2;

/** Ы13: с каких отношений держав можно предложить союз [Н]. */
export const ALLY_STANDING = 0;

/** Ы24: с каких отношений со страной держава может вступиться за неё [Н]. */
export const DEFEND_RELATION = 50;

/** Ы30: во сколько раз больше областей и полков должно быть у зовущей державы [Н]. */
export const HOPELESS = 3;
