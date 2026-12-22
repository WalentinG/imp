import assert from 'node:assert/strict';
import { test } from 'node:test';
import { provincesToWin, type PoliticsState } from '@imp/rules/modules/politics';
import { begin, politics, type Party } from '../src/party.ts';
import { standing } from '../src/standing.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const withPolitics = (party: Party, change: Partial<PoliticsState>): Party => {
  const { game } = party;
  return { ...party, game: { ...game, state: { ...game.state, modules: { ...game.state.modules, politics: { ...politics(game), ...change } } } } };
};

test('Часть 10, итог хода: власть над Старым Светом — сколько нужно для победы и сколько у каждой державы', () => {
  const party = start();
  const { needed, powers } = standing(party);
  assert.equal(needed, provincesToWin(party.game.board, party.game.state.settings));
  assert.deepEqual(powers.map((p) => p.id), party.game.state.settings.powers);
  assert.ok(powers.every((p) => p.held > 0 && p.state !== 'fallen' && p.state !== 'won'));
  assert.ok(powers.filter((p) => p.state === 'first').length <= 1);
});

test('Часть 10, итог хода: победитель отмечен, «впереди» при нём нет', () => {
  const party = start();
  const winner = party.game.state.settings.powers[1]!;
  const { powers } = standing(withPolitics(party, { winner }));
  assert.equal(powers.find((p) => p.id === winner)!.state, 'won');
  assert.ok(!powers.some((p) => p.state === 'first'));
});
