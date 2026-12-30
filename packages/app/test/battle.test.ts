import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { ARMY, type ArmyState, type Battle } from '@imp/rules/modules/army';
import { battleView, readRegiment } from '../src/battleView.ts';
import { seenOf } from '../src/draft.ts';
import { begin, type Party } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { findWorld } from './world.ts';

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
    province: theirs.province, from: [], attacker: party.me, defender: 'alba', won: true, rounds: 3,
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
  const battle: Battle = { province: 1, from: [], attacker: party.me, defender: null, won: true, rounds: 0, losses: [], fort: { from: 0, to: 0 } };
  const view = battleView({ ...party, events: [{ type: 'army/battle', data: battle }] }, battle);
  assert.equal(view.defender.who, null);
  assert.equal(view.defender.name, 'ничья область');
  assert.equal(view.defender.troops.length, 0);
  // Э6: в ничьей области остался гарнизон павшей страны — сторона названа по нему.
  const held: Battle = { ...battle, losses: [{ regiment: 'alba-pikemen-9', from: 0, to: 50 }] };
  assert.match(battleView({ ...party, events: [{ type: 'army/battle', data: held }] }, held).defender.name, /^ничья область, гарнизон: Шотландия$/);
});

test('Отчёт о бое: сила до и после, судьба полков, мощь сторон и следствия', () => {
  const party = start();
  const mine = regiments(party).find((r) => r.owner === party.me)!;
  const theirs = regiments(party).find((r) => r.owner === 'alba')!;
  const battle: Battle = {
    province: mine.province, from: [], attacker: 'alba', defender: party.me, won: false, rounds: 2,
    losses: [{ regiment: theirs.id, from: 0, to: 40 }, { regiment: mine.id, from: 0, to: 20 }],
    fort: { from: 2, to: 1 },
  };
  const view = battleView({ ...party, events: [{ type: 'army/battle', data: battle }] }, battle);
  assert.equal(view.role, 'defended');
  assert.equal(view.bad, false);
  assert.match(view.verdict, /отбили/);
  const [attacking] = view.attacker.troops;
  assert.equal(attacking!.fate, 'fled');
  assert.equal(attacking!.before, 100);
  assert.equal(attacking!.after, 20); // Ш14: 100 − 40 × 8 / 4
  assert.equal(view.defender.troops[0]!.fate, 'held');
  assert.ok(view.attacker.might.before > view.attacker.might.after);
  assert.ok(view.after.some((l) => /Пушка форта сбита — в стене дыра/.test(l)));
  assert.ok(view.after.some((l) => /отступили лечиться/.test(l)));
});

test('Бои на карте: область, где напали на игрока, — первой и красной', async () => {
  const { battleSpots, drawBattles } = await import('../src/battleMarks.ts');
  const party = start();
  const mine = regiments(party).find((r) => r.owner === party.me)!;
  const theirs = regiments(party).find((r) => r.owner === 'alba')!;
  const attack: Battle = { province: theirs.province, from: [], attacker: party.me, defender: 'alba', won: true, rounds: 1, losses: [], fort: { from: 0, to: 0 } };
  const defence: Battle = { province: mine.province, from: [], attacker: 'alba', defender: party.me, won: true, rounds: 1, losses: [], fort: { from: 0, to: 0 } };
  const spots = battleSpots({ ...party, events: [{ type: 'army/battle', data: attack }, { type: 'army/battle', data: defence }] });
  assert.equal(spots.length, 2);
  assert.equal(spots[0]!.hit, true);
  assert.ok(spots[0]!.cells.length > 0);
});

test('Отчёт о бое: Ч19 — защитник взятой области отступил, а не погиб', () => {
  const party = start();
  const mine = regiments(party).find((r) => r.owner === party.me)!;
  const battle: Battle = { province: mine.province, from: [], attacker: 'france', defender: party.me, won: true, rounds: 3, losses: [{ regiment: 'france-pikemen-1', from: 0, to: 10 }, { regiment: mine.id, from: 0, to: 30 }], fort: { from: 0, to: 0 } };
  const events: GameEvent[] = [{ type: 'army/battle', data: battle }, { type: 'army/marched', data: { power: party.me, regiments: [mine.id], from: mine.province, to: 99 } }];
  const view = battleView({ ...party, events }, battle);
  assert.equal(view.defender.troops[0]!.fate, 'fled');
  assert.equal(view.bad, true);
  assert.ok(view.after.some((l) => /Защитники отступили: 1 полк/.test(l)));
  assert.ok(!view.after.some((l) => /Защитники погибли/.test(l)));
});

test('Бои: в отчёте — откуда пришёл враг, сушей или морем; на карте у прошлого боя стрелы нет; старая запись без `from` открывается', async () => {
  const { battleSpots, drawBattles } = await import('../src/battleMarks.ts');
  const { borders } = await import('@imp/rules/board');
  const party = start();
  const mine = regiments(party).find((r) => r.owner === party.me)!;
  const { board } = seenOf(party);
  const all = [...board.provinces.keys()].filter((id) => id !== mine.province);
  const near = all.find((id) => borders(board, id, mine.province))!;
  const far = all.find((id) => !borders(board, id, mine.province))!;
  const battle: Battle = { province: mine.province, from: [near, far], attacker: 'alba', defender: party.me, won: false, rounds: 1, losses: [], fort: { from: 0, to: 0 } };
  const at = (data: unknown) => drawBattles(battleSpots({ ...party, events: [{ type: 'army/battle', data }] }), 40, () => '', () => '', (x) => x * 40);
  assert.ok(at(battle).includes('app-battle') && !at(battle).includes('app-move'));
  assert.match(battleView({ ...party, events: [{ type: 'army/battle', data: battle }] }, battle).after[0]!, /^Нападавшие пришли: .+, .+ \(морем\)$/);
  const { from: _, ...old } = battle;
  assert.equal(at(old), at(battle));
});
