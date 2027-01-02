// Место сильного строителя: рост, как у автора в его партии (мир 618, Испания) — к 50-му ходу 18 рабочих, четыре полка и союз с 24-го хода. Бот-строитель сам столько не набирает, поэтому прибавка — руками, на каждом ходу.
import type { Game, PowerId } from '@imp/rules';
import { alliesOf, atWar, pairKey } from '@imp/rules/modules/diplomacy';
import type { Regiment } from '@imp/rules/modules/army';
import { arm, dip, homeOf, ind, powersOf, regimentsOf, shelf, workersOf } from '../../src/bot/parts.ts';

const patch = (game: Game, module: string, part: object): Game => ({ ...game, state: { ...game.state, modules: { ...game.state.modules, [module]: { ...(game.state.modules[module] as object), ...part } } } });

/** Рабочих к ходу: с шести на десятом до восемнадцати на пятидесятом и дальше так же. */
const crewAt = (turn: number): number => Math.round(6 + (12 * Math.max(0, turn - 10)) / 40);
const PACT = 24;
const BAND = 4;

/** Партия перед ходом с прибавкой державе `seat`; `friend` — союзник с хода PACT. */
export const enriched = (seat: PowerId, friend: PowerId) => (game: Game): Game => {
  const { turn } = game.state;
  if (!powersOf(game).includes(seat)) return game;
  const lack = Math.max(0, crewAt(turn) - workersOf(game, seat));
  const { workers } = ind(game);
  const own = workers[seat]!;
  let now = patch(game, 'industry', { workers: { ...workers, [seat]: { ...own, peasant: { ...own.peasant, total: own.peasant.total + lack } } } });
  now = patch(now, 'stock', { [seat]: { ...shelf(now, seat), money: shelf(now, seat).money + 5 * turn, grain: Math.max(60, shelf(now, seat).grain) } });
  if (turn !== PACT) return now;
  const has = regimentsOf(now, seat);
  const more = Array.from({ length: Math.max(0, BAND - has.length) }, (_, i): Regiment => ({ id: `${seat}-guard-${i + 1}`, owner: seat, kind: 'pikemen', province: homeOf(now, seat), losses: 0, points: 0 }));
  now = patch(now, 'army', { regiments: [...arm(now), ...more] });
  const state = dip(now);
  return atWar(state, seat, friend) || alliesOf(state, seat).length || alliesOf(state, friend).length ? now : patch(now, 'diplomacy', { alliances: [...state.alliances, pairKey(seat, friend)] });
};
