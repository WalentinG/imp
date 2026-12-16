// Отказы склада (`stock/refused`): что просили, по имени заявки. DOM нет.
import { powerName, word } from './words.ts';

/**
 * Заявки, об отказе в которых модуль говорит сам событием `orderDropped`: отряды, наём полков и кораблей,
 * представительства. Их `stock/refused` в итог не идёт, иначе один отказ был бы виден дважды.
 * Еда и помощь — исключение: о них `orderDropped` нет.
 */
export const REPEATED = /^(civilians|army|navy|diplomacy):(?!food:|aid:)/;

const WHAT: Readonly<Record<string, (rest: string[]) => string>> = {
  'industry:produce': ([, recipe = '']) => `производство — ${word('recipe', recipe)}`,
  'industry:train': ([, level = '']) => `обучение — ${word('worker', level)}`,
  'industry:recruit': () => 'приём рабочих',
  'industry:food': () => 'еда рабочим',
  'army:food': () => 'еда полкам',
  'navy:food': () => 'еда кораблям',
  'diplomacy:aid': ([, minor = '']) => `помощь — ${powerName(minor)}`,
};

/** Имя заявки `модуль:что:держава:чего` словами; незнакомое возвращается как есть. */
export function claimText(id: string): string {
  const [module = '', what = '', ...rest] = id.split(':');
  if (module === 'technology') return `наука — ${word('tech', rest[0] ?? '')}`;
  if (module === 'trade') return 'покупки на рынке';
  if (module === 'credit') return 'продажа за долги';
  return WHAT[`${module}:${what}`]?.(rest) ?? id;
}
