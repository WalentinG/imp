import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilians } from '../src/cellInfo.ts';
import { check, seenOf } from '../src/draft.ts';
import { ICONS } from '../src/icons.ts';
import { signIcon } from '../src/mapMarks.ts';
import { begin, findWorld } from '../src/party.ts';
import { specOf, targets } from '../src/unitOrders.ts';
import { services, signOf } from '../src/unitServices.ts';

const found = findWorld(1);
const party = begin(found, found.made.options.powers[0]!);
const seen = seenOf(party);
const listOf = (kind: string) => {
  const unit = civilians(seen).units.find((u) => u.power === party.me && u.kind === kind)!;
  const works = targets(seen, unit);
  return { unit, works, list: services(seen, unit, works) };
};

test('Список работ: каждая подсвеченная клетка — ровно в одной строке, цена и срок — её приказа', () => {
  for (const kind of ['builder', 'engineer', 'explorer']) {
    const { works, list } = listOf(kind);
    assert.ok(works.length);
    assert.deepEqual(list.flatMap((s) => s.works).map((o) => `${o.x},${o.y}`).sort(), works.map((o) => `${o.x},${o.y}`).sort());
    for (const s of list) for (const order of s.works) {
      const spec = specOf(seen, order);
      assert.deepEqual(s.cost, spec?.cost ?? {});
      if (spec) assert.ok(s.turns![0] <= spec.turns && spec.turns <= s.turns![1]);
    }
  }
});

test('Список работ: чего нельзя — с причиной, что можно на месте — готовый приказ', () => {
  for (const kind of ['builder', 'engineer', 'explorer']) for (const s of listOf(kind).list) {
    assert.equal(!s.works.length && !s.here, s.why !== null);
    if (s.here) assert.ok(check(seen, s.here).ok);
  }
  assert.deepEqual(listOf('engineer').list.map((s) => s.key), ['road', 'port', 'fort']);
});

test('Список работ: у строки и у клетки на карте одна картинка, и она есть', () => {
  const { unit, list } = listOf('builder');
  for (const s of list) for (const order of s.works) assert.equal(signOf(seen, unit, order), s.sign);
  for (const kind of ['builder', 'engineer', 'explorer']) for (const { sign } of listOf(kind).list)
    assert.ok(sign.startsWith('sign:') ? signIcon(sign.slice(5)).includes('path') : (ICONS as readonly string[]).includes(sign), sign);
});
