import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regimentLock, regimentState, regimentStats, shipLock, shipStats } from '../src/forceFacts.ts';
import { seenOf } from '../src/draft.ts';
import { begin } from '../src/party.ts';
import { findWorld } from './world.ts';

test('Ш14: карточка полка — сила, медали и с каких потерь разбит (50 без медалей, 100 с четырьмя)', () => {
  assert.deepEqual(regimentState({ losses: 10, points: 0 }), { strength: 80, medals: 0, losses: 10, breaks: 50 });
  assert.equal(regimentState({ losses: 0, points: 60 }).breaks, 100);
});

test('Ш12, Щ9: нет кнопки улучшения — названа наука следующего вида или «новее вида нет»', () => {
  const party = begin(findWorld(1), 'england');
  const seen = seenOf(party);
  assert.match(regimentLock(seen, 'england', 'pikemen'), /^в алебардисты: нужна «/);
  assert.match(shipLock(seen, 'england', { id: 's', owner: 'england', kind: 'carrack', damage: 0, points: 0 } as never), /^в флейт: нужна «/);
  assert.equal(shipLock(seen, 'england', { id: 's', owner: 'england', kind: 'carrack', damage: 0, points: 0, at: 3 } as never), 'переоснастка — только в порту столицы');
  assert.equal(regimentStats('pikemen').map((s) => s.n).join(), '0,5,1,5,3');
  assert.equal(shipStats('carrack').map((s) => s.n).join(), '2,4,25,3,3');
});
