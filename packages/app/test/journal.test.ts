// Журнал партии: что пишет игра, то и читает `packages/bots/tournament/human`; ходы пересчитываются точь-в-точь.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botOrders, drifted, drill, forces, habits } from '../../bots/tournament/human/compare.ts';
import { gameAt, readJournals } from '../../bots/tournament/human/read.ts';
import { gzip } from '../src/gzip.ts';
import { headOf, nameOf, nowOf, turnOf } from '../src/journal.ts';
import { begin, endTurn, loadParty, rivalOrders, saveParty, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const AT = new Date('2026-12-31T15:19:00Z');
const named = (party: Party): Party => ({ ...party, journal: nameOf(party, AT) });

test('Журнал: состояние каждого хода, свои приказы и чужие; прочитанный, он пересчитывается без расхождений', async () => {
  let party = named(begin(findWorld(1), 'spain'));
  assert.equal(party.journal, 'imp-spain-1-20261231151900');
  const parts = [await gzip(`${headOf(party, AT)}\n`)];
  // Наука на «Авто»: в журнале приказ, который ушёл в движок, а не пустой черновик.
  party = { ...party, study: { goal: null, auto: true } };
  for (let i = 0; i < 4; i++) {
    const [before, rivals] = [party, rivalOrders(party)];
    party = endTurn(before, before.draft, rivals);
    parts.push(await gzip(`${turnOf(before, rivals, party.events)}\n`));
  }
  parts.push(await gzip(`${nowOf(party)}\n`));

  const [journal, ...others] = readJournals(Buffer.concat(parts));
  assert.equal(others.length, 0);
  assert.deepEqual(journal!.turns.map((t) => t.turn), [1, 2, 3, 4]);
  assert.equal(journal!.now!.ending, null);
  assert.ok(journal!.turns[0]!.mine.some((o) => o.order === 'research'));
  assert.ok(journal!.turns[0]!.rivals.length > 0 && journal!.turns[0]!.rivals.every((o) => o.power !== 'spain'));
  assert.deepEqual(gameAt(journal!, journal!.now!).state, party.game.state);
  assert.deepEqual(drifted(journal!), []);
  // Бот на месте человека: приказы только его державы, ход идёт дальше.
  assert.ok(botOrders(journal!, journal!.turns[0]!).every((o) => o.power === 'spain'));
  assert.ok(Object.values(habits(journal!)).some((n) => n.bot > 0));
  assert.equal(drill(journal!, journal!.turns[1]!, 2).state.turn, 4);
  assert.equal(Object.keys(forces(party.game)).length, 6);
});

test('Имя журнала переживает запись партии; в старой записи его нет', () => {
  const party = named(begin(findWorld(1), 'spain'));
  assert.equal(loadParty(saveParty(party)).journal, party.journal);
  assert.equal('journal' in loadParty(saveParty(begin(findWorld(1), 'spain'))), false);
});
