// «Наука»: цель, «Авто» и полоса «Путь».
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TechId } from '@imp/rules/content';
import { leftTo, pathTo, studied } from '../src/autoStudy.ts';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld, loadParty, saveParty, type Party } from '../src/party.ts';
import { science } from '../src/researchOrders.ts';
import { pathAround } from '../src/sciencePath.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const planned = (party: Party): string[] => Object.keys((party.draft.find((o) => o.order === 'research')?.plan as object | undefined) ?? {});

test('Наука: «Авто» строит план по пути к цели игрока, после хода он в движке, цель и «Авто» остаются', () => {
  const party = studied(start(), { goal: 'modernForts', auto: true });
  const first = planned(party);
  assert.ok(first.length > 0 && first.every((id) => pathTo('modernForts').includes(id as TechId)));
  const next = endTurn(party);
  assert.deepEqual(next.study, { goal: 'modernForts', auto: true });
  assert.deepEqual(Object.keys(science(seenOf(next), next.me).plan).sort(), first.sort());
});

test('Наука: без «Авто» план не трогается, без цели «Авто» берёт цели бота страны', () => {
  assert.deepEqual(studied(start(), { goal: 'modernForts', auto: false }).draft, []);
  assert.ok(planned(studied(start(), { goal: null, auto: true })).length > 0);
});

test('Наука: изученная цель снимается', () => {
  const party = start();
  const known = science(seenOf(party), party.me).known[0]!;
  assert.equal(studied(party, { goal: known, auto: false }).study.goal, null);
});

test('Наука: цель и «Авто» живут в сохранении', () => {
  const party = studied(start(), { goal: 'bayonet', auto: true });
  assert.deepEqual(loadParty(saveParty(party)).study, party.study);
  const { study: _, ...old } = JSON.parse(saveParty(party));
  assert.deepEqual(loadParty(JSON.stringify(old)).study, { goal: null, auto: false });
});

test('Наука: путь — неизученные предшественники по шагам и что наука открывает', () => {
  const { before, after } = pathAround('modernForts', ['landEnclosure'], false);
  assert.ok(before.includes('siegeEngineering') && before.includes('university') && !before.includes('landEnclosure'));
  assert.ok(after.includes('heavyArtillery') && after.includes('nationalism'));
  assert.equal(leftTo(['landEnclosure'], 'modernForts'), before.length + 1);
  assert.ok(!pathAround('riverboats', [], false).before.includes('furTrapping'));
  assert.ok(pathAround('riverboats', [], true).before.includes('furTrapping'));
});
