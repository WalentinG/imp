// Значки схемы `@imp/sketch` → иконки с листа: сырьё клетки, найденное месторождение, отряды. DOM нет.
// Меняется готовый рисунок: сама схема об иконках не знает.
import { TERRAIN, UNIT_KINDS } from '@imp/rules/content';
import { svgIcon } from './icons.ts';
import { WORDS } from './words.ts';

const ORES = ['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'] as const;
const oreOf = new Map<string, string>(ORES.map((ore) => [WORDS.good[ore]!, ore]));
/** Схема называет старателя «старатель (разведка)», поэтому сравнивается начало. */
const unitOf = (title: string): string | undefined => UNIT_KINDS.find((kind) => title.startsWith(WORDS.unit[kind]));

/** Клетки, где сырьё есть всегда: их значок — товар. Где руду ещё искать, остаётся значок местности. */
const RESOURCES = new Map(Object.values(TERRAIN).filter((t) => t.resource && !t.needsSurvey && !t.water).map((t) => [t.code.charCodeAt(0), t.resource as string]));

export function iconMap(svg: string): string {
  return svg
    .replace(/(<symbol id="sk-t-(\d+)"[^>]*>).*?<\/symbol>/g, (all, head: string, code: string) => {
      const good = RESOURCES.get(Number(code));
      return good ? `${head}${svgIcon(good, 0, 0, 20)}</symbol>` : all;
    })
    // Товар крупнее прежнего значка: иначе на телефоне его не узнать.
    .replace(/<use href="#sk-t-(\d+)" x="10" y="7" width="20" height="20"\/>/g, (all, code: string) =>
      RESOURCES.has(Number(code)) ? `<use href="#sk-t-${code}" x="6" y="4" width="28" height="28"/>` : all)
    .replace(/<title>([^<]*)<\/title><circle cx="33" cy="7.5"[^>]*\/><text\b[^>]*>[^<]*<\/text>/g, (all, title: string) => {
      const ore = oreOf.get(title);
      return ore ? `<title>${title}</title>${svgIcon(ore, 20, 1, 19)}` : all;
    })
    .replace(/(<title>([^<]*)<\/title><circle cx="([\d.]+)" cy="22") r="6"([^>]*\/>)<text\b[^>]*>[^<]*<\/text>/g, (all, head: string, title: string, cx: string, tail: string) => {
      const kind = unitOf(title);
      return kind ? `${head} r="9"${tail}${svgIcon(kind, Number(cx) - 8.5, 13.5, 17)}` : all;
    });
}
