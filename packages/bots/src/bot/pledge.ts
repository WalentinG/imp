// Союзы: предложение и ответ на вызов. Все видят одно и то же, поэтому о паре союзников боты не сговариваются.
import type { Game, Order, PowerId } from '@imp/rules';
import { ALLY_STANDING } from '@imp/rules/content';
import { alliesOf, atWar, standingOf } from '@imp/rules/modules/diplomacy';
import { foesOf, harms, helps, sharedFoes } from './aid.ts';
import { armyOf } from './force.ts';
import { garrison } from './garrison.ts';
import { sworn } from './league.ts';
import { risingOf } from './leader.ts';
import { forsaken, isSoft } from './soft.ts';
import { dip, homeOf, powersOf, provincesOf, regimentsOf } from './parts.ts';
import { pointless } from './peace.ts';
import { rivalsNear, strengthOf } from './threat.ts';

/** С этого хода державы ищут союзника. */
const COURTSHIP = 20;

/** Ъ11: державе угрожает чужая, чьи области рядом или чей флот может приплыть, и она сильнее. */
export const threatened = (game: Game, power: PowerId): boolean => rivalsNear(game, power).some((p) => strengthOf(game, p) > strengthOf(game, power));

/** Ъ184: каждый из двоих может ударить по врагам другого. Пары будущих союзников: державы без союзника, которым угрожают, кроме растущего (Ъ23, Ъ137), сперва те, кому угрожают, от слабейших; каждой — первый, с кем можно. Беззащитному союзником не будут: он не поможет, а взять его станет нельзя (Ъ171). При равной силе — по месту столицы, а не по номеру в списке. */
function couples(game: Game): [PowerId, PowerId][] {
  const state = dip(game);
  const might = (p: PowerId): number => regimentsOf(game, p).length + provincesOf(game, p).length;
  // Ъ137: против растущего союзника ищет каждый, а не только тот, кому угрожает сосед.
  const leader = risingOf(game);
  const free = powersOf(game).filter((p) => p !== leader && !isSoft(game, p) && !alliesOf(state, p).length && (leader !== null || threatened(game, p))).sort((a, b) => Number(threatened(game, b)) - Number(threatened(game, a)) || might(a) - might(b) || homeOf(game, a) - homeOf(game, b));
  const pairs: [PowerId, PowerId][] = [];
  while (free.length) {
    const one = free.shift()!;
    const at = free.findIndex((p) => !atWar(state, one, p) && standingOf(state, one, p) >= ALLY_STANDING && helps(game, one, p) && helps(game, p, one));
    if (at >= 0) pairs.push([one, free.splice(at, 1)[0]!]);
  }
  return pairs;
}

/** Ъ186: на кого зовёт союзник (Ы17), и есть чем ударить: полками, не занятыми столицей, и на свои деньги, — иначе через ход бот сам просил бы мира (Ъ102). Нечем — не отвечают: отказ стоит слова (Ы18), а пустая война — удара по себе. */
export function answers(game: Game, power: PowerId): PowerId[] {
  // Ъ174: за того, кого союз больше не прикрывает, не вступаются.
  // Ъ194: с кем через ход всё равно помирятся, на того не идут: обычно мирится с ним и жертва, и вызов снимают без штрафа (Ы19).
  const calls = dip(game).calls.filter((c) => c.ally === power && !forsaken(game, c.victim) && !sworn(game, power, c.attacker) && !atWar(dip(game), power, c.attacker)).map((c) => c.attacker);
  const home = homeOf(game, power);
  return [...new Set(calls)].filter((to) => {
    const army = armyOf(game, power);
    const guard = garrison(game, power, [...foesOf(game, power), to], army, [home]).get(home) ?? [];
    return harms(game, power, to) && !pointless(game, power, to, army.filter((r) => !guard.includes(r)), true);
  });
}

/** Предложение союза и ответы на вызовы (Ы12, Ы17). */
export function pledges(game: Game, power: PowerId): Order[] {
  const state = dip(game);
  const pair = game.state.turn < COURTSHIP ? undefined : couples(game).find((c) => c.includes(power));
  // Ъ186: помочь в беде нечем — из союза выходят заранее и без штрафа (Ы15): в час вызова выход стоил бы слова (Ы18). Из общей войны не выходят.
  const vain = alliesOf(state, power).filter((a) => !state.calls.some((c) => c.ally === power && c.victim === a) && !sharedFoes(game, power).some((f) => atWar(state, a, f)) && !helps(game, power, a));
  // Ъ174: ушедшего в отрыв и беззащитного не прикрывают: выйти — в этот ход, идти на него — со следующего.
  const left = alliesOf(state, power).filter((a) => forsaken(game, a) && !vain.includes(a) && !state.calls.some((c) => c.ally === power && c.victim === a));
  return [
    ...[...vain, ...left].map((to) => ({ power, order: 'leave', to })),
    ...(pair ? [{ power, order: 'ally', to: pair.find((p) => p !== power)! }] : []),
    ...answers(game, power).map((to) => ({ power, order: 'war', to })),
  ];
}
