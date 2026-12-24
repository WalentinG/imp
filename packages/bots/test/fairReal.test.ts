// Выборка `real` турнира «Честной карты»: партия, какую получит игрок.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PowerId } from '@imp/rules';
import type { ArmyState } from '@imp/rules/modules/army';
import type { PoliticsState } from '@imp/rules/modules/politics';
import { KITS } from '@imp/worlds';
import { CHARACTERS, type Bot } from '../src/index.ts';
import { fair, realGame, worldOf, type FairWorld } from '../tournament/fair/game.ts';
import { median, realReport } from '../tournament/fair/real.ts';
import { SIX } from '../tournament/maps.ts';

type Goods = Readonly<Record<string, number>>;
const world = worldOf('real', 1)!;

test('real: каждая держава на своей земле, с набором Ь38 и доплатой Ь26', () => {
  const { politics, stock, army } = realGame(world).state.modules as unknown as { politics: PoliticsState; stock: Record<PowerId, Goods>; army: ArmyState };
  const options = world.options.modules as { politics: { powers: Record<PowerId, { provinces: readonly number[] }> }; stock: { start: Goods; extra: Record<PowerId, Goods> } };
  let paid = 0;
  for (const power of SIX) {
    const own = Object.entries(politics.owners).filter(([, owner]) => owner === power).map(([p]) => Number(p));
    assert.deepEqual(own, [...options.politics.powers[power]!.provinces].sort((a, b) => a - b), power);
    const kit = KITS[power]!;
    assert.equal(army.regiments.filter((r) => r.owner === power).length, 2 + (kit.regiments?.length ?? 0), power);
    for (const [good, n] of Object.entries(options.stock.extra[power]!)) {
      assert.equal(stock[power]![good], (options.stock.start[good] ?? 0) + n, `${power}: ${good}`);
      const over = n - ((kit.goods as Goods)[good] ?? 0);
      assert.ok(over >= 0, `${power}: ${good}`);
      paid += over;
    }
  }
  assert.ok(paid > 0, 'доплата Ь26 дошла до склада');
});

test('real: на мир одна партия, у каждой державы характер её страны', () => {
  const asked: [PowerId, unknown][] = [];
  const spy: Bot = (_, power, character) => (asked.push([power, character]), []);
  const { games } = fair('real', world, spy, 1);
  assert.deepEqual(games.map((g) => g.seats), [SIX]);
  assert.deepEqual(Object.fromEntries(asked), CHARACTERS);
  assert.equal(asked.length, 6);
});

test('real: итог — победы по имени, медиана хода победы, области и павшие', () => {
  const game = (n: number, place: number | null, turns: number, held: number[]): FairWorld => ({ sample: 'real', world: n, spread: 0, prices: [], games: [{ place, seats: SIX, turns, held, characters: null }] });
  const text = realReport([game(1, 5, 100, [0, 4, 4, 4, 4, 20]), game(2, 5, 120, [3, 0, 4, 4, 4, 21]), game(3, null, 250, [0, 5, 5, 5, 5, 5])]);
  assert.match(text, /партий 3, с победой 2 — 66,7%.*медиана 110/);
  assert.match(text, /\| Побед \| 0 \| 0 \| 0 \| 0 \| 0 \| 2 \|/);
  assert.match(text, /к концу, среднее \| 1,0 \| 3,0 \|/);
  assert.match(text, /Пала или присоединена, партий \| 2 \| 1 \| 0 \|/);
  assert.deepEqual([median([]), median([3, 1, 2]), median([4, 1])], [null, 2, 2.5]);
});
