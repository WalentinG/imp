// Что даёт наука — словами, по полям её строки в таблице `TECHS`. DOM здесь нет.
import { CATCH_UP, TECHS, type TechId } from '@imp/rules/content';
import type { TechPrice } from '@imp/rules/modules/technology';
import { turnsWord } from './cellFacts.ts';
import { word } from './words.ts';

export type TechRow = (typeof TECHS)[TechId];

/** Имя первой науки, которая это открывает; нет такой — `null`. */
export function techThat(opens: (tech: TechRow) => boolean): string | null {
  const id = (Object.keys(TECHS) as TechId[]).find((tech) => opens(TECHS[tech]));
  return id ? word('tech', id) : null;
}

/** Причина «нужна наука» с именем науки: «нужна наука «Ученичество»»; прочие причины — как есть. */
export function withTech(reason: string, opens: (tech: TechRow) => boolean): string {
  const name = reason.endsWith('нужна наука') && techThat(opens);
  return name ? `${reason} «${name}»` : reason;
}

/** «рецепт: сталь · форт до уровня 3». */
export function gives(id: TechId): string {
  const t = TECHS[id];
  const levels = Object.entries(t.levels).map(([good, level]) => `${word('good', good)} до уровня ${level}`);
  const rest = [
    ...levels,
    t.recipe && `рецепт: ${word('recipe', t.recipe)}`,
    t.training && `обучение: ${word('worker', t.training)}`,
    t.regiment && `полк: ${word('regiment', t.regiment)}`,
    t.ship && `корабль: ${word('ship', t.ship)}`,
    t.guns && `пушки фортов: ${word('gun', t.guns)}`,
    t.fort && `форт до уровня ${t.fort}`,
    t.roads && `дороги везут ${t.roads}`,
    t.rails && `рельсы: ${t.rails.map((code) => word('terrain', code)).join(', ')}`,
    t.towns && 'улучшение городов',
    t.slots ? `мест для проектов +${t.slots}` : '',
    t.boost ? `вклад в науку +${t.boost}%` : '',
    t.bids && `заявок на рынке: ${t.bids}`,
    t.catch && `улов +${t.catch}%`,
    t.credit ? `предел долга +${t.credit}%` : '',
    t.discount ? `проценты −${t.discount}` : '',
    t.embassies && 'посольства',
    t.merchants && 'купцы',
    t.mildWars && 'война вдвое дешевле',
    t.cheapAttacks && 'атаки вдвое дешевле',
    t.battleLimit && `в бою до ${t.battleLimit} полков`,
    t.unions && 'союз держав в империю',
  ].filter(Boolean).join(' · ');
  return rest || 'открывает следующие науки';
}

/** Почему наука дешевле, по причине на строку: «знают 3 державы −30%», «известна 8 ходов −16%» (У30). */
export function lessWhy({ knowers: { length: n }, age, less, lessPowers, lessTurns }: TechPrice): string[] {
  return [
    n === 1 ? `Знает 1 держава −${lessPowers}%` : `Знают ${n} ${n < 5 ? 'державы' : 'держав'} −${lessPowers}%`,
    ...(lessTurns ? [`Известна ${turnsWord(age)} −${lessTurns}%`] : []),
    ...(less < lessPowers + lessTurns ? [`Вместе не больше ${CATCH_UP.max}%`] : []),
  ];
}
