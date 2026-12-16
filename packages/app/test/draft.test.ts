import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game, Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { CIVILIANS } from '@imp/rules/modules/civilians';
import { ownerOf } from '@imp/rules/modules/politics';
import { cellInfo, civilians } from '../src/cellInfo.ts';
import { check, drop, orderOf, put, seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { aimed, choices, describe, idleCells, targets } from '../src/unitOrders.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
const unit = (party: Party, kind: string) => civilians(seenOf(party)).units.find((u) => u.power === party.me && u.kind === kind)!;
const give = (party: Party, ...orders: Order[]): Party => ({ ...party, draft: orders.reduce(put, party.draft) });
/** Ходы до конца работы отряда, не больше десяти. */
const untilFree = (party: Party, id: string, left = 10): Party =>
  left && civilians(seenOf(party)).works.some((w) => w.unit === id) ? untilFree(endTurn(party), id, left - 1) : party;
/** Своя клетка без своего отряда, подходящая под условие. */
const spot = (party: Party, fits: (cell: Game['board']['cells'][number], seen: Game) => boolean) => {
  const seen = seenOf(party);
  const land = civilians(seen);
  return seen.board.cells.find((c) => ownerOf(seen.board, politics(party.game), c.id) === party.me && !land.units.some((u) => u.cell === c.id) && fits(c, seen))!;
};
const reason = (party: Party, order: Order): string => {
  const verdict = check(seenOf(party), order);
  return verdict.ok ? '' : verdict.reason;
};

test('Часть 5: у отряда один приказ, новый заменяет прежний, отмена убирает', () => {
  const party = start();
  const builder = unit(party, 'builder');
  const draft = put(put([], aimed(builder, 'move', 1, 1)), aimed(builder, 'move', 2, 2));
  assert.equal(draft.length, 1);
  assert.equal(describe(orderOf(draft, builder.id)!), 'идти в (2, 2)');
  assert.deepEqual(drop(draft, builder.id), []);
});

test('Часть 5: черновик входит в сохранение, а после хода пуст', () => {
  const engineer = unit(start(), 'engineer');
  const [to] = targets(seenOf(start()), engineer, 'road');
  const party = give(start(), aimed(engineer, 'road', to!.x, to!.y));
  const back = loadParty(saveParty(party));
  assert.deepEqual(back.draft, party.draft);
  assert.deepEqual(endTurn(back).draft, []);
  assert.deepEqual(loadParty(JSON.stringify({ ...JSON.parse(saveParty(party)), draft: undefined })).draft, []);
});

test('Часть 5: приказ отменён до конца хода — отряд ничего не делает', () => {
  const engineer = unit(start(), 'engineer');
  const [to] = targets(seenOf(start()), engineer, 'road');
  const given = give(start(), aimed(engineer, 'road', to!.x, to!.y));
  const after = endTurn({ ...given, draft: drop(given.draft, engineer.id) });
  const from = engineer.cell;
  const built = (p: Party): boolean => civilians(seenOf(p)).roads.some(([a, b]) => [a, b].includes(from) && [a, b].includes(cellAt(p.game.board, to!.x, to!.y)!.id));
  assert.equal(built(after), false);
  assert.equal(built(endTurn(given)), true);
});

test('Часть 5: отказ называет причину, кнопка — тоже', () => {
  const party = start();
  const [engineer, builder, explorer] = ['engineer', 'builder', 'explorer'].map((kind) => unit(party, kind)) as [ReturnType<typeof unit>, ReturnType<typeof unit>, ReturnType<typeof unit>];
  const seen = seenOf(party);
  const said = (u: typeof engineer): Record<string, string> => Object.fromEntries(choices(seen, u).map((c) => [c.label, c.verdict.ok ? '' : c.verdict.reason]));
  assert.deepEqual(said(engineer), { Порт: 'порт уже есть', Форт: 'нужна наука «Горное дело»', 'Дорога…': '', 'Идти…': '' });
  assert.deepEqual(said(builder), { Улучшить: 'нужна наука «Огораживание»', 'Идти…': '' });
  assert.deepEqual(said(explorer), { Разведать: 'не клетка руды', 'Идти…': '' });
  const home = seen.board.cells[engineer.cell]!;
  assert.equal(reason(party, aimed(builder, 'move', home.x, home.y)), 'клетка занята');
  assert.equal(reason(party, aimed(engineer, 'road', 0, 0)), 'море');
});

test('Часть 5: построены дорога, порт и уровень, разведана гора', () => {
  let party = start();
  const [engineer, builder, explorer] = ['engineer', 'builder', 'explorer'].map((kind) => unit(party, kind).id) as [string, string, string];
  const now = (id: string) => civilians(seenOf(party)).units.find((u) => u.id === id)!;
  const here = (id: string) => seenOf(party).board.cells[now(id).cell]!;

  const [to] = targets(seenOf(party), now(engineer), 'road');
  const field = spot(party, (c, seen) => !!c.terrain?.resource && !c.terrain.needsSurvey && !c.terrain.water && !civilians(seen).levels[c.id]);
  const mountain = spot(party, (c) => c.code === 'M');
  const from = here(engineer);
  party = endTurn(give(party, aimed(now(engineer), 'road', to!.x, to!.y), aimed(now(builder), 'move', field.x, field.y), aimed(now(explorer), 'move', mountain.x, mountain.y)));

  party = endTurn(give(party, { power: party.me, order: 'improve', unit: builder }, { power: party.me, order: 'prospect', unit: explorer }));
  party = untilFree(untilFree(untilFree(party, engineer), builder), explorer);
  const land = civilians(seenOf(party));
  assert.ok(land.roads.some(([a, b]) => [a, b].includes(from.id) && [a, b].includes(cellAt(seenOf(party).board, to!.x, to!.y)!.id)), 'дорога');
  assert.equal(land.levels[field.id], 1, 'уровень');
  assert.notEqual(land.surveys[party.me]?.[mountain.id], undefined, 'разведка');
  assert.match(cellInfo(party.game, seenOf(party), party.me, field.x, field.y).lines[0]!, /уровень 1 из/);
  assert.match(cellInfo(party.game, seenOf(party), party.me, mountain.x, mountain.y).lines[0]!, /месторождени/);

  const coast = spot(party, (c, seen) => !['b', 'M', 'h'].includes(c.code) && c.neighbors.some((n) => seen.board.cells[n]!.terrain?.water) && !civilians(seen).ports.includes(c.id) && c.id !== from.id);
  party = endTurn(give(party, aimed(now(engineer), 'move', coast.x, coast.y)));
  assert.equal(reason(party, { power: party.me, order: 'port', unit: engineer }), '');
  party = endTurn(give(party, { power: party.me, order: 'port', unit: engineer }));
  assert.match(cellInfo(party.game, seenOf(party), party.me, coast.x, coast.y).lines.join('\n'), /строится: порт, осталось ходов: \d/);
  assert.equal(choices(seenOf(party), now(engineer)).every((c) => !c.verdict.ok && c.verdict.reason === 'отряд занят работой'), true);
  party = untilFree(party, engineer);
  assert.ok(civilians(seenOf(party)).ports.includes(coast.id), 'порт');
  assert.match(cellInfo(party.game, seenOf(party), party.me, coast.x, coast.y).lines[0]!, /порт/);
});

test('Часть 11: «отряды без приказа» — клетки своих свободных отрядов; с приказом и за работой отряд из них уходит', () => {
  const party = start();
  const seen = seenOf(party);
  const mine = civilians(seen).units.filter((u) => u.power === party.me);
  const cells = idleCells(seen, party.me, []);
  assert.equal(cells.length, new Set(mine.map((u) => u.cell)).size);
  const all = mine.map((u): Order => ({ power: party.me, order: 'sleep', unit: u.id }));
  assert.deepEqual(idleCells(seen, party.me, all), []);
  // Долгую работу на старте не начать: наук нет, поэтому работа вписана руками.
  const land = civilians(seen);
  const works = mine.map((u) => ({ unit: u.id, power: u.power, kind: 'improve' as const, cell: u.cell, to: null, turnsLeft: 2 }));
  const busy: Game = { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [CIVILIANS]: { ...land, works } } } };
  assert.deepEqual(idleCells(busy, party.me, []), []);
});
