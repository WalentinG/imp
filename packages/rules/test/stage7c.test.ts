// Приёмка частей 7в и 7г: шесть ботов-воинов, 150 ходов, партии 1, 2 и 3 («Свод правил — армия и бой», раздел 11).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame, type GameEvent } from '../src/index.ts';
import type { Died } from '../src/modules/army/api.ts';
import type { Fallen } from '../src/modules/politics/api.ts';
import { border } from './border.ts';
import { pol, shelf } from './helpers.ts';
import { sameJournal } from './journalHashes.ts';
import { SEEDS, TURNS, alive, gunned, playWar, warJournal } from './journalWar.ts';
import { said } from './lands.ts';

const wars = SEEDS.map((seed) => playWar(border(seed)));

test('приёмка 7в: в каждой партии есть бои, захваты, порванная и восстановленная связь и павшая страна', () => {
  for (const [i, { turns, cuts }] of wars.entries()) {
    const events = turns.flat();
    const name = `партия ${SEEDS[i]}`;
    assert.equal(turns.length, TURNS);
    for (const type of ['army/battle', 'politics/captured', 'politics/fallen']) assert.ok(said(events, type).length > 0, `${name}: ${type}`);
    assert.ok(cuts.some((c) => c.back), `${name}: связь`);
    assert.deepEqual(said(events, 'engine/orderRejected'), [], name);
  }
});

test('приёмка 7в: воин кормит армию: рабочие гибнут и полки голодают только у того, кто потерял землю', () => {
  for (const { turns } of wars) {
    const robbed = new Set<string>();
    for (const events of turns) {
      for (const { from } of said(events, 'politics/captured')) robbed.add(from);
      assert.ok(said(events, 'industry/fed').every((d) => d.died === 0 || robbed.has(d.power)));
      for (const { power, reason } of said(events, 'army/died') as Died[]) if (reason === 'голод') assert.ok(robbed.has(power), power);
    }
  }
});

test('приёмка 7в: павшей державы нет ни в сделках, ни в производстве, ни в процентах, склад её замер', () => {
  for (const [i, { turns, game, games }] of wars.entries()) {
    for (const [n, events] of turns.entries())
      for (const { country } of said(events, 'politics/fallen') as Fallen[]) {
        const named = (d: any): boolean => [d.power, d.seller, d.buyer].includes(country);
        // В ход падения торговля уже прошла, производство и проценты ещё нет.
        for (const type of ['industry/produced', 'credit/interest']) assert.ok(!said(events, type).some(named), type);
        // Э6: гарнизон в ничьих областях ещё бьётся и гибнет в бою — это единственное, что о ней слышно.
        const garrison = (e: GameEvent): boolean => e.type === 'army/medal' || (e.type === 'army/died' && (e.data as Died).reason === 'бой');
        const later = turns.slice(n + 1).flat().filter((e) => /^(trade|industry|credit|stock|technology|transport|civilians|army)\//.test(e.type) && named(e.data ?? {}) && !garrison(e));
        assert.deepEqual(later, [], `партия ${SEEDS[i]}: ${country}`);
        assert.ok(!alive(game).includes(country) && !Object.values(pol(game).owners).includes(country));
        assert.deepEqual(shelf(game, country), shelf(games[n]!, country));
      }
  }
});

test('приёмка 7в: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  for (const [i, seed] of SEEDS.entries()) {
    const saved = playWar(border(seed), (game) => loadGame(saveGame(game)));
    assert.deepEqual(saved.turns, wars[i]!.turns);
    assert.equal(saveGame(saved.game), saveGame(wars[i]!.game));
  }
});

test('приёмка 7г: форт берут с конной артиллерией, полки улучшают и получают медали', () => {
  const events = wars.flatMap((war) => war.turns.flat());
  for (const type of ['army/upgraded', 'army/medal', 'stock/plundered']) assert.ok(said(events, type).length > 0, type);
  assert.ok(gunned(events).length > 0);
});

test('журнал партий совпадает с хешем из journals.json', () => sameJournal('journal:war', warJournal(wars)));
