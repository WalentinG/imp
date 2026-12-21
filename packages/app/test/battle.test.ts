import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { ARMY, type ArmyState, type Battle } from '@imp/rules/modules/army';
import { battleView, readRegiment } from '../src/battleView.ts';
import { seenOf } from '../src/draft.ts';
import { begin, findWorld, type Party } from '../src/party.ts';
import { report } from '../src/turnReport.ts';

/** За Испанию: у неё полки с начала партии. */
const start = (): Party => begin(findWorld(1), 'spain');
const regiments = (party: Party) => (seenOf(party).state.modules[ARMY] as ArmyState).regiments;

test('Отчёт о бое: имя полка — хозяин при найме и вид', () => {
  assert.deepEqual(readRegiment('portugal-pikemen-1'), { owner: 'portugal', kind: 'pikemen' });
  assert.deepEqual(readRegiment('spain-horseArtillery-12'), { owner: 'spain', kind: 'horseArtillery' });
});

test('Отчёт о бое: строка боя в итоге несёт бой, лист делит полки на стороны', () => {
  const party = start();
  const mine = regiments(party).find((r) => r.owner === party.me)!;
  const theirs = regiments(party).find((r) => r.owner === 'alba')!;
  const battle: Battle = {
    province: theirs.province, attacker: party.me, defender: 'alba', won: true, rounds: 3,
    losses: [
      { regiment: mine.id, from: 10, to: 30 },
      { regiment: theirs.id, from: 0, to: 40 },
      { regiment: 'alba-bowmen-7', from: 0, to: 50 },
      { regiment: 'alba-horseArtillery-5', from: 0, to: 20 },
    ],
    fort: { from: 1, to: 0 },
  };
  const events: GameEvent[] = [{ type: 'army/battle', data: battle }, { type: 'army/died', data: { power: 'alba', regiment: 'alba-bowmen-7', reason: 'бой' } }];
  const withBattle = { ...party, events };
  const line = report(withBattle).lines.find((l) => l.battle);
  assert.equal(line?.battle, battle);

  const view = battleView(withBattle, battle);
  assert.equal(view.rounds, 3);
  assert.deepEqual(view.fort, { from: 1, to: 0 });
  assert.equal(view.attacker.name, 'Испания');
  assert.ok(view.attacker.won && !view.defender.won);
  assert.deepEqual(view.attacker.troops.map((t) => [t.kind, t.from, t.to, t.lost]), [[mine.kind, 10, 30, false]]);
  assert.deepEqual(view.defender.troops.map((t) => [t.kind, t.to, t.lost]), [[theirs.kind, 40, false], ['bowmen', 100, true], ['horseArtillery', 20, false]]);
});

test('Отчёт о бое: у ничьей области защитника нет', () => {
  const party = start();
  const battle: Battle = { province: 1, attacker: party.me, defender: null, won: true, rounds: 0, losses: [], fort: { from: 0, to: 0 } };
  const view = battleView({ ...party, events: [{ type: 'army/battle', data: battle }] }, battle);
  assert.equal(view.defender.who, null);
  assert.equal(view.defender.name, 'ничья область');
  assert.equal(view.defender.troops.length, 0);
});
