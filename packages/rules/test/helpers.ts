// Тестовые модули: проверяют механизм ядра, в игру не входят.
import { readFileSync } from 'node:fs';
import { no, OK } from '../src/core/index.ts';
import { defineModule } from '../src/engine/index.ts';
import { answer, resolveTurn, type Game, type Grid, type TurnResult } from '../src/index.ts';

export const loadExample = (name: string): Grid =>
  JSON.parse(readFileSync(new URL(`../../../docs/examples/${name}.json`, import.meta.url), 'utf8')) as Grid;

/** Копит броски своего потока в нескольких фазах; принимает приказ `ping`. */
export const dice = defineModule<{ rolls: number[]; pings: number }>({
  id: 'dice',
  init: ({ rng }) => ({ rolls: [rng.int(1000)], pings: 0 }),
  orders: {
    ping: (order) => (typeof order.n === 'number' ? OK : no('нужно число n')),
  },
  phases: {
    production: ({ self, rng, orders }) => ({
      state: { rolls: [...self.rolls, rng.int(1000)].slice(-20), pings: self.pings + orders.length },
      events: orders.map((o) => ({ type: 'dice/pinged', data: o.n })),
    }),
    research: ({ self, rng }) => ({ state: { ...self, rolls: [...self.rolls, rng.int(6)].slice(-20) } }),
  },
});

/** Раз в 10 ходов спрашивает державу в торговой фазе и запоминает ответ. */
export const market = defineModule<{ deals: string[]; noise: number }>({
  id: 'market',
  init: () => ({ deals: [], noise: 0 }),
  phases: {
    trade: ({ self, turn, rng, answers, settings }) => {
      const offer = rng.int(100);
      if (turn % 10 === 0 && !answers)
        return { questions: settings.powers.map((power) => ({ id: `${turn}:${power}`, power, module: 'market', kind: 'buy', data: offer })) };
      const taken = (answers ?? []).filter((a) => a.value === true).map((a) => `${turn}:${a.id}:${offer}`);
      return { state: { deals: [...self.deals, ...taken], noise: self.noise + offer } };
    },
  },
});

/** Отвечает «да» на всё — так играют боты и тесты. */
export function playTurn(game: Game, orders: Parameters<typeof resolveTurn>[1] = []): TurnResult {
  let result = resolveTurn(game, orders);
  while (result.status === 'awaiting') result = answer(result.game, result.questions.map((q) => ({ id: q.id, value: true })));
  return result;
}

export function play(game: Game, turns: number): Game {
  for (let i = 0; i < turns; i++) game = playTurn(game, [{ power: 'portugal', order: 'ping', n: i }]).game;
  return game;
}
