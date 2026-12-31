// Поход (Ъ101, Ъ102, Ъ106): есть ли у войска удар в ближайшие ходы — цель у границы, которую оно возьмёт за бой или осадой, откуда бить и сколько это стоит. Памяти нет: поход каждый ход выводится из партии заново.
import type { Game, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, deployed, type Regiment } from '@imp/rules/modules/army';
import { battleLimit } from '@imp/rules/modules/technology';
import { valueOf } from './council.ts';
import { isFit, postedIn, takes } from './force.ts';
import { neighboursOf, pol, powersOf, regimentsOf, tec } from './parts.ts';
import { besiegers, relief } from './siege.ts';
import { riders } from './strikes.ts';

export interface Campaign {
  readonly to: ProvinceId;
  /** Своя область у цели, где собирается войско. */
  readonly from: ProvinceId;
  readonly force: readonly Regiment[];
  /** Сколько боёв нужно: один или осада (Ъ103). */
  readonly battles: number;
  /** Деньги на все бои похода (Ч29). */
  readonly cost: number;
}

/** Ъ106: цель у области, где уже стоит большая часть войска, во столько раз милее: поход не меняют каждый ход. */
const SETTLED = 2;

/** Ъ101: лучший поход `army` на земли `foes` (undefined — ничьи): цель у своей границы, которую войско, собравшись рядом, берёт за бой или осадой и на которую хватает `money`; сперва та, что ценнее на бой. Нет такой — null. `pinned` задан — враг успел стянуть к цели все свои полки, кроме стольких, занятых другими его врагами: так считают удар до объявления войны. */
export function campaign(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], shut: (to: ProvinceId) => boolean = () => false, money = Infinity, pinned?: number): Campaign | null {
  const { owners } = pol(game);
  const rivals = powersOf(game).filter((p) => p !== power && foes.includes(p));
  const limit = battleLimit(tec(game), power);
  const posted = (p: ProvinceId): number => army.filter((r) => r.province === p).length;
  let best: (Campaign & { gain: number }) | null = null;
  for (const to of game.board.provinces.keys()) {
    if (owners[to] === power || !foes.includes(owners[to]) || shut(to)) continue;
    const from = neighboursOf(game.board, to).filter((p) => owners[p] === power).sort((a, b) => posted(b) - posted(a) || a - b)[0];
    if (from === undefined) continue;
    const ready = deployed(riders(game, to, army), limit);
    // Сильнейшие приходят первыми; кого держат другие враги, не придёт.
    const help = pinned === undefined ? undefined : relief(game, to).sort((a, b) => a.losses - b.losses).slice(0, Math.max(0, relief(game, to).length - pinned));
    const plan = takes(game, ready, [...postedIn(game, to), ...(help ?? [])], to) ? { force: ready, battles: 1 } : besiegers(game, ready, to, help);
    if (!plan) continue;
    const cost = attackCost(tec(game), power, plan.force) * plan.battles;
    const gain = (valueOf(game, power, rivals, to) * (2 * posted(from) >= army.length ? SETTLED : 1)) / plan.battles;
    if (cost <= money && (!best || gain > best.gain)) best = { to, from, ...plan, cost, gain };
  }
  return best;
}

/** Ъ102: то же войско через пять-шесть ходов покоя: каждый полк цел (Ш9 лечит 10 за ход, разбит полк с 50), разбитые снова в строю. Чего не возьмёт и оно, того ждать незачем. */
export const rested = (game: Game, army: readonly Regiment[]): Regiment[] => {
  const broken = army.length ? regimentsOf(game, army[0]!.owner).filter((r) => !isFit(r)) : [];
  return [...army, ...broken].map((r) => ({ ...r, losses: 0 }));
};

/** Ъ106: куда идти полкам без дела — в область `from` следующего похода: его считают для них самих, а не берут — для них же здоровых; похода нет и тогда — null: им место в гарнизонах. */
export function muster(game: Game, power: PowerId, foes: readonly (string | undefined)[], spare: readonly Regiment[], shut: (to: ProvinceId) => boolean): ProvinceId | null {
  if (!spare.length) return null;
  return (campaign(game, power, foes, spare.filter(isFit), shut) ?? campaign(game, power, foes, rested(game, spare), shut))?.from ?? null;
}
