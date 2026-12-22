import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { saveGame, viewFor } from '@imp/rules';
import { check, seenOf } from '../src/draft.ts';
import { mapData } from '../src/mapData.ts';
import { endingOf } from '../src/ending.ts';
import { begin, endTurn, findWorld, knownWorld, loadParty, resign, saveParty, type Party } from '../src/party.ts';
import { forget, keep, recall, type Shelf } from '../src/storage.ts';
import * as ready from './world.ts';

const start = (): Party => {
  const found = ready.findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};

const turns = (party: Party, n: number): Party => (n ? turns(endTurn(party), n - 1) : party);
/** Партия после n пустых ходов; общие первые ходы считаются один раз. */
const line = [start()];
const played = (n: number): Party => {
  while (line.length <= n) line.push(endTurn(line.at(-1)!));
  return line[n]!;
};

const shelf = (): Shelf => {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
};

test('Часть 4: начата партия и сделано 10 пустых ходов', () => {
  const party = played(10);
  assert.equal(party.game.state.turn, 11);
});

test('Раздел 7: один мир считается один раз, и партия его не портит', () => {
  const found = findWorld(1);
  const before = structuredClone(found.made);
  turns(begin(found, found.made.options.powers[0]!), 3);
  assert.equal(findWorld(1), found);
  assert.equal(knownWorld(1), found);
  assert.deepEqual(found.made, before);
});

test('Готовый мир тестов — тот же, что посчитан заново', () => {
  assert.deepEqual(ready.findWorld(1), findWorld(1));
});

test('Раздел 7: мир не вышел — номер настоящий, и взятый вместо него второй раз не считается', () => {
  const found = findWorld(24);
  assert.equal(found.number, found.made.report.world);
  assert.equal(findWorld(found.number), found);
});

test('Часть 4: закрыл и открыл — партия та же, и дальше идёт так же', () => {
  const box = shelf();
  const party = played(3);
  keep(box, party);
  const back = recall(box);
  assert.ok(back && 'party' in back);
  assert.equal(saveParty(back.party), saveParty(party));
  assert.equal(saveGame(endTurn(back.party).game), saveGame(endTurn(party).game));
  forget(box);
  assert.equal(recall(box), null);
});

test('Часть 4: сохранение другой версии не открывается и называет причину', () => {
  const record = JSON.parse(saveParty(start()));
  record.game = record.game.replace(/"version":\d+/, '"version":1');
  const box = shelf();
  box.setItem('imp-party', JSON.stringify(record));
  const back = recall(box);
  assert.ok(back && 'error' in back);
  assert.match(back.error, /верси/);
  assert.throws(() => loadParty('{}'));
});

test('Часть 1: земля для карты за партию не меняется, имена городов русские', () => {
  const party = start();
  const first = mapData(party.game, party.me);
  const later = mapData(played(10).game, party.me);
  assert.deepEqual(later.grid, first.grid);
  assert.deepEqual(first.board.owners, viewFor(party.game, party.me).owners);
  for (const { name } of first.board.towns) assert.match(name, /^[А-Яа-яЁё]/);
  // Всё, что есть в мирах, atlas принимает, даже когда Новый Свет открыт.
  const open = mapData(party.game, party.me, []);
  for (const row of open.grid.cells) assert.match(row, /^[~.gphrsFbMwutcnid]+$/);
  assert.match(open.grid.cells.join(''), /[utcnid]/);
});

test('Часть 3: 30 ходов, за игрока приказы даёт бот; сохранил, загрузил, сыграл дальше — то же состояние', () => {
  const move = (party: Party): Party => {
    const seen = seenOf(party);
    const draft = bot(seen, party.me, byCountry(party.game.state.settings.powers)[party.me]);
    for (const order of draft) assert.ok(check(seen, order).ok, `ход ${party.game.state.turn}: ${order.order}`);
    assert.ok(draft.length > 0, `ход ${party.game.state.turn}: приказов нет`);
    return endTurn({ ...party, draft });
  };
  let party = start();
  let copy = party;
  for (let turn = 0; turn < 30; turn++) {
    if (turn === 15) copy = loadParty(saveParty(party));
    party = move(party);
    if (turn >= 15) copy = move(copy);
  }
  assert.equal(party.game.state.turn, 31);
  assert.equal(saveParty(copy), saveParty(party));
});

test('Вопрос 5: «Сдаться» кончает партию сразу, это переживает запись, а ход больше не считается', () => {
  const party = resign(played(2));
  assert.equal(endingOf(party)?.kind, 'resigned');
  const again = loadParty(saveParty(party));
  assert.equal(endingOf(again)?.kind, 'resigned');
  assert.throws(() => endTurn(again));
  assert.equal(endingOf(loadParty(saveParty(start()))), null);
});
