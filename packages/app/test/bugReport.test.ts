// «Сообщить об ошибке»: текст игрока и запись партии уходят в приёмник, оттуда в Issue, и запись читается обратно той же партией.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import relay from '../../../relay/bug.js';
import { MARK, sendBug, unpackSave } from '../src/bugReport.ts';
import { seenOf } from '../src/draft.ts';
import { sail, sailReach } from '../src/forceOrders.ts';
import { begin, endTurn, loadParty, saveParty } from '../src/party.ts';
import { findWorld } from './world.ts';

const GAME = 'https://walenting.github.io';

test('Ошибка уходит из игры через приёмник: Issue с текстом и записью партии, GitHub игрок не видит', async () => {
  let party = begin(findWorld(1), 'spain');
  const ships = (seenOf(party).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === 'spain').map((s) => s.id);
  party = endTurn(party, [sail('spain', ships, sailReach(seenOf(party), 'spain', []).open[0] ?? { x: 0, y: 0 })]);
  party = { ...party, draft: [sail('spain', ships, 'home')] };

  const sent: { url: string; body: { title: string; body: string } }[] = [];
  const real = globalThis.fetch;
  Object.assign(globalThis, { innerWidth: 1400, innerHeight: 900 });
  // Игра стучится в приёмник, приёмник — в GitHub; оба запроса ловим здесь.
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (url === 'https://relay.test') return relay.fetch(new Request(url, { ...init, headers: { ...init.headers, origin: GAME } }), { GITHUB_TOKEN: 't' });
    sent.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ number: 7 }), { status: 201 });
  }) as typeof fetch;
  try {
    assert.equal(await sendBug(party, 'Форт перебил всех', 'https://relay.test'), 7);
    await assert.rejects(sendBug(party, 'x', ''), /не подключена/);
  } finally {
    globalThis.fetch = real;
    // Файлы тестов делят один процесс: чужим тестам окно не оставляем.
    for (const name of ['innerWidth', 'innerHeight']) Reflect.deleteProperty(globalThis, name);
  }
  const [issue] = sent;
  assert.match(issue!.url, /repos\/WalentinG\/imp\/issues$/);
  assert.match(issue!.body.body, /Форт перебил всех/);
  assert.ok(issue!.body.body.length < 65536);
  assert.equal(saveParty(loadParty(await unpackSave(new RegExp(`${MARK}(\\S+)`).exec(issue!.body.body)![1]!))), saveParty(party));
});

test('Приёмник пускает только страницу игры', async () => {
  const answer = await relay.fetch(new Request('https://relay.test', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' }), { GITHUB_TOKEN: 't' });
  assert.equal(answer.status, 403);
});
