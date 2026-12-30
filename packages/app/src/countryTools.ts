// «Договоры»: дела, которые берут в руку, как свитки оригинала: сперва дело, потом страна на карте. Кому подходит, почему нет, что в приказе. DOM здесь нет.
import { ALLY_STANDING, JOIN_RELATION, MISSION_COST, PACT_RELATION } from '@imp/rules/content';
import type { Verdict } from '@imp/rules';
import { countryOrder, countrySpending, joinGaps, ordered, orderedFor, type CountryOrder } from './countryOrders.ts';
import type { Scene, Sign } from './countryParts.ts';
import { check } from './draft.ts';
import { plain } from './orderWords.ts';
import { purseOf } from './purse.ts';
import { withTech } from './techText.ts';
import type { Realms } from './tribes.ts';
import { powerName } from './words.ts';

/** Дело в руке. «В империю» одно на всех: державе это `absorb`, остальным — `join`. */
export type Tool = Exclude<CountryOrder, 'absorb'>;

interface Face {
  readonly sign: Sign;
  readonly label: string;
  /** Почему дело сейчас ни к кому не подходит. */
  readonly idle: string;
}
export const TOOLS: Readonly<Record<Tool, Face>> = {
  consulate: { sign: 'consulate', label: 'Консульство', idle: 'Консульство открыть негде' },
  embassy: { sign: 'embassy', label: 'Посольство', idle: 'Сперва нужно консульство' },
  pact: { sign: 'pact', label: 'Пакт', idle: 'Сперва нужно посольство' },
  join: { sign: 'join', label: 'В империю', idle: `Нужны посольство и ${JOIN_RELATION} отношений — больше, чем у соперников` },
  ally: { sign: 'ally', label: 'Союз', idle: 'Предложить союз некому' },
  leave: { sign: 'ally', label: 'Выйти из союза', idle: 'Союза нет' },
  peace: { sign: 'peace', label: 'Мир', idle: 'Вы ни с кем не воюете' },
  war: { sign: 'war', label: 'Война', idle: 'Воевать не с кем' },
  defend: { sign: 'ally', label: 'Заступиться', idle: 'Защиты никто не просит' },
  yield: { sign: 'join', label: 'Уйти в империю', idle: 'Вас никто не зовёт' },
};
const FOR_SMALL: readonly Tool[] = ['consulate', 'embassy', 'pact', 'defend'];
const FOR_POWERS: readonly Tool[] = ['ally', 'leave', 'yield'];

const isPower = ({ seen }: Scene, id: string): boolean => seen.state.settings.powers.includes(id);

/** Каким приказом станет дело для этой страны. */
export const orderOf = (scene: Scene, tool: Tool, id: string): CountryOrder => (tool === 'join' && isPower(scene, id) ? 'absorb' : tool);

/** Стоит ли это дело у страны в черновике: второе касание его снимет. */
export const inOrder = (scene: Scene, tool: Tool, id: string): boolean => ordered(scene.draft, scene.me, orderOf(scene, tool, id), id);

const no = (reason: string): Verdict => ({ ok: false, reason });
/** Сколько денег просит дело. */
const price = (tool: Tool): number => (tool === 'consulate' || tool === 'embassy' ? MISSION_COST[tool].money ?? 0 : 0);

/** Можно ли сделать это со страной и почему нет — уже словами игрока. */
export function verdictOf(scene: Scene, realms: Realms, tool: Tool, id: string): Verdict {
  const { seen, me, draft } = scene;
  if (id === me) return no('Это ваша страна');
  if (realms.colonies.some((c) => c.tribe === id)) return no('Дела колонии ведёт её хозяин');
  if (realms.distant.includes(id)) return no('Столица ещё не открыта');
  if (isPower(scene, id) ? FOR_SMALL.includes(tool) : FOR_POWERS.includes(tool)) return no(isPower(scene, id) ? 'Это дело — для малых стран' : 'Это дело — для великих держав');
  if (realms.tribes.includes(id) && (tool === 'war' || tool === 'peace')) return no('Племени войну не объявляют'); // Й16
  const order = orderOf(scene, tool, id);
  const verdict = check(seen, countryOrder(me, order, id));
  if (!verdict.ok) {
    if (order === 'join') return no(joinGaps(seen, me, id).map(plain).join(' · ') || plain(verdict.reason));
    return no(withTech(plain(verdict.reason), order === 'absorb' ? (t) => !!t.unions : (t) => !!t.embassies));
  }
  // Казна уже без всего запланированного; приказ, который это дело сменит, свои деньги вернёт.
  const back = countrySpending(seen, orderedFor(draft, me, id), me) - countrySpending(seen, [], me);
  return price(tool) && price(tool) > purseOf(seen, draft, me).money + back ? no('Не хватает денег') : verdict;
}

/** Дела на табличке: семь всегда, остальные — когда для них есть повод. */
export function toolsOf({ state, me }: Scene): Tool[] {
  return [
    'consulate', 'embassy', 'pact', 'join', 'ally',
    ...(state.alliances.some((key) => key.split('|').includes(me)) ? ['leave' as const] : []),
    'peace', 'war',
    ...(state.pleas.length ? ['defend' as const] : []),
    ...(state.unions.some(([, weak]) => weak === me) ? ['yield' as const] : []),
  ];
}

/** Почему дело не взять в руку: оно ни к кому не подходит. Подходит или уже стоит в приказе — `null`. */
export function idleWhy(scene: Scene, realms: Realms, tool: Tool): string | null {
  const reasons: string[] = [];
  for (const id of [...scene.seen.state.settings.powers, ...realms.minors, ...realms.tribes]) {
    if (inOrder(scene, tool, id)) return null;
    const verdict = verdictOf(scene, realms, tool, id);
    if (verdict.ok) return null;
    reasons.push(verdict.reason);
  }
  return reasons.find((r) => r === 'Не хватает денег') ?? (tool === 'join' ? undefined : reasons.find((r) => r.includes('нужна наука'))) ?? TOOLS[tool].idle;
}

/** Мелкая строка под делом: цена, условие или кто о нём просит. */
export function toolNote({ state, me }: Scene, tool: Tool): string {
  const names = (list: readonly string[]): string => [...new Set(list)].map(powerName).join(', ');
  const from = (pairs: readonly (readonly [string, string])[]): string => names(pairs.filter(([, to]) => to === me).map(([who]) => who));
  const asks = (who: string, word: string): string => (who ? `${word} ${who}` : '');
  switch (tool) {
    case 'consulate': case 'embassy': return String(price(tool));
    case 'pact': return `+${PACT_RELATION} отношений`;
    case 'join': return `с ${JOIN_RELATION} отношений`;
    case 'ally': return asks(from(state.proposals), 'предлагает') || `с ${ALLY_STANDING} отношений`;
    case 'peace': return asks(from(state.offers), 'предлагает');
    case 'war': return asks(names(state.calls.filter((c) => c.ally === me).map((c) => c.victim)), 'зовёт');
    case 'defend': return asks(names(state.pleas.map(([minor]) => minor)), 'просит');
    case 'yield': return asks(from(state.unions), 'зовёт');
    case 'leave': return '';
  }
}
