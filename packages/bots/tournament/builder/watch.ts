// Кто на кого собрался: строка на состояние партии — растущий, цель ли строитель и кто из держав идёт на него. Годится и для партии мерки, и для журнала человека.
import { seenBy, type Game, type PowerId } from '@imp/rules';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { capitalOf, provincesHeld } from '@imp/rules/modules/politics';
import { bot, planned } from '../../src/index.ts';
import { bandOf, risingOf } from '../../src/bot/leader.ts';
import { dip, nav, pol, powersOf, workersOf } from '../../src/bot/parts.ts';
import { forsaken, growth, isSoft } from '../../src/bot/soft.ts';

/** Что боты решают в этом состоянии о державе `seat`: воюют, объявляют войну, уходят из союза, держат блокаду. */
export function plotters(game: Game, seat: PowerId, world: number): { war: PowerId[]; declare: PowerId[]; leave: PowerId[]; blockade: PowerId[] } {
  const cast = planned(game.state.settings.powers, world);
  const others = powersOf(game).filter((p) => p !== seat);
  const orders = new Map(others.map((p) => [p, bot(seenBy(game, p), p, cast[p])]));
  const says = (order: string): PowerId[] => others.filter((p) => orders.get(p)!.some((o) => o.order === order && o.to === seat));
  const port = capitalOf(pol(game), seat);
  return {
    war: others.filter((p) => atWar(dip(game), p, seat)), declare: says('war'), leave: says('leave'),
    blockade: others.filter((p) => nav(game).ships.some((s) => s.owner === p && s.mission?.kind === 'blockade' && s.mission.port === port)),
  };
}

export const WATCH = 'ход | области | рабочие | полки (у остальных в среднем) | рост, обычный — 1 | растущий | добыча | союзники | воюют | объявляют войну | уходят из союза | блокада';

export function watchLine(game: Game, seat: PowerId, world: number): string {
  const rest = powersOf(game).filter((p) => p !== seat);
  const { war, declare, leave, blockade } = plotters(game, seat, world);
  const list = (names: readonly string[]): string => names.join(', ') || '—';
  return [
    game.state.turn, provincesHeld(game.state.settings, pol(game), seat), workersOf(game, seat), `${bandOf(game, seat)} (${(rest.reduce((n, p) => n + bandOf(game, p), 0) / (rest.length || 1)).toFixed(1)})`,
    growth(game, seat).toFixed(2), risingOf(game) ?? '—', isSoft(game, seat) ? (forsaken(game, seat) ? 'да, союз не прикроет' : 'да') : 'нет',
    list(alliesOf(dip(game), seat)), list(war), list(declare), list(leave), list(blockade),
  ].join(' | ');
}
