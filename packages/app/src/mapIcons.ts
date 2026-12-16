// Значки схемы `@imp/sketch` → иконки с листа: сырьё клетки, найденное месторождение, отряды. DOM нет.
// Сырьё и месторождения меняются в готовом рисунке, отряды рисует `unitArt` — настройка схемы.
import { TERRAIN } from '@imp/rules/content';
import { svgIcon } from './icons.ts';
import { WORDS } from './words.ts';

const ORES = ['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'] as const;
const oreOf = new Map<string, string>(ORES.map((ore) => [WORDS.good[ore]!, ore]));

/** Клетки, где сырьё есть всегда: их значок — товар. Где руду ещё искать, остаётся значок местности. */
const RESOURCES = new Map(Object.values(TERRAIN).filter((t) => t.resource && !t.needsSurvey && !t.water).map((t) => [t.code.charCodeAt(0), t.resource as string]));

export function iconMap(svg: string): string {
  return svg
    .replace(/(<symbol id="sk-t-(\d+)"[^>]*>).*?<\/symbol>/g, (all, head: string, code: string) => {
      const good = RESOURCES.get(Number(code));
      return good ? `${head}${svgIcon(good, 0, 0, 20)}</symbol>` : all;
    })
    // Товар крупнее прежнего значка: иначе на телефоне его не узнать.
    .replace(/<use href="#sk-t-(\d+)" x="14" y="9" width="24" height="24"\/>/g, (all, code: string) =>
      RESOURCES.has(Number(code)) ? `<use href="#sk-t-${code}" x="11" y="7" width="28" height="28"/>` : all)
    .replace(/<title>([^<]*)<\/title><circle cx="33" cy="7.5"[^>]*\/><text\b[^>]*>[^<]*<\/text>/g, (all, title: string) => {
      const ore = oreOf.get(title);
      return ore ? `<title>${title}</title>${svgIcon(ore, 20, 1, 19)}` : all;
    });
}

/** Отряд на карте: портрет на кружке цвета державы, в рамке 26×30. */
export const unitArt = (kind: string, color: string): string =>
  `<circle cx="13" cy="15" r="12.500" fill="#fff"/><circle cx="13" cy="15" r="11.500" fill="${color}"/><circle cx="13" cy="15" r="9.300" fill="#f4ead2"/>${svgIcon(kind, 2, 3, 22)}`;
