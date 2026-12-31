// Чужой гарнизон под касанием: состав виден у открытого города, закрытый молчит.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { seenOf } from '../src/draft.ts';
import { foreignGuard } from '../src/foreignGuard.ts';
import type { Party } from '../src/party.ts';
import { CAPITAL, ME, TRIBE, cell, landfall, start } from './newWorld.ts';

const look = (party: Party) => foreignGuard(seenOf(party), ME, CAPITAL.x, CAPITAL.y);

test('Просьба автора: гарнизон чужого города — виды, счёт и сила; закрытый город и клетка рядом молчат', () => {
  const troops = (party: Party): Party => {
    const province = cell(party, CAPITAL).province;
    const one = (id: string, kind: Regiment['kind'], losses = 0): Regiment => ({ id, owner: TRIBE, kind, province, losses, points: 0 }) as Regiment;
    const { modules } = party.game.state;
    const regiments = [...(modules[ARMY] as ArmyState).regiments.filter((r) => r.province !== province), one('a', 'pikemen'), one('b', 'pikemen'), one('c', 'archers')];
    return { ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...modules, [ARMY]: { ...(modules[ARMY] as ArmyState), regiments } } } } };
  };
  assert.deepEqual(look(troops(start())), []);
  const open = troops(landfall(start()));
  assert.deepEqual(look(open).map((g) => [g.kind, g.count, g.strength]).sort(), [['archers', 1, 100], ['pikemen', 2, 100]]);
  assert.deepEqual(foreignGuard(seenOf(open), ME, CAPITAL.x, CAPITAL.y + 1), []);
});
