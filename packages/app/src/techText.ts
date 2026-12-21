// Что даёт наука — словами, по полям её строки в таблице `TECHS`. DOM здесь нет.
import { TECHS, type TechId } from '@imp/rules/content';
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

/** «рецепт: сталь · форт до уровня 3». Пусто — наука только открывает дорогу к следующим. `signs` — уровни товаров и рецепт рисуются значками (`techSigns.ts`), словами — остальное; без остального — пусто. */
export function gives(id: TechId, signs = false): string {
  const t = TECHS[id];
  const levels = signs ? [] : Object.entries(t.levels).map(([good, level]) => `${word('good', good)} до уровня ${level}`);
  const rest = [
    ...levels,
    !signs && t.recipe && `рецепт: ${word('recipe', t.recipe)}`,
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
    t.unions && 'союз держав в империю',
  ].filter(Boolean).join(' · ');
  return rest || (signs && (Object.keys(t.levels).length || t.recipe) ? '' : 'открывает следующие науки');
}
