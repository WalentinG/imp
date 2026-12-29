// Новый Свет: неоткрытого экран не выдаёт — ни картой, ни выбором цели, ни итогом хода.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor, type GameEvent, type Grid } from '@imp/rules';
import { seenOf } from '../src/draft.ts';
import { draftMarks } from '../src/draftMarks.ts';
import { attackReach, landingReach, mission, sailReach, whole } from '../src/forceOrders.ts';
import { maskGrid } from '../src/landMask.ts';
import { mapData } from '../src/mapData.ts';
import type { Party } from '../src/party.ts';
import { realmsOf } from '../src/tribes.ts';
import { provinceCell, provinceName } from '../src/places.ts';
import { report } from '../src/turnReport.ts';
import { canAim } from '../src/unknown.ts';
import type { Regiment } from '@imp/rules/modules/army';
import { CAPITAL, ME, cell, isHidden, landfall, ships, start, turn } from './newWorld.ts';

const found = landfall(start());

/** Всё, что экран отдаёт карте; `grid` — сетка партии или подменённая. */
const drawn = (party: Party, grid: Grid = party.game.grid): string => JSON.stringify(mapData({ ...party.game, grid }, ME));

test('Новый Свет: рисунок карты не зависит от того, что лежит на закрытых клетках', () => {
  for (const party of [start(), found]) {
    const { grid } = party.game;
    const closed = new Set(viewFor(party.game, ME).hidden);
    assert.ok(closed.size > 0);
    const other = (rows: readonly string[], sign: (x: number, y: number) => string): string[] => rows.map((row, y) => [...row].map((c, x) => (closed.has(`${x},${y}`) ? sign(x, y) : c)).join(''));
    const changed = { ...grid, cells: other(grid.cells, (x, y) => '~.M'[(x + y) % 3]!), provinces: other(grid.provinces!, (x) => '0pq'[x % 3]!) };
    assert.equal(drawn(party, changed), drawn(party));
  }
  // Реки и квадраты областей обрываются на закрытом.
  const tiny = { version: 1, layout: 'staggered', w: 3, h: 1, seed: 1, cells: ['...'], rivers: [[[0, 0], [1, 0], [2, 0]]], riverSquares: [[[0, 0], [1, 0], [4, 0], [5, 0]]], provinceSquares: ['11223344', '11223344'] } as unknown as Grid;
  const { cells, rivers, riverSquares, provinceSquares } = maskGrid(tiny, ['2,0']);
  assert.deepEqual([cells, rivers, riverSquares], [['..~'], [[[0, 0], [1, 0]]], [[[0, 0], [1, 0]]]]);
  assert.deepEqual(provinceSquares, ['11200344', '11200344'], 'клетка x чётного ряда — квадраты 2x − 1 и 2x');
});

test('Й12: селения племён рисует их народ; о закрытых областях карта этого не знает', () => {
  const tribes = (party: Party): object => (mapData(party.game, ME).grid as unknown as { art: { tribes: object } }).art.tribes;
  assert.deepEqual(tribes(start()), {});
  assert.deepEqual([...new Set(Object.values(tribes(found)))], ['inca']);
});

test('Й55: селение племени на карте — пока оно у племени; взяла держава — обычный город', () => {
  const taken = (party: Party): number[] => mapData(party.game, ME).board.towns.filter((t) => t.taken).map((t) => t.province);
  const { owners } = mapData(found.game, ME).board;
  const inca = Object.keys(owners).map(Number).filter((p) => owners[p] === 'inca');
  assert.ok(inca.length > 0 && taken(found).length > 0 && !taken(found).some((p) => inca.includes(p)));
  const state = structuredClone(found.game.state) as typeof found.game.state & { modules: { politics: { owners: Record<number, string> } } };
  state.modules.politics.owners[inca[0]!] = ME;
  assert.ok(taken({ ...found, game: { ...found.game, state } }).includes(inca[0]!));
});

test('Новый Свет: имена на карте русские, неизвестных племён на ней нет', () => {
  const names = (party: Party): string => mapData(party.game, ME).board.towns.map((t) => t.name).join('\n');
  const [before, after] = [names(start()), names(found)];
  assert.doesNotMatch(before, /Инки|Ацтеки/i);
  assert.match(after, /Инки/);
  assert.doesNotMatch(after, /Ацтеки|portugal|england|inca|aztec/i);
});

test('Новый Свет: цели приказов — только открытые клетки, а в закрытое плывут лишь на подсвеченную', () => {
  const regiments = [{ id: `${ME}-knights-1`, owner: ME, kind: 'knights', province: 4, losses: 0, points: 0 }] as Regiment[];
  const seen = seenOf(found);
  const landing = landingReach(seen, ME, ships(found));
  assert.ok(landing.open.length > 0, 'на племя высаживаются без войны');
  for (const at of [...landing.open, ...attackReach(seen, ME, regiments).open]) assert.equal(isHidden(found, cell(found, at)), false);

  const party = start();
  const { open } = sailReach(seenOf(party), ME, ships(party));
  const dark = open.filter((at) => isHidden(party, cell(party, at)));
  const { cells } = party.game.board;
  for (const at of dark) assert.ok(cell(party, at).neighbors.some((id) => !isHidden(party, cells[id]!)), 'подсвечен край закрытого');
  assert.equal(canAim(seenOf(party), ME, open, dark[0]!.x, dark[0]!.y), true);
  assert.equal(canAim(seenOf(party), ME, open, CAPITAL.x, CAPITAL.y), false);
  assert.equal(canAim(seenOf(party), ME, [], dark[0]!.x, dark[0]!.y), false);
  assert.equal(canAim(seenOf(party), ME, [], 0, 9), true, 'открытое море');
});

test('Новый Свет: подсветка целых областей и зон моря и отметки приказов не заходят на закрытое', () => {
  const party = start();
  const seen = seenOf(party);
  const { open } = sailReach(seen, ME, ships(party));
  const lit = whole(seen, ME, open);
  const dark = lit.filter((at) => isHidden(party, cell(party, at)));
  // Край темноты подсвечен целиком, а не одной клеткой; дальше края — ничего.
  assert.ok(dark.length > open.filter((at) => isHidden(party, cell(party, at))).length);
  for (const at of dark) assert.ok(cell(party, at).neighbors.some((id) => !isHidden(party, party.game.board.cells[id]!)));
  const coast = landingReach(seenOf(found), ME, ships(found)).open;
  for (const at of whole(seenOf(found), ME, coast)) assert.equal(isHidden(found, cell(found, at)), false);
  const edge = cell(found, CAPITAL).province + 1;
  const order = mission(ME, ships(found).map((s) => s.id), 'landing', edge);
  const marks = draftMarks(seenOf(found), ME, [order]);
  assert.equal(marks.length, 1);
  assert.equal(isHidden(found, cell(found, marks[0]!.to)), false);
  assert.equal(isHidden(found, cell(found, marks[0]!.goal!)), false);
});

test('Новый Свет: итог хода молчит о незнакомых землях и племенах', () => {
  const at = cell(found, CAPITAL);
  const others: GameEvent[] = [
    { type: 'civilians/discovered', data: { power: 'spain', cells: [at.id] } },
    { type: 'army/battle', data: { province: at.province, attacker: 'spain', defender: 'inca', won: true } },
    { type: 'politics/captured', data: { power: 'spain', from: 'inca', province: at.province } },
    { type: 'politics/fallen', data: { country: 'inca', power: 'spain', provinces: [] } },
    { type: 'politics/colonized', data: { power: 'spain', tribe: 'inca' } },
    { type: 'politics/freed', data: { tribe: 'inca' } },
  ];
  const deal: GameEvent = { type: 'trade/deal', data: { seller: 'inca', buyer: ME, good: 'cotton', count: 1, price: 100 } };
  const texts = (party: Party, events: readonly GameEvent[]): string[] => report({ ...party, events }).lines.map((line) => line.text);
  assert.deepEqual(texts(start(), [...others, deal]), ['Куплено: хлопок × 1 по 100 — продавец неизвестное племя']);
  // Открыл в этот же ход — о прошедшем в нём ещё не знает.
  const own = found.events.find((e) => e.type === 'civilians/discovered' && (e.data as { power: string }).power === ME)!;
  assert.deepEqual(texts(found, [...others, own]).filter((text) => /Испания/.test(text)), []);
  // Знакомое племя: те же события видны, чужое открытие — нет.
  assert.deepEqual(texts(found, [...others, deal]), [
    'Бой за область Инки: нападает Испания, защищается Инки — нападение удалось',
    'Область Инки взята: Испания; прежний владелец — Инки',
    'Пала страна: Инки; столицу взяла Испания',
    'Племя Инки — теперь колония, хозяин — Испания',
    'Племя Инки больше не колония: хозяин пал',
    'Куплено: хлопок × 1 по 100 — продавец Инки',
  ]);
});

test('Новый Свет: чужой захват открыл область всем — итог говорит о захвате, а не о своём открытии (Й50)', () => {
  const at = cell(found, CAPITAL);
  const { game } = found;
  const politics = game.state.modules.politics as { owners: Record<number, string> };
  const modules = { ...game.state.modules, politics: { ...politics, owners: { ...politics.owners, [at.province]: 'spain' } } };
  const events: GameEvent[] = [
    { type: 'politics/captured', data: { power: 'spain', from: 'inca', province: at.province } },
    { type: 'civilians/discovered', data: { power: ME, cells: [...game.board.provinces.get(at.province)!.cells] } },
  ];
  const texts = report({ ...found, game: { ...game, state: { ...game.state, modules } }, events }).lines.map((line) => line.text);
  assert.equal(texts.length, 1);
  assert.match(texts[0]!, /взята: Испания/);
});

test('Новый Свет: область, открытая с краю, не называет свой город и не ведёт к нему', () => {
  const seen = seenOf(found);
  const [known, edge] = [cell(found, CAPITAL).province, cell(found, CAPITAL).province + 1];
  const { cells, town } = seen.board.provinces.get(edge)!;
  assert.ok(cells.some((id) => !isHidden(found, seen.board.cells[id]!)) && isHidden(found, seen.board.cells[town!]!));
  assert.deepEqual([provinceName(seen, ME, known), provinceCell(seen, ME, known)], ['Инки', CAPITAL]);
  assert.deepEqual([provinceName(seen, ME, edge), provinceCell(seen, ME, edge)], [`№ ${edge}`, undefined]);
});

test('Новый Свет: прибыль, богатства, потерянная земля и вернувшийся отряд — строками итога', () => {
  const id = cell(found, CAPITAL).id;
  const events: GameEvent[] = [
    { type: 'trade/profit', data: { power: ME, country: 'inca', money: 70 } },
    { type: 'transport/riches', data: { power: ME, goods: { spices: 2 }, money: 100 } },
    { type: 'civilians/lotLost', data: { power: ME, cell: id } },
    { type: 'civilians/returned', data: { power: ME, unit: `${ME}-merchant-1`, cell: id } },
  ];
  assert.deepEqual(report({ ...found, events }).lines.map((line) => line.text), [
    'Купленная земля потеряна: у области новый хозяин',
    'Отряд вернулся домой: купец — на прежней клетке стоять больше нельзя',
    'Прибыль с купленной земли: Инки — 70',
  ]);
});

test('Новый Свет: за тридцать ходов ботов ни одна строка итога не назвала незнакомого племени', () => {
  let party = start();
  for (let n = 0; n < 30; n++) {
    party = turn(party);
    assert.deepEqual([realmsOf(seenOf(party)).tribes, realmsOf(seenOf(party)).distant, realmsOf(seenOf(party)).colonies], [[], [], []]);
    const text = report(party).lines.map((line) => line.text).join('\n');
    assert.doesNotMatch(text, /Ацтеки|Инки|Майя|Сиу|Тупи|aztec|inca|maya|sioux|tupi/, `ход ${n + 1}`);
  }
});

test('Новый Свет: имена стран на карте — только знакомые, у колонии назван хозяин', () => {
  const names = (party: Party): Readonly<Record<string, readonly string[]>> => mapData(party.game, ME).board.names;
  assert.equal('inca' in names(start()), false);
  assert.doesNotMatch(JSON.stringify(names(start())), /Инки|Ацтеки|Майя|Сиу|Тупи/);
  assert.deepEqual([names(found).inca, names(found).aztec], [['Инки'], undefined]);
  const { game } = found;
  const politics = { ...(game.state.modules.politics as object), colonies: { inca: 'spain', aztec: 'france' } };
  const colony = { ...found, game: { ...game, state: { ...game.state, modules: { ...game.state.modules, politics } } } };
  assert.deepEqual([names(colony).inca, names(colony).aztec], [['Инки', 'колония: Испания'], undefined]);
});
