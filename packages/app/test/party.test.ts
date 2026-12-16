import assert from 'node:assert/strict';
import { test } from 'node:test';
import { saveGame, viewFor } from '@imp/rules';
import { generateWorld, renderWorld, setBoard } from '@imp/sketch';
import { begin, endTurn, findWorld, loadParty, saveParty, type Party } from '../src/party.ts';
import { forget, keep, recall, type Shelf } from '../src/storage.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};

const turns = (party: Party, n: number): Party => (n ? turns(endTurn(party), n - 1) : party);

const shelf = (): Shelf => {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
};

test('Часть 4: начата партия и сделано 10 пустых ходов', () => {
  const party = turns(start(), 10);
  assert.equal(party.game.state.turn, 11);
});

test('Часть 4: закрыл и открыл — партия та же, и дальше идёт так же', () => {
  const box = shelf();
  const party = turns(start(), 3);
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

test('Часть 4: снимок игрока рисуется схемой, у клеток есть data-cell', () => {
  const party = start();
  const world = generateWorld(party.game.grid);
  setBoard(world, viewFor(party.game, party.me));
  assert.match(renderWorld(world, { cell: 40 }), /data-cell="0,0"/);
});
