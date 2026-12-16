// Значки схемы `@imp/sketch` → иконки с листа: местность и сырьё клетки, найденное месторождение, порт, отряды. DOM нет.
// Всё, кроме отрядов, меняется в готовом рисунке, отряды рисует `unitArt` — настройка схемы.
import { TERRAIN } from '@imp/rules/content';
import { svgIcon } from './icons.ts';
import { WORDS } from './words.ts';

const ORES = ['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'] as const;
const oreOf = new Map<string, string>(ORES.map((ore) => [WORDS.good[ore]!, ore]));

/** Значок клетки: где сырьё есть всегда — товар, где руду ещё искать — сама местность. */
const CELLS = new Map(Object.values(TERRAIN).filter((t) => (t.resource || t.needsSurvey) && !t.water).map((t) => [t.code.charCodeAt(0), t.needsSurvey ? `terrain:${t.code}` : (t.resource as string)]));

export function iconMap(svg: string): string {
  return svg
    .replace(/(<symbol id="sk-t-(\d+)"[^>]*>).*?<\/symbol>/g, (all, head: string, code: string) => {
      const name = CELLS.get(Number(code));
      return name ? `${head}${svgIcon(name, 0, 0, 20)}</symbol>` : all;
    })
    // Иконка крупнее прежнего значка: иначе на телефоне её не узнать.
    .replace(/<use href="#sk-t-(\d+)" x="14" y="9" width="24" height="24"\/>/g, (all, code: string) => {
      const name = CELLS.get(Number(code));
      if (!name) return all;
      return name.startsWith('terrain:') ? `<use href="#sk-t-${code}" x="4" y="3" width="35" height="35"/>` : `<use href="#sk-t-${code}" x="11" y="7" width="28" height="28"/>`;
    })
    .replace(/(<title>порт<\/title>)<circle.*?<\/g>/g, (_, title: string) => `${title}${svgIcon('port', 21, 21, 18)}</g>`)
    .replace(/<title>([^<]*)<\/title><circle cx="33" cy="7.5"[^>]*\/><text\b[^>]*>[^<]*<\/text>/g, (all, title: string) => {
      const ore = oreOf.get(title);
      return ore ? `<title>${title}</title>${svgIcon(ore, 20, 1, 19)}` : all;
    });
}

/** Отряд на карте: портрет на кружке цвета державы, в рамке 26×30. */
export const unitArt = (kind: string, color: string): string =>
  `<circle cx="13" cy="15" r="12.500" fill="#fff"/><circle cx="13" cy="15" r="11.500" fill="${color}"/><circle cx="13" cy="15" r="9.300" fill="#f4ead2"/>${svgIcon(kind, 2, 3, 22)}`;
