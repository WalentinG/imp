// Значок у курсора: у каждого приказа свой, и он тот же, что в меню у клетки и на карте.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capitalOf } from '@imp/rules/modules/politics';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { civilians } from '../src/cellInfo.ts';
import { seenOf } from '../src/draft.ts';
import { sailReach } from '../src/forceOrders.ts';
import { aimCursor } from '../src/aimCursor.ts';
import { inside } from '../src/mapSigns.ts';
import { drawHover, type Art } from '../src/mapMarks.ts';
import { begin, endTurn, findWorld, politics, type Party } from '../src/party.ts';
import { aimOf, troopAnswer, unitAnswer, unitHints, type Troops } from '../src/tapActions.ts';

const party = begin(findWorld(1), 'england');
const { me } = party;
const fleet = (on: Party): Troops => ({ key: 'ships', list: (seenOf(on).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me) });

test('Отзыв автора: курсор меняется — у каждого приказа своя картинка курсора, разный рисунок', () => {
  const orders = ['move', 'march', 'attack', 'sail', 'landing', 'anchor', 'home', 'road', 'rail', 'prospect', 'improve', 'fort', 'buy'];
  const cursors = orders.map((sign) => aimCursor([sign], () => {})!);
  for (const cursor of cursors) assert.match(cursor, /^url\("data:image\/svg\+xml,.+"\) 1 1, pointer$/);
  assert.equal(new Set(cursors).size, orders.length);
  const drawn = ['move', 'march', 'attack', 'sail', 'landing', 'anchor', 'home'].map(inside);
  assert.equal(new Set(drawn).size, drawn.length);
  assert.equal(aimCursor([], () => {}), null);
});

test('Отзыв автора: значок у курсора — это ответ клетки: работа, плыть, домой, дозор и стоянка', () => {
  const seen = seenOf(party);
  const engineer = civilians(seen).units.find((u) => u.power === me && u.kind === 'engineer')!;
  const road = unitHints(seen, engineer).find((h) => h.sign === 'road')!;
  assert.deepEqual(aimOf(unitAnswer(seen, engineer, road.x, road.y)), ['road']);
  const to = sailReach(seen, me, fleet(party).list as never).open[0]!;
  const sail = troopAnswer(seen, me, fleet(party), [], to.x, to.y)!;
  assert.deepEqual(aimOf(sail), ['sail']);
  const out = endTurn({ ...party, draft: [sail.acts[0]!.order] });
  const there = seenOf(out);
  assert.deepEqual(aimOf(troopAnswer(there, me, fleet(out), [], to.x, to.y)), ['ship:battle', 'anchor']);
  const home = there.board.cells[capitalOf(politics(out.game), me)!]!;
  assert.ok(aimOf(troopAnswer(there, me, fleet(out), [], home.x, home.y)).includes('home'));
  assert.deepEqual(aimOf(null), []);
});

test('Отзыв автора: курсор на выбранном — он крупнее и светится, и пока выбирают место', () => {
  const art: Art = {
    portrait: (_, look) => ({ x: 1, y: 1, width: 2, height: 2, image: `${look?.glow === false ? 'plain' : 'glowing'}-${look?.grow ?? 1}` }),
    townGlow: () => null,
    foot: ({ x, y }) => ({ x, y, rx: 0.3, ry: 0.1, flat: true }),
    ghost: () => null,
    outline: (cells) => `M${cells.map(({ x, y }) => `${x} ${y}`).join('L')}`,
  };
  const self = { x: 2, y: 2, owner: me, kind: 'engineer' };
  assert.ok(drawHover({ cell: self, figure: null, self }, { hints: [] }, 40, art).includes('glowing-1.25'));
  assert.ok(drawHover({ cell: self, figure: null, self }, { hints: [{ x: 3, y: 3 }] }, 40, art).includes('glowing-1.25'));
});
