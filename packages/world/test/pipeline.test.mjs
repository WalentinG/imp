import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pipeline } from '../dist/core/pipeline.js';

const mk = (log) => [
  { name: 'a', deps: [], params: (o) => o.a, run: (_i, p) => { log.push('a'); return p; } },
  { name: 'b', deps: ['a'], params: (o) => o.b, run: (i, p) => { log.push('b'); return i.a + p; } },
  { name: 'c', deps: ['a'], params: () => 0, run: (i) => { log.push('c'); return i.a * 10; } },
  { name: 'd', deps: ['b', 'c'], params: () => 0, run: (i) => { log.push('d'); return i.b + i.c; } },
];

test('этапы считаются один раз и по зависимостям', () => {
  const log = [], p = new Pipeline(mk(log), { a: 1, b: 2 }, () => ({}));
  assert.equal(p.get('d'), 13);
  assert.deepEqual(log, ['a', 'b', 'c', 'd']);
  assert.equal(p.get('d'), 13);
  assert.equal(log.length, 4);
  assert.equal(p.stats().d.hits, 1);
});

test('смена настроек сбрасывает только зависимые этапы', () => {
  const log = [], p = new Pipeline(mk(log), { a: 1, b: 2 }, () => ({}));
  p.get('d'); log.length = 0;
  assert.deepEqual(p.update({ a: 1, b: 5 }), ['b', 'd']);
  assert.equal(p.get('d'), 16);
  assert.deepEqual(log, ['b', 'd']);
  assert.deepEqual(p.update({ a: 2, b: 5 }), ['a', 'b', 'c', 'd']);
  assert.deepEqual(p.invalidate('c'), ['c', 'd']);
  assert.equal(p.stats().a.version, 1);
});

test('этап не может читать то, что объявлено ниже', () => {
  assert.throws(() => new Pipeline([{ name: 'x', deps: ['y'], params: () => 0, run: () => 0 }], {}, () => ({})));
});
