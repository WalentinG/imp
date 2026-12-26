import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor, type Game, type Order } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { CIVILIANS } from '@imp/rules/modules/civilians';
import { ownerOf } from '@imp/rules/modules/politics';
import { cellInfo, civilians } from '../src/cellInfo.ts';
import { check, drop, orderOf, put, seenOf } from '../src/draft.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { draftMarks } from '../src/draftMarks.ts';
import { aimed, barrenFor, choices, describe, specOf, targets, waiting, workAt } from '../src/unitOrders.ts';
import { findWorld } from './world.ts';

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

test('Помехи приёмки: черновик не пересчитывает партию глазами игрока, новый ход — пересчитывает', () => {
  const party = start();
  const seen = seenOf(party);
  const builder = unit(party, 'builder');
  assert.equal(seenOf(give(party, aimed(builder, 'move', 1, 1))), seen);
  assert.notEqual(seenOf(endTurn(party)), seen);
  assert.notEqual(seenOf({ game: party.game, me: 'france' }), seen);
});

test('Часть 5: у отряда один приказ, новый заменяет прежний, отмена убирает', () => {
  const party = start();
  const builder = unit(party, 'builder');
  const draft = put(put([], aimed(builder, 'move', 1, 1)), aimed(builder, 'move', 2, 2));
  assert.equal(draft.length, 1);
  assert.match(describe(seenOf(party), orderOf(draft, builder.id)!), /^идти(, [^()\d]+)?$/, 'место словами, без координат');
  assert.deepEqual(drop(draft, builder.id), []);
});

test('Часть 5: черновик входит в сохранение, а после хода пуст', () => {
  const engineer = unit(start(), 'engineer');
  const [road] = targets(seenOf(start()), engineer);
  const party = give(start(), road!);
  const back = loadParty(saveParty(party));
  assert.deepEqual(back.draft, party.draft);
  assert.deepEqual(endTurn(back).draft, []);
  assert.deepEqual(loadParty(JSON.stringify({ ...JSON.parse(saveParty(party)), draft: undefined })).draft, []);
});

test('Часть 5: приказ отменён до конца хода — отряд ничего не делает', () => {
  const engineer = unit(start(), 'engineer');
  const [road] = targets(seenOf(start()), engineer);
  const to = { x: Number(road!.x), y: Number(road!.y) };
  const given = give(start(), road!);
  const after = endTurn({ ...given, draft: drop(given.draft, engineer.id) });
  const from = engineer.cell;
  const built = (p: Party): boolean => civilians(seenOf(p)).roads.some(([a, b]) => [a, b].includes(from) && [a, b].includes(cellAt(p.game.board, to.x, to.y)!.id));
  assert.equal(built(after), false);
  assert.equal(built(endTurn(given)), true);
});

test('Часть 5: отказ называет причину, кнопка — тоже', () => {
  const party = start();
  const [engineer, builder, explorer] = ['engineer', 'builder', 'explorer'].map((kind) => unit(party, kind)) as [ReturnType<typeof unit>, ReturnType<typeof unit>, ReturnType<typeof unit>];
  const seen = seenOf(party);
  const said = Object.fromEntries(choices(seen, engineer).map((c) => [c.label, c.verdict.ok ? '' : c.verdict.reason]));
  assert.deepEqual(said, { Порт: 'порт уже есть', Форт: 'нужна наука «Горное дело»' });
  const at = (u: typeof engineer) => seen.board.cells[u.cell]!;
  const refused = (u: typeof engineer): string => {
    const { verdict } = workAt(seen, u, at(u).x, at(u).y);
    return verdict.ok ? '' : verdict.reason;
  };
  assert.equal(refused(builder), 'нужна наука «Огораживание»');
  assert.equal(refused(explorer), 'не клетка руды');
  const home = seen.board.cells[engineer.cell]!;
  assert.equal(reason(party, aimed(builder, 'move', home.x, home.y)), ''); // Г2: к своему отряду можно
  // Угол карты — океан Нового Света, он закрыт; открытое море есть у своей столицы.
  const sea = seen.board.cells.find((c) => c.terrain!.water && !viewFor(party.game, party.me).hidden.includes(`${c.x},${c.y}`))!;
  assert.equal(reason(party, aimed(engineer, 'road', sea.x, sea.y)), 'море');
  assert.equal(reason(party, aimed(engineer, 'road', 0, 0)), 'земля не открыта');
});

test('Часть 5: построены дорога, порт и уровень, разведана гора', () => {
  let party = start();
  const [engineer, builder, explorer] = ['engineer', 'builder', 'explorer'].map((kind) => unit(party, kind).id) as [string, string, string];
  const now = (id: string) => civilians(seenOf(party)).units.find((u) => u.id === id)!;
  const here = (id: string) => seenOf(party).board.cells[now(id).cell]!;

  const [road] = targets(seenOf(party), now(engineer));
  const to = { x: Number(road!.x), y: Number(road!.y) };
  const field = spot(party, (c, seen) => !!c.terrain?.resource && !c.terrain.needsSurvey && !c.terrain.water && !civilians(seen).levels[c.id]);
  const mountain = spot(party, (c) => c.code === 'M');
  const from = here(engineer);
  // Г15: строитель и старатель уходят работать за полкарты в тот же ход.
  party = endTurn(give(party, road!, workAt(seenOf(party), now(builder), field.x, field.y).order, workAt(seenOf(party), now(explorer), mountain.x, mountain.y).order));
  assert.equal(here(builder).id, field.id);
  party = untilFree(untilFree(untilFree(party, engineer), builder), explorer);
  const land = civilians(seenOf(party));
  assert.ok(land.roads.some(([a, b]) => [a, b].includes(from.id) && [a, b].includes(cellAt(seenOf(party).board, to.x, to.y)!.id)), 'дорога');
  assert.equal(land.levels[field.id], 1, 'уровень');
  assert.notEqual(land.surveys[party.me]?.[mountain.id], undefined, 'разведка');
  // Товар, уровень и находка — иконками: `gives`; пустая разведка — словом.
  assert.equal(cellInfo(party.game, seenOf(party), party.me, field.x, field.y).gives?.level, 1);
  const dug = cellInfo(party.game, seenOf(party), party.me, mountain.x, mountain.y);
  assert.ok(dug.gives?.good || /месторождения нет/.test(dug.lines[0]!), 'находка');
  // П5, П6: своя клетка говорит, чем её товар едет на склад.
  assert.match(cellInfo(party.game, seenOf(party), party.me, field.x, field.y).lines.join('\n'), /перевозка(:? \d из 4|: нет пути)/);

  const coast = spot(party, (c, seen) => !['b', 'M', 'h'].includes(c.code) && c.neighbors.some((n) => seen.board.cells[n]!.terrain?.water) && !civilians(seen).ports.includes(c.id) && c.id !== from.id);
  party = endTurn(give(party, aimed(now(engineer), 'move', coast.x, coast.y)));
  assert.equal(reason(party, { power: party.me, order: 'port', unit: engineer }), '');
  party = endTurn(give(party, { power: party.me, order: 'port', unit: engineer }));
  assert.match(cellInfo(party.game, seenOf(party), party.me, coast.x, coast.y).lines.join('\n'), /строится: порт, осталось ходов: \d/);
  assert.deepEqual([targets(seenOf(party), now(engineer)), waiting(seenOf(party), party.draft, party.me).some((u) => u.id === engineer)], [[], false]);
  party = untilFree(party, engineer);
  assert.ok(civilians(seenOf(party)).ports.includes(coast.id), 'порт');
  assert.match(cellInfo(party.game, seenOf(party), party.me, coast.x, coast.y).lines[0]!, /порт/);
});

test('Управление: у строителя и старателя в начале партии есть куда нажать, и каждая подсвеченная клетка — готовый приказ', () => {
  const party = start();
  const seen = seenOf(party);
  for (const [kind, order] of [['builder', 'improve'], ['explorer', 'prospect'], ['engineer', 'road']] as const) {
    const works = targets(seen, unit(party, kind));
    assert.ok(works.length > 0, kind);
    assert.ok(works.every((w) => w.order === order && check(seen, w).ok), kind);
  }
});

test('Управление: ждут приказа трое; отданный приказ убирает отряд из очереди; занятый работой — тоже', () => {
  const party = start();
  const ids = (p: Party): string[] => waiting(seenOf(p), p.draft, p.me).map((u) => u.kind).sort();
  assert.deepEqual(ids(party), ['builder', 'engineer', 'explorer']);
  assert.deepEqual(ids(give(party, targets(seenOf(party), unit(party, 'builder'))[0]!)), ['engineer', 'explorer']);
  // Долгую работу на старте не начать: наук нет, поэтому она вписана руками. Занятый отряд приказа не ждёт.
  const seen = seenOf(party);
  const land = civilians(seen);
  const works = land.units.filter((u) => u.power === party.me).map((u) => ({ unit: u.id, power: u.power, kind: 'level' as const, cell: u.cell, to: null, turnsLeft: 2 }));
  const busy: Game = { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [CIVILIANS]: { ...land, works } } } };
  assert.deepEqual(waiting(busy, [], party.me), []);
});

test('Управление: цена и срок видны до приказа, приказ ставит отряд на новую клетку со значком стройки', () => {
  const party = start();
  const seen = seenOf(party);
  const builder = unit(party, 'builder');
  const [work] = targets(seen, builder);
  assert.deepEqual(specOf(seen, work!), { cost: { lumber: 1, castIron: 1 }, turns: 2 });
  const from = seen.board.cells[builder.cell]!;
  assert.deepEqual(draftMarks(seen, party.me, [work!]), [{ from: { x: from.x, y: from.y }, to: { x: work!.x, y: work!.y }, sign: 'improve', key: 'unit', names: [builder.id], who: { owner: party.me, kind: 'builder' }, work: { kind: 'level', turns: 2 } }]);
});

test('Отзыв автора: крестик — только у исследователя и только там, где искали и пусто', () => {
  const party = start();
  const [explorer, builder] = [unit(party, 'explorer'), unit(party, 'builder')];
  const [empty, ore] = targets(seenOf(party), explorer).map((o) => cellAt(party.game.board, Number(o.x), Number(o.y))!);
  const seen = structuredClone(seenOf(party).state);
  (seen.modules[CIVILIANS] as { surveys: Record<string, Record<number, string | null>> }).surveys[party.me] = { [empty!.id]: null, [ore!.id]: 'iron' };
  const after = { ...seenOf(party), state: seen } as Game;
  assert.deepEqual(barrenFor(seenOf(party), explorer), []);
  assert.deepEqual(barrenFor(after, explorer).map((c) => c.id), [empty!.id]);
  assert.deepEqual(barrenFor(after, builder), []);
});
