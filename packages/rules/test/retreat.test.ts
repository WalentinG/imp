// Отход: правила Ч22–Ч24 свода «Армия и бой», по одному тесту на правило. Карты — front.ts и sea.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, GameEvent } from '../src/index.ts';
import { front, hit, post } from './front.ts';
import { squads } from './fleets.ts';
import { arm, civ, patch, pol, stocked } from './helpers.ts';
import { said, step, warring } from './lands.ts';
import { sea } from './sea.ts';

type Posts = Parameters<typeof front>[0];
const many = (n: number, [owner, kind, province]: Posts[number]): Posts => Array.from({ length: n }, () => [owner, kind, province]);
const names = (n: number, name: string): string[] => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`);
const owning = (game: Game, owners: Record<number, string>): Game => patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, ...owners } });
/** Где полки державы и какие у них потери. */
const stand = (game: Game, owner: string): [number, number][] => arm(game).filter((r) => r.owner === owner).map((r) => [r.province, r.losses]);
const fight = (events: readonly GameEvent[]) => said(events, 'army/battle')[0];

test('Ч22: атакующий, которому не победить и при удаче, уходит домой без боя и без потерь', () => {
  const { game, events } = step(front([['portugal', 'knights', 2], ...many(4, ['spain', 'knights', 3])]), [hit(3, 'portugal-knights-1')]);
  assert.deepEqual([fight(events).withdrew, fight(events).won, fight(events).rounds], ['attacker', false, 0]);
  assert.deepEqual([stand(game, 'portugal'), stand(game, 'spain')], [[[2, 0]], Array(4).fill([3, 0])]);
  assert.deepEqual([said(events, 'army/died'), said(events, 'army/medal'), arm(game)[0]!.points], [[], [], 0]);
  // Шанс есть — бьётся.
  assert.equal(fight(step(front([['portugal', 'knights', 2], ['spain', 'pikemen', 3]]), [hit(3, 'portugal-knights-1')]).events).withdrew, undefined);
  // Область не взять, но пушку форта в среднем бою собьёт (Ч21) — бьётся.
  const siege = step(front([...many(7, ['portugal', 'bowmen', 2]), ['portugal', 'culverin', 2], ...many(9, ['spain', 'pikemen', 3])], { fort: 1 }), [hit(3, ...names(7, 'portugal-bowmen'), 'portugal-culverin-1')]);
  assert.deepEqual([fight(siege.events).withdrew, fight(siege.events).fort], [undefined, { from: 1, to: 0 }]);
});

test('Ч22: защитник, которому не удержаться и при удаче, отходит без потерь; пушки форта бьются одни', () => {
  const attack = hit(3, ...names(4, 'portugal-knights'));
  const { game, events } = step(front([...many(4, ['portugal', 'knights', 2]), ['spain', 'pikemen', 3]]), [attack]);
  assert.deepEqual([fight(events).withdrew, fight(events).won, stand(game, 'spain'), pol(game).owners[3]], ['defender', true, [[4, 0]], 'portugal']);
  assert.deepEqual(stand(game, 'portugal'), Array(4).fill([3, 0]));
  const guns = step(front([...many(6, ['portugal', 'pikemen', 2]), ...many(3, ['portugal', 'culverin', 2]), ['spain', 'pikemen', 3]], { fort: 1 }), [hit(3, ...names(6, 'portugal-pikemen'), ...names(3, 'portugal-culverin'))]);
  assert.deepEqual([fight(guns.events).withdrew, fight(guns.events).won, stand(guns.game, 'spain')], ['defender', true, [[4, 0]]]);
  assert.ok(stand(guns.game, 'portugal').some(([, losses]) => losses > 0)); // от пушки
  // Столицу не бросают, и некуда уйти — бьются.
  const seat = step(front([...many(6, ['portugal', 'pikemen', 3]), ...many(3, ['portugal', 'culverin', 3]), ['spain', 'pikemen', 4]]), [hit(4, ...names(6, 'portugal-pikemen'), ...names(3, 'portugal-culverin'))]);
  const cornered = step(owning(front([...many(4, ['portugal', 'knights', 2]), ['spain', 'pikemen', 3]]), { 4: 'france' }), [attack]);
  assert.deepEqual([fight(seat.events).withdrew, fight(cornered.events).withdrew], [undefined, undefined]);
});

test('Ч23: разбитый насмерть полк спасается с 90 потерями, если ему есть куда уйти', () => {
  // Четыре медали: сила держится до 100 потерь (Ш14).
  const { game, events } = step(front([['portugal', 'knights', 2, 99, 60], ...many(3, ['portugal', 'knights', 2]), ...many(4, ['spain', 'levies', 3])]), [hit(3, 'portugal-knights-1', 'portugal-knights-2', 'portugal-knights-3')]);
  assert.equal(fight(events).losses[0].to, 100);
  assert.deepEqual([said(events, 'army/died'), arm(game)[0]!.losses], [[], 90]);
});

test('Ч24: по суше уйти некуда — на корабли, в столицу: сколько полков, столько трюмов; без кораблей гибнут', () => {
  // Область 3 отдана Англии, её столица — за морем; Франция держит там высадку.
  const start = (fleet: number, guards: number): Game => {
    const rich = stocked(sea(), { england: { grain: 500 }, france: { grain: 500 } });
    const game = squads(warring(rich, ['england', 'france']), { owner: 'france', kind: 'carrack', n: 4, at: 3, mission: { kind: 'landing', to: 3 } }, ...(fleet ? [{ owner: 'england', kind: 'carrack', n: fleet } as const] : []));
    return owning(post(patch(game, 'civilians', { ...civ(game), forts: {} }), [...many(6, ['france', 'knights', 2]), ...many(guards, ['england', 'pikemen', 3])]), { 3: 'england' });
  };
  const run = (fleet: number, guards: number) => step(start(fleet, guards), [hit(3, ...names(6, 'france-knights'))]);
  const saved = run(1, 1);
  assert.deepEqual([fight(saved.events).withdrew, stand(saved.game, 'england')], ['defender', [[1, 0]]]);
  assert.deepEqual(said(saved.events, 'army/marched'), [{ power: 'england', regiments: ['england-pikemen-1'], from: 3, to: 1 }]);
  const lost = run(0, 1);
  assert.deepEqual([fight(lost.events).withdrew, stand(lost.game, 'england'), said(lost.events, 'army/died').length], [undefined, [], 1]);
  // Трюмов меньше, чем полков: бьются все, спасаются первые по списку.
  const crowd = run(1, 4);
  const holds = stand(crowd.game, 'england').length;
  assert.ok(fight(crowd.events).won && holds > 0 && holds < 4, String(holds));
  assert.equal(said(crowd.events, 'army/died').length, 4 - holds);
});
