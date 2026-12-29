// Отзыв автора 17.12.2026: корабль стоит там, куда послан; Новый Свет открывается по соседству; новый ход идёт в порядке прошлого.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { cellAt, seaZones } from '@imp/rules/board';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { newWorld } from '@imp/rules/modules/politics';
import { seenOf } from '../src/draft.ts';
import { byZone, sail, sailReach, whole } from '../src/forceOrders.ts';
import { forceStops } from '../src/forceQueue.ts';
import { drawMarks, type Art } from '../src/mapMarks.ts';
import { begin, endTurn, loadParty, saveParty, type Party } from '../src/party.ts';
import { inRhythm, nextRhythm } from '../src/rhythm.ts';
import { zoomFor } from '../src/shipZoom.ts';
import { hiddenCells } from '../src/unknown.ts';
import { findWorld } from './world.ts';

const ships = (party: Party): Ship[] => (seenOf(party).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === party.me);
const ids = (party: Party): string[] => ships(party).map((s) => s.id);

test('Щ51: куда корабль послали, там он и стоит — сразу, после хода и после загрузки', () => {
  let party = begin(findWorld(1), 'portugal');
  for (let turn = 0; turn < 3; turn++) {
    const seen = seenOf(party);
    const spots = whole(seen, party.me, sailReach(seen, party.me, ships(party)).open);
    const to = spots[Math.floor(spots.length / 2) + turn]!;
    party = loadParty(saveParty(endTurn(party, [sail(party.me, ids(party), to)])));
    if (ships(party)[0]!.at === undefined) continue;
    assert.deepEqual(viewFor(party.game, party.me).fleets.filter((f) => f.owner === party.me).map(({ x, y }) => ({ x, y })), [{ x: to.x, y: to.y }]);
    assert.deepEqual(forceStops(party.game, party.me).filter((s) => s.key === 'ships').map((s) => s.at), [{ x: to.x, y: to.y }]);
  }
  party = endTurn(party, [sail(party.me, ids(party), 'home')]);
});

test('Новый Свет: плывя по подсвеченной темноте, каждая держава доходит до берега материка', () => {
  for (const world of [1, 2, 3]) {
    const found = findWorld(world);
    for (const me of found.made.options.powers) {
      let party = begin(found, me);
      let turns = 0;
      const tribes = newWorld(party.game.state.settings);
      let hidden = hiddenCells(seenOf(party), me);
      const seesLand = (): boolean => party.game.board.cells.some((c) => c.x < 46 && tribes.has(c.province) && !hidden.has(c.id));
      while (!seesLand()) {
        assert.ok(turns++ < 12, `мир ${world}, ${me}: ход ${turns}`);
        const { board } = party.game;
        const dark = board.cells.filter((c) => hidden.has(c.id));
        const far = ({ x, y }: { x: number; y: number }): number => Math.min(...dark.map((c) => Math.hypot(c.x - x, c.y - y)));
        const { to } = sailReach(seenOf(party), me, ships(party)).open.map((at) => ({ to: at, far: far(at) })).sort((a, b) => a.far - b.far || a.to.x - b.to.x)[0]!;
        party = endTurn(party, [sail(me, ids(party), to)]);
        hidden = hiddenCells(seenOf(party), me);
        const { at } = ships(party)[0]!;
        for (const zone of [at!, ...seaZones(board).near[at! - 1]!]) assert.ok(seaZones(board).cells[zone - 1]!.every((id) => !hidden.has(id)), 'соседние зоны открыты');
      }
    }
  }
});

test('Куда плывёт корабль: подсвечена его зона целиком, у закрытой — только край', () => {
  const party = begin(findWorld(2), 'portugal');
  const seen = seenOf(party);
  const to = sailReach(seen, party.me, ships(party)).open[0]!;
  const [zone, ...more] = byZone(seen, whole(seen, party.me, [to]));
  const { zoneOf, cells } = seaZones(seen.board);
  assert.equal(more.length, 0);
  assert.deepEqual(zone!.map(({ x, y }) => cellAt(seen.board, x, y)!.id), cells[zoneOf.get(cellAt(seen.board, to.x, to.y)!.id)! - 1]);
  // Цель — одним голубым пятном, зоны на выбор — каждая своим контуром.
  const art: Art = { portrait: () => null, foot: () => null, ghost: () => null, frames: () => null, townGlow: () => null, houseGlow: () => null, outline: (list) => `M${list.length}` };
  const none = { picked: null, chosen: null, hints: [], orders: [] };
  assert.equal(drawMarks({ ...none, zones: [{ cells: zone!, goal: true }] }, 40, art).split('app-goal').length, 2);
  assert.equal(drawMarks({ ...none, hints: zone!, zones: [{ cells: zone! }, { cells: zone! }] }, 40, art).split('app-hints').length, 3);
});

test('Порядок ходов: исследователь, строитель, инженер, войска, корабль; внутри вида — как в прошлый ход', () => {
  const party = begin(findWorld(1), 'portugal');
  const orders = [sail(party.me, ids(party), 'home'), { power: party.me, order: 'move', unit: 'b' }, { power: party.me, order: 'produce' }];
  const rhythm = nextRhythm({ rhythm: ['a', 'b'] }, orders);
  assert.deepEqual(rhythm, [...ids(party), 'b', 'a']);
  const items = [['fleet', ids(party)[1]!], ['army', 'r'], ['engineer', 'e'], ['builder', 'new'], ['builder', 'a'], ['builder', 'b'], ['explorer', 'x']].map(([kind, name]) => ({ kind: kind!, names: [name!] }));
  assert.deepEqual(inRhythm(items, rhythm).map(({ names }) => names[0]), ['x', 'b', 'a', 'new', 'e', 'r', ids(party)[1]]);
  assert.deepEqual(loadParty(saveParty({ ...party, rhythm })).rhythm, rhythm);
  assert.deepEqual(loadParty(JSON.stringify({ ...JSON.parse(saveParty(party)), rhythm: undefined })).rhythm, []);
});

test('Масштаб: корабль отдаляет карту, другой корабль её не трогает, отряд возвращает прежний', () => {
  const ship = zoomFor('fleet', 58, null);
  assert.ok(ship.cell < 58 && ship.cell > 35);
  assert.deepEqual(zoomFor('fleet', 50, ship.land), { cell: 50, land: 58 });
  assert.deepEqual(zoomFor('engineer', 50, ship.land), { cell: 58, land: null });
  assert.deepEqual(zoomFor('army', 44, null), { cell: 44, land: null });
  assert.equal(zoomFor('fleet', 20, null).cell, 20);
});
