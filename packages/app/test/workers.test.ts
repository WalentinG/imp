// Отряды за работой: кто двигается, кто спит, какой кадр виден.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawMarks } from '../src/mapMarks.ts';
import { beatAt, drawWorkers, frameAt, posed } from '../src/workers.ts';

const at = { x: 2, y: 2, owner: 'england', kind: 'builder' };
const frames = [1, 2, 3, 4].map((n) => ({ image: `frame-${n}`, x: 2, y: 2, width: 1, height: 1 }));

test('Просьба автора: работает тот, чья стройка на его клетке, спящий спит, прочие ждут', () => {
  const units = [at, { ...at, x: 3 }, { ...at, x: 4 }, { ...at, x: 5 }, { ...at, kind: 'engineer' }, { ...at, x: 6, kind: 'engineer', ordered: true }, { ...at, x: 7, kind: 'engineer' }, { ...at, x: 8, kind: 'explorer' }];
  const board = { units, works: [{ x: 2, y: 2, kind: 'level', turnsLeft: 1 }], plans: { roads: [[7, 2, 6, 2]], works: [{ x: 3, y: 2, kind: 'town', turns: 2 }, { x: 8, y: 2, kind: 'prospect', turns: 1 }] } };
  const poses = posed(board as unknown as Parameters<typeof posed>[0], [{ ...at, x: 4 }]).units.map((u) => (u as { pose?: string }).pose);
  assert.deepEqual(poses, ['work', 'work', 'sleep', undefined, undefined, 'work', undefined, 'work']);
});

test('Просьба автора: за круг видны все кадры, и ни один не стоит дольше 0,8 с', () => {
  for (const kind of ['builder', 'engineer', 'explorer']) {
    const seen = Array.from({ length: 600 }, (_, i) => frameAt(kind, i * 10));
    assert.deepEqual([...new Set(seen)].sort(), [0, 1, 2, 3]);
    assert.ok(seen.every((_, i) => i + 80 >= seen.length || new Set(seen.slice(i, i + 81)).size > 1));
    assert.equal(frameAt(kind, 0), 0);
    assert.equal(frameAt(kind, -1), kind === 'explorer' ? 1 : 3);
  }
});

test('Просьба автора: виден один кадр; выбранного за работой отметки второй раз не рисуют', () => {
  const drawn = drawWorkers([{ at, frames }], 40);
  assert.equal(drawn.match(/<image/g)?.length, 4);
  assert.equal(drawn.match(/hidden/g)?.length, 3);
  const art = { portrait: () => ({ ...frames[0]!, image: 'still' }), frames: () => frames, townGlow: () => null, houseGlow: () => null, foot: () => null, ghost: () => null, outline: () => '' };
  const marks = drawMarks({ picked: '2,2', chosen: at, hints: [], orders: [] }, 40, art);
  assert.ok(!marks.includes('still') && !marks.includes('app-picked'));
});

test('Счёт кадров: будит его смена кадра — сколько ещё стоять текущему, известно заранее', () => {
  for (const kind of ['builder', 'engineer', 'explorer']) {
    for (let ms = 0; ms < 6000; ms += 37) {
      const { frame, left } = beatAt(kind, ms);
      assert.equal(frame, frameAt(kind, ms));
      assert.ok(left > 0 && left <= 800);
      // До смены кадр прежний, сразу после — следующий по порядку показа.
      assert.equal(frameAt(kind, ms + left - 1), frame);
      assert.equal(beatAt(kind, ms + left).left, beatAt(kind, ms + left + 1).left + 1);
    }
  }
});
