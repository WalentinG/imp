// Лист «Бои»: свои бои первыми, полки одного вида с одной судьбой — вместе, морской бой — рядом с сухопутными.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { seenOf } from '../src/draft.ts';
import { fightsOf, scoreOf } from '../src/fights.ts';
import { begin, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const p = begin(findWorld(1), 'spain');
const { regiments } = seenOf(p).state.modules[ARMY] as ArmyState;
const theirs = regiments.find((r) => r.owner === 'alba')!;
const fight = (data: object): GameEvent => ({ type: 'army/battle', data: { province: theirs.province, from: [], attacker: 'spain', defender: 'alba', won: true, rounds: 2, losses: [], fort: { from: 0, to: 0 }, ...data } });
const at = (...events: GameEvent[]): Party => ({ ...p, events });

test('Бои: чужой захват открывает лист и без своих боёв, с полками и мечами; отбитое чужое нападение одно — нет', () => {
  const far = fight({ attacker: 'england', defender: 'alba', losses: [{ regiment: 'england-knights-8', from: 0, to: 10 }, { regiment: 'alba-bowmen-7', from: 0, to: 40 }] });
  const held = fight({ attacker: 'france', defender: 'alba', won: false });
  assert.deepEqual(fightsOf(at(held)), []);
  const all = fightsOf(at(held, far));
  assert.deepEqual(all.map((f) => [f.tone, f.verdict]), [['far', 'Область взята'], ['far', 'Нападение отбито']]);
  assert.deepEqual(all[0]!.camps.map((c) => c.crews.map((x) => x.kind)), [['knights'], ['bowmen']]);
  assert.ok(all[0]!.cell, 'мечи стоят у города');
});

test('Бои: свои — первыми, где напали на игрока — раньше всех', () => {
  const far = fight({ attacker: 'england', defender: 'alba' });
  const home = regiments.find((r) => r.owner === 'spain')!.province;
  const all = fightsOf(at(far, fight({}), fight({ province: home, attacker: 'france', defender: 'spain', won: false })));
  assert.deepEqual(all.map((f) => [f.tone, f.verdict]), [['good', 'Нападение отбито'], ['good', 'Область взята'], ['far', 'Область взята']]);
  assert.equal(all[0]!.id, String(home));
  assert.ok(all[0]!.cell, 'мечи стоят у города');
});

test('Бои: одинаковые полки с одной судьбой — одной картинкой, погибшие — отдельно; счёт потерь по сторонам', () => {
  const died = (id: string): GameEvent => ({ type: 'army/died', data: { power: 'alba', regiment: id, reason: 'бой' } });
  const [f] = fightsOf(at(fight({ losses: [
    { regiment: 'spain-knights-8', from: 0, to: 10 }, { regiment: 'spain-knights-9', from: 0, to: 30 },
    { regiment: 'alba-bowmen-7', from: 0, to: 100 }, { regiment: 'alba-bowmen-8', from: 0, to: 100 },
  ] }), died('alba-bowmen-7'), died('alba-bowmen-8')));
  assert.deepEqual(f!.camps.map((c) => c.crews.map((x) => [x.kind, x.n, x.fate])), [[['knights', 2, 'entered']], [['bowmen', 2, 'dead']]]);
  assert.deepEqual(f!.camps.map((c) => c.toll), ['без потерь', 'погибло 2 из 2']);
  assert.deepEqual(scoreOf([f!]), { taken: 1, gone: 0, mine: 0, theirs: 2 });
});

test('Ч17: кому заметно повезло с ударами, про того и сказано', () => {
  const tolls = (attacker: object, defender: object): string[] => fightsOf(at(fight({ luck: { attacker, defender } })))[0]!.camps.map((c) => c.toll);
  assert.deepEqual(tolls({ strong: 3, weak: 0 }, { strong: 0, weak: 2 }), ['никого не было · повезло', 'никого не было · не повезло']);
  assert.deepEqual(tolls({ strong: 2, weak: 1 }, { strong: 0, weak: 0 }), ['никого не было', 'никого не было']);
});

test('Бои: морской бой — корабли сторон с силой по урону, потопленный — погиб', () => {
  const [f] = fightsOf(at({ type: 'navy/battle', data: { zone: 1, seeker: 'england', found: 'spain', winner: 'spain', rounds: 1, ships: [{ id: 'england-carrack-1', owner: 'england', before: 0, after: 100 }, { id: 'spain-carrack-1', owner: 'spain', before: 10, after: 40 }] } }));
  assert.deepEqual([f!.place, f!.verdict, f!.tone, f!.lost], ['Морской бой', 'Победа', 'good', { mine: 0, theirs: 1 }]);
  assert.deepEqual(f!.camps[1].crews.map((c) => [c.group, c.before, c.after, c.fate]), [['ships', 90, 60, 'held']]);
});

test('Ч22: кто отошёл без боя, про того так и сказано', () => {
  const [ours] = fightsOf(at(fight({ won: false, rounds: 0, withdrew: 'attacker', losses: [{ regiment: 'spain-knights-8', from: 0, to: 0 }] })));
  assert.deepEqual([ours!.verdict, ours!.camps[0].toll, ours!.lost.mine], ['Мы отошли без боя', 'отошли без боя', 0]);
  const [theirs] = fightsOf(at(fight({ withdrew: 'defender', losses: [{ regiment: 'spain-knights-8', from: 0, to: 0 }, { regiment: 'alba-bowmen-7', from: 0, to: 0 }] })));
  assert.deepEqual([theirs!.verdict, theirs!.camps[1].toll], ['Область взята', 'отошли без боя']);
});

test('Щ38, Щ40: перехват — свой лист: чей груз, что взяли и что утонуло, как досталось судам; чужой перехват игроку не виден', () => {
  const capital = seenOf(p).board.towns.find((t) => t.name === 'London')!.cell;
  const caught = (hunter: string, power: string): GameEvent => ({ type: 'navy/caught', data: { hunter, power, port: capital, kind: 'trade', goods: { grain: 4, cloth: 1 }, prize: { grain: 3 } } });
  const raided: GameEvent = { type: 'navy/raided', data: { hunter: 'spain', power: 'england', port: capital, ships: [{ id: 'spain-sloop-1', owner: 'spain', before: 0, after: 8 }, { id: 'england-carrack-1', owner: 'england', before: 0, after: 100 }] } };
  const [f, ...more] = fightsOf(at(caught('spain', 'england'), raided));
  assert.deepEqual([more.length, f!.verdict, f!.tone, f!.goods, f!.note, f!.lost], [0, 'Мы перехватили груз', 'good', { grain: 4, cloth: 1 }, 'нам — 3, утонуло — 2', { mine: 0, theirs: 1 }]);
  assert.deepEqual(f!.camps.map((c) => c.toll), ['без потерь', 'потоплено 1 из 1']);
  assert.deepEqual([fightsOf(at(caught('england', 'spain')))[0]!.verdict, fightsOf(at(caught('england', 'france')))], ['Наш груз перехвачен', []]);
});

test('Щ25: погоня — кто ушёл и с каким уроном', () => {
  const [f] = fightsOf(at({ type: 'navy/evaded', data: { zone: 1, seeker: 'spain', evader: 'england', ships: ['england-carrack-1'], hits: [{ id: 'england-carrack-1', owner: 'england', before: 0, after: 26 }] } }));
  assert.deepEqual([f!.verdict, f!.camps[1].crews.map((c) => c.after)], ['Враг ушёл', [74]]);
});
