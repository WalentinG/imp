// Захват областей: правила Э1–Э3 и Э9–Э11 свода «Армия и бой», по одному тесту на правило. Карта — front.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, validate, viewFor, type GameEvent } from '../src/index.ts';
import { at, arm, built, civ, patch, pol } from './helpers.ts';
import { dip, lands, said, step, ties, warring } from './lands.ts';
import { front, hit, post } from './front.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const ARMY: Parameters<typeof front>[0] = [['portugal', 'knights', 2]];
const P = 'portugal-knights-1';

test('Э1: область переходит победителю сразу, со всем, что на ней', () => {
  // В области 3: уровень, дорога с рельсами, порт, улучшенный город; форт уровня 2 теряет один.
  const bare = front(Array.from({ length: 10 }, (): ['portugal', 'culverin', number] => ['portugal', 'culverin', 2]), { fort: 2 });
  const land = built(bare, { levels: [[5, 0, 2]], roads: [[4, 0, 5, 0]], rails: [[4, 0, 5, 0]], ports: [[4, 0]] });
  const start = patch(land, 'civilians', { ...civ(land), towns: [at(land, 4, 0)] });
  const { game, events } = step(start, [hit(3, ...arm(start).map((r) => r.id))]);
  assert.deepEqual(said(events, 'politics/captured'), [{ power: 'portugal', from: 'spain', province: 3 }]);
  assert.deepEqual(pol(game), { ...pol(start), owners: { ...pol(start).owners, 3: 'portugal' } });
  for (const part of ['levels', 'roads', 'rails', 'ports', 'towns'] as const) assert.deepEqual(civ(game)[part], civ(start)[part], part);
  assert.equal(civ(game).forts[at(game, 4, 0)], 1);
  assert.ok(arm(game).every((r) => pol(game).owners[r.province] === r.owner));
  // Мир получает то же разницей снимков.
  const [before, after] = [viewFor(start, 'spain'), viewFor(game, 'spain')];
  assert.deepEqual([before.owners[3], after.owners[3]], ['spain', 'portugal']);
  assert.deepEqual(applyChanges(before, boardChanges(before, after)), after);
});

test('Э2: гражданские отряды на захваченной земле погибают вместе со стройками', () => {
  const start = built(front(ARMY), { roads: [[5, 0, 6, 0]] });
  const land = civ(start);
  const stand = (id: string, x: number, y: number) => ({ ...land.units.find((u) => u.id === id)!, cell: at(start, x, y) });
  const [builder, engineer] = [stand('spain-builder-1', 5, 0), stand('spain-engineer-1', 6, 0)];
  // Путеец кладёт рельсы из своей области 4 в захваченную: сам цел, но на чужую клетку не идёт.
  const railman = { ...engineer, id: 'spain-railBuilder-1', kind: 'railBuilder' as const, cell: at(start, 6, 0) };
  const works = [
    { unit: builder.id, power: 'spain', kind: 'level', cell: builder.cell, to: null, turnsLeft: 1 },
    { unit: railman.id, power: 'spain', kind: 'rail', cell: railman.cell, to: at(start, 5, 0), turnsLeft: 1 },
  ];
  const { game, events } = step(patch(start, 'civilians', { ...land, units: [builder, railman], works }), [hit(3, P)]);
  assert.deepEqual(civ(game).units, [railman]);
  assert.deepEqual([civ(game).works, civ(game).levels[builder.cell]], [[], land.levels[builder.cell]]);
  assert.deepEqual(said(events, 'civilians/died'), [{ unit: builder.id, power: 'spain', cell: builder.cell }]);
});

test('Э3: груз начала хода доходит прежнему владельцу, новому земля возит со следующего', () => {
  // Поле (5,1) в области 3 возит зерно по дороге в столицу Испании.
  const start = built(front(ARMY), { levels: [[5, 1, 1]], roads: [[7, 0, 6, 0], [6, 0, 5, 0]] });
  const grain = (events: readonly GameEvent[], power: string): number => said(events, 'transport/shipped').find((s) => s.power === power).byLand.grain;
  const raid = step(start, [hit(3, P)]);
  assert.deepEqual([grain(raid.events, 'spain'), grain(raid.events, 'portugal')], [4, 2]);
  // Следующий ход: у Испании связь порвана, у Португалии дорога до поля своя — 1, 2, 3.
  const road = built(raid.game, { roads: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [4, 0, 5, 0]] });
  const next = step(road);
  assert.deepEqual([grain(next.events, 'spain'), grain(next.events, 'portugal')], [3, 3]);
});

test('Э9: ничью область атакуют без войны; защищаются форт и гарнизон, если он есть', () => {
  const squad = (['pikemen', 'pikemen', 'pikemen', 'pikemen', 'culverin', 'culverin'] as const).map((kind): ['france', typeof kind, number] => ['france', kind, 7]);
  const start = front(squad, { wars: [] });
  const weak = step(start, [hit(8, 'france-pikemen-1')]);
  assert.deepEqual(said(weak.events, 'army/battle').map((b) => [b.defender, b.won, b.fort.from]), [[null, false, 1]]);
  const { game, events } = step(start, [hit(8, ...arm(start).map((r) => r.id))]);
  assert.deepEqual(said(events, 'politics/captured'), [{ power: 'france', from: null, province: 8 }]);
  assert.equal(pol(game).owners[8], 'france');
  // Гарнизон павшей страны бьётся вместе с фортом, а разбитый гибнет: бежать ему некуда.
  const held = patch(start, 'army', { regiments: [...arm(start), { ...arm(start)[0]!, id: 'bern-pikemen-1', owner: 'bern', kind: 'pikemen', province: 8 }] });
  const siege = step(held, [hit(8, ...arm(start).map((r) => r.id))]);
  const [fight] = said(siege.events, 'army/battle');
  assert.deepEqual([fight.defender, fight.won, fight.losses.some((l: { regiment: string }) => l.regiment === 'bern-pikemen-1')], [null, true, true]);
  assert.deepEqual(said(siege.events, 'army/died').map((d) => [d.power, d.regiment]), [['bern', 'bern-pikemen-1']]);
});

test('Э10: за каждую захваченную область отношения со всеми малыми странами падают на 5', () => {
  // Португалия из Лиссабона берёт пятую область Берна, столица которого в четвёртой.
  const start = ties(warring(post(lands(), [['portugal', 'knights', 1]]), ['portugal', 'bern']), { relations: { portugal: { alba: 20, bern: 0 }, spain: { alba: 30, bern: 9 } } });
  const { game, events } = step(start, [hit(5, P)]);
  assert.equal(said(events, 'politics/captured').length, 1);
  assert.deepEqual(dip(game).relations, { portugal: { alba: 15, bern: 0 }, spain: { alba: 30, bern: 9 } });
  assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 20, to: 15 }]);
  // Столицу Берна можно; без войны нельзя ничего.
  assert.deepEqual(validate(warring(start), hit(5, P)), refuse('войны с bern нет'));
  assert.equal(validate(game, hit(4, P)).ok, true);
});

test('Э11: победа проверяется раньше боёв: завоёванное большинство объявляют на следующий ход', () => {
  // Нужно пять областей из восьми; у Португалии четыре, пятую берёт боем.
  const start = front(ARMY);
  const four = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 6: 'portugal', 7: 'portugal' } });
  const { game, events } = step(four, [hit(3, P)]);
  assert.deepEqual([said(events, 'politics/won'), pol(game).winner], [[], null]);
  const next = step(game);
  assert.deepEqual(said(next.events, 'politics/won'), [{ power: 'portugal', provinces: 5, needed: 5 }]);
});
