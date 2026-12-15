// Приёмка этапа 5а: шесть держав, 60 ходов науки. Журнал текстом — npm run journal:science
// («Свод правил — наука», раздел 11, часть 5а).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TechId } from '../src/content/index.ts';
import { loadGame, saveGame, type GameEvent } from '../src/index.ts';
import type { Advanced, Learned } from '../src/modules/technology/api.ts';
import { sci, shelf } from './helpers.ts';
import { POOR, TURNS, playScience, scienceGame } from './journal5.ts';
import { SIX } from './six.ts';

const of = (events: readonly GameEvent[], type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);

test('приёмка этапа 5а: пять держав открывают науки, шестая — позже и бесплатно; каждый доллар списан складом', () => {
  /** Наука → на каком ходу её открыла первая из пяти. */
  const firstTurn = new Map<TechId, number>();
  const late: number[] = [];
  const { game, events } = playScience(scienceGame(), TURNS, (before, after, happened) => {
    const { turn } = before.state;
    const learned = of(happened, 'technology/learned') as Learned[];
    for (const { tech } of learned.filter((d) => d.power === POOR)) {
      assert.ok(firstTurn.get(tech)! < turn, `${tech}, ход ${turn}`);
      late.push(turn);
    }
    for (const { power, tech } of learned) if (power !== POOR && !firstTurn.has(tech)) firstTurn.set(tech, turn);

    // Казну двигает только наука: план с деньгами → списание склада → казна, до доллара.
    const spent = of(happened, 'stock/spent').filter((c) => c.cost.money);
    for (const power of SIX) {
      const paid = spent.filter((c) => c.power === power).reduce((sum, c) => sum + c.cost.money, 0);
      assert.equal(shelf(after, power).money, shelf(before, power).money - paid, `${power}, ход ${turn}`);
      for (const { tech, paid: told } of (of(happened, 'technology/advanced') as Advanced[]).filter((d) => d.power === power))
        assert.equal(told, spent.find((c) => c.id === `technology:${power}:${tech}`)?.cost.money ?? 0);
    }
  });
  assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  for (const power of SIX.filter((p) => p !== POOR)) assert.ok(sci(game, power).known.length >= 10, power);
  assert.ok(late.length >= 3);
  assert.equal(shelf(game, POOR).money, shelf(scienceGame(), POOR).money);
});

test('приёмка этапа 5а: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const straight = playScience(scienceGame());
  let game = scienceGame();
  const events: GameEvent[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playScience(loadGame(saveGame(game)), 1);
    game = step.game;
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.deepEqual(events, straight.events);
});
