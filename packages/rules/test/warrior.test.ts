// Карта с сухими границами и бот-воин части 7в («Свод правил — армия и бой», раздел 11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { borders } from '../src/board/index.ts';
import { resolveTurn } from '../src/index.ts';
import { WOOL_SELLER } from './bot.ts';
import { border } from './border.ts';
import { arm } from './helpers.ts';
import { said } from './lands.ts';
import { SIX } from './six.ts';
import { foodIncome, shipsOf, workersOf } from './steward.ts';
import { warrior } from './warrior.ts';

test('карта 7в: 18 областей, у каждой город; держава граничит по суше с соседями слева и справа', () => {
  const { board, state } = border();
  const own = (i: number): number[] => (state.settings.modules.politics as any).powers[SIX[i]!].provinces;
  assert.equal(board.provinces.size, 18);
  assert.ok([...board.provinces.values()].every((p) => p.town !== null));
  const touch = (i: number, j: number): boolean => own(i).some((a) => own(j).some((b) => borders(board, a, b)));
  for (let i = 0; i < SIX.length; i++) for (let j = i + 1; j < SIX.length; j++) assert.equal(touch(i, j), j === i + 1, `${SIX[i]} — ${SIX[j]}`);
});

test('бот-воин: за 50 ходов у каждой державы армия, никто не голодает, приказы принимаются', () => {
  let game = border();
  for (let n = 1; n <= 50; n++) {
    const { events, game: next } = resolveTurn(game, SIX.flatMap((power) => warrior(game, power)));
    assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused|bankrupt/.test(e.type)), [], `ход ${n}`);
    assert.ok(said(events, 'industry/fed').every((d) => d.died === 0) && said(events, 'army/fed').every((d) => d.hungry === 0) && said(events, 'navy/fed').every((d) => d.hungry === 0), `ход ${n}`);
    game = next;
  }
  for (const power of SIX) {
    const regiments = arm(game).filter((r) => r.owner === power).length;
    // Продавцу шерсти ткать нельзя, после долгих строек (Г13) чугуна на полки ему почти не остаётся.
    assert.ok(regiments >= (power === WOOL_SELLER ? 2 : 5), `${power}: полков ${regiments}`);
    assert.ok(workersOf(game, power) + regiments + shipsOf(game, power) <= foodIncome(game, power), power);
  }
});
