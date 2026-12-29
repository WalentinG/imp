// Курсор карты: инструмент выбранного и знак приказа — тот же, что в меню у клетки.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capitalOf } from '@imp/rules/modules/politics';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { civilians } from '../src/cellInfo.ts';
import { seenOf } from '../src/draft.ts';
import { sailReach } from '../src/forceOrders.ts';
import { aimCursor } from '../src/aimCursor.ts';
import { SIGNS, inside } from '../src/mapSigns.ts';
import { drawHover, type Art } from '../src/mapMarks.ts';
import { begin, endTurn, politics, type Party } from '../src/party.ts';
import { aimOf, troopAnswer, unitAnswer, unitHints, type Troops } from '../src/tapActions.ts';
import { findWorld } from './world.ts';

const party = begin(findWorld(1), 'england');
const { me } = party;
const art: Art = {
  portrait: (_, look) => ({ x: 1, y: 1, width: 2, height: 2, image: `${look?.glow === false ? 'plain' : 'glowing'}-${look?.grow ?? 1}` }),
  frames: () => null,
  townGlow: () => null, houseGlow: () => null,
  foot: ({ x, y }) => ({ x, y, rx: 0.3, ry: 0.1, flat: true }),
  ghost: () => null,
  outline: (cells) => `M${cells.map(({ x, y }) => `${x} ${y}`).join('L')}`,
};
const fleet = (on: Party): Troops => ({ key: 'ships', list: (seenOf(on).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me) });

test('Отзыв автора: выбран отряд — курсор сразу его инструмент; над местом приказа — знак приказа, где нельзя — с запретом', () => {
  const kinds = ['builder', 'engineer', 'explorer', 'railBuilder', 'merchant', 'fleet', 'army'];
  const idle = kinds.map((kind) => aimCursor([], kind)!);
  for (const cursor of idle) assert.match(cursor, /^url\("data:image\/svg\+xml,.+"\) 24 24, pointer$/);
  assert.equal(new Set(idle).size, kinds.length, 'у каждого свой');
  const has = (cursor: string | null, sign: string): boolean => decodeURIComponent(cursor!).includes(SIGNS[sign]!);
  assert.ok(has(aimCursor([], 'builder'), 'axe') && has(aimCursor([], 'engineer'), 'road') && has(aimCursor([], 'fleet'), 'sail'));
  // Строитель: лес — топор, пашня — серп, руда — кирка, скот — молот.
  for (const [good, sign] of [['timber', 'axe'], ['grain', 'sickle'], ['iron', 'prospect'], ['wool', 'improve']] as const) assert.ok(has(aimCursor([good], 'builder'), sign), good);
  assert.ok(has(aimCursor(['wool'], 'merchant'), 'buy'));
  const banned = (cursor: string | null): boolean => decodeURIComponent(cursor!).includes('opacity=".8"');
  assert.deepEqual([[], ['no:road'], ['road']].map((signs) => banned(aimCursor(signs, 'engineer'))), [true, true, false]);
  const orders = ['move', 'march', 'attack', 'sail', 'landing', 'anchor', 'home', 'road', 'rail', 'prospect', 'improve', 'fort', 'buy'];
  assert.equal(new Set(orders.map(inside)).size, orders.length, 'у каждого приказа свой знак');
  assert.equal(aimCursor(['road'], null), null);
});

test('Отзыв автора: значок приказа — это ответ клетки: работа, плыть, домой, дозор и стоянка', () => {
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
  const self = { x: 2, y: 2, owner: me, kind: 'engineer' };
  assert.ok(drawHover({ cell: self, figure: null, self }, { hints: [] }, 40, art).includes('glowing-1.12'));
  assert.ok(drawHover({ cell: self, figure: null, self }, { hints: [{ x: 3, y: 3 }] }, 40, art).includes('glowing-1.12'));
});

test('16 предметов встроены в курсор без внешних ссылок и повторной обводки', () => {
  const orders = ['axe', 'improve', 'sickle', 'prospect', 'spyglass', 'buy', 'road', 'rail', 'anchor', 'fort', 'sail', 'attack', 'march', 'move', 'landing', 'home'];
  assert.equal(new Set(orders.map(inside)).size, 16);
  for (const order of orders) {
    const svg = decodeURIComponent(aimCursor([order], 'builder')!);
    assert.equal(svg.match(/<image /g)?.length, 1, order);
    assert.match(svg, /href="data:image\/webp;base64,UklGR/, order);
  }
  const pair = decodeURIComponent(aimCursor(['fort', 'attack'], 'army')!);
  assert.equal(pair.match(/<image /g)?.length, 2);
  assert.equal(inside('improve'), inside('town'));
  assert.equal(inside('port'), inside('anchor'));
  assert.equal(inside('mission'), inside('anchor'));
});
