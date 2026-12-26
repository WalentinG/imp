import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn } from '../src/party.ts';
import { cellAt } from '@imp/rules/board';
import { arrived, roadAims, roadless, workerFor } from '../src/supply.ts';
import { unitAnswer, unitHints, warnOf } from '../src/tapActions.ts';
import { waiting } from '../src/unitOrders.ts';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { withCount } from '../src/economyOrders.ts';
import { SOON, lacks, pricesOf, stuffOf } from '../src/shortage.ts';
import { withDeal } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const party = begin(findWorld(1), 'england');
const seen = seenOf(party);
const land = seen.state.modules[CIVILIANS] as CiviliansState;
const builder = land.units.find((u) => u.power === 'england' && u.kind === 'builder') as Unit;
const engineer = land.units.find((u) => u.power === 'england' && u.kind === 'engineer') as Unit;
const capital = capitalOf(seen.state.modules[POLITICS] as PoliticsState, 'england')!;

test('П5: клетки у столицы связаны, дальний лес острова без дороги', () => {
  const far = roadless(seen, 'england');
  for (const id of seen.board.cells[capital]!.neighbors) assert.equal(far.has(id), false);
  assert.ok([...far].some((id) => seen.board.cells[id]!.terrain?.resource === 'timber'));
});

test('П5, Г11: следующий шаг к товару — строитель у связанной клетки, инженер у дальней, исследователь у руды', () => {
  assert.equal(workerFor(seen, 'england', 'grain'), 'builder');
  assert.equal(workerFor(seen, 'england', 'timber'), 'engineer');
  assert.equal(workerFor(seen, 'england', 'iron'), 'explorer');
  assert.equal(workerFor(seen, 'england', 'cotton'), null);
});

test('П5: у строителя клетка без дороги бледная, но касание строит сразу, а строка после приказа говорит, что товар не доедет', () => {
  const far = unitHints(seen, builder).find((h) => h.far)!;
  assert.ok(far);
  const answer = unitAnswer(seen, builder, far.x, far.y)!;
  assert.ok(!answer.ask && !answer.why);
  const { order } = answer.acts[0]!;
  assert.match(warnOf(seen, order, [])!, /товар не доедет/);
  assert.equal(warnOf(seen, order, [{ power: 'england', order: 'road', x: far.x, y: far.y }]), null, 'дорогу уже ведут');
  const near = seen.board.cells[seen.board.cells[capital]!.neighbors.find((id) => !roadless(seen, 'england').has(id))!]!;
  assert.equal(warnOf(seen, { ...order, x: near.x, y: near.y }, []), null, 'дорога есть');
  assert.equal(answer.acts[0]!.order.order, 'improve');
});

test('П5–П7: привезённое за ход — суша и трюмы вместе', () => {
  const next = endTurn(party, []);
  const came = arrived(next.events, 'england');
  assert.ok((came.grain ?? 0) > 0 && (came.fish ?? 0) > 0);
  assert.deepEqual(arrived([{ type: 'transport/shipped', data: { power: 'england', byLand: { grain: 2 }, byWater: { grain: 1, wool: 3 } } }], 'england'), { grain: 3, wool: 3 });
});

test('П5, Г20: дорога инженера — со значком товара, который она свяжет; лучшая связывает и лес, и шерсть', () => {
  const roads = unitHints(seen, engineer).filter((h) => h.sign === 'road');
  assert.ok(roads.length > 1 && roads.every((h) => h.goods?.length && !h.far));
  const best = roads.find((h) => h.goods!.length === 2)!;
  assert.deepEqual([...best.goods!].sort(), ['timber', 'wool']);
});

test('П5, Г20: лес и шерсть уже возят — значок у дороги к новому товару, прочие дороги бледные', () => {
  const best = unitHints(seen, engineer).find((h) => h.goods?.length === 2)!;
  const order = unitAnswer(seen, engineer, best.x, best.y)!.acts[0]!.order;
  const next = endTurn(party, [order]);
  const now = seenOf(next);
  const unit = waiting(now, [], 'england').find((u) => u.kind === 'engineer')!;
  const roads = unitHints(now, unit).filter((h) => h.sign === 'road');
  assert.ok(roads.some((h) => h.far));
  assert.ok(roads.every((h) => h.far || (h.goods!.length && !h.goods!.some((g) => g === 'timber' || g === 'wool'))));
});

test('П5, Г20: сразу ничего не свяжет — значок товара только у шага, что ведёт к нему короче', () => {
  const from = cellAt(seen.board, 105, 19)!;
  const tos = from.neighbors.filter((id) => !seen.board.cells[id]!.terrain?.water);
  const aims = roadAims(seen, 'england', from.id, tos);
  assert.ok(tos.length > 1);
  assert.deepEqual([...aims], [[cellAt(seen.board, 106, 19)!.id, ['timber']]]);
});

/** Та же партия, но доски, чугун и железо кончились: ни дороги, ни подъёма клетки; леса на складе `timber`. */
function emptied(timber = 6, left = 0): typeof seen {
  const stock = seen.state.modules[STOCK] as StockState;
  const shelf = { ...stock.england!, lumber: left, castIron: left, timber, iron: 0 };
  return { ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [STOCK]: { ...stock, england: shelf } } } } as typeof seen;
}

test('Г20, Р1: работа есть — нехватки не показывают', () => {
  assert.deepEqual(lacks(seen, [], engineer), []);
});

test('Г20, Р1: у инженера нет досок и чугуна — доски сделать из леса в «Хозяйстве», чугун без руды купить', () => {
  const list = lacks(emptied(), [], engineer);
  assert.deepEqual(list.map((l) => [l.good, l.need, l.source, l.coming]), [['lumber', 1, 'make', false], ['castIron', 1, 'buy', false]]);
});

test('Р1: леса на доски нет — доски тоже купить', () => {
  assert.deepEqual(lacks(emptied(0), [], engineer).map((l) => l.source), ['buy', 'buy']);
});

test('Г11, Р1: строителю того же не хватает; заказанное в черновике — «будет через ход»', () => {
  const dry = emptied();
  assert.deepEqual(lacks(dry, [], builder).map((l) => l.good), ['lumber', 'castIron']);
  const draft = withDeal(dry, withCount(dry, [], 'england', { order: 'produce', of: 'lumber' }, 1), 'england', 'castIron', 1);
  const list = lacks(dry, draft, builder);
  assert.deepEqual(list.map((l) => [l.source, l.coming]), [['make', true], ['buy', true]]);
});

test('Г11, Г20, Г21, Г26: цены работ в панели — у инженера всегда дорога, порт и форт I–III (не открытое наукой — off), у строителя уровни I–IV и город, у исследователя нет', () => {
  assert.deepEqual(pricesOf(seen, engineer).map((p) => p.sign + p.label + (p.off ? '-' : '')), ['road', 'port', 'fortI', 'fortII-', 'fortIII-']);
  assert.deepEqual(pricesOf(seen, builder).map((p) => p.sign + p.label), ['improveI', 'improveII', 'improveIII', 'improveIV', 'town']);
  assert.deepEqual(pricesOf(seen, builder)[3]!.cost, { lumber: 16, castIron: 16 });
  const explorer = land.units.find((u) => u.power === 'england' && u.kind === 'explorer') as Unit;
  assert.deepEqual(pricesOf(seen, explorer), []);
});

test('Р1: склад у цен — сколько есть после приказов хода; кто даст — когда не хватает на самую дешёвую работу; рынок — словами, кнопкой тот, кто даст сырьё', () => {
  const full = stuffOf(seen, [], 'england', pricesOf(seen, builder));
  assert.deepEqual(full.map((s) => [s.good, s.have, s.source]), [['lumber', 10, null], ['castIron', 10, null]]);
  const dry = stuffOf(emptied(), [], 'england', pricesOf(emptied(), builder));
  assert.deepEqual(dry.map((s) => [s.good, s.have, s.source, !!s.market]), [['lumber', 0, 'make', false], ['castIron', 0, 'explorer', true]]);
});

test('Г11, Г20, Р1: доски и чугун на исходе, своих не прибудет — заранее, на сколько ходов хватит и кто даст', () => {
  // Строитель и инженер берут по доске и чугуну за ход: шести хватит на три хода, десяти — нет.
  const low = emptied(0, 6);
  const list = stuffOf(low, [], 'england', pricesOf(low, engineer)).filter((s) => s.turns !== undefined);
  assert.deepEqual(list.map((s) => [s.good, s.turns, s.source, !!s.market]), [['lumber', SOON, 'engineer', true], ['castIron', SOON, 'explorer', true]]);
  assert.ok(stuffOf(seen, [], 'england', pricesOf(seen, engineer)).every((s) => s.turns === undefined));
  // Доски уже делаются в «Хозяйстве» — о них не предупреждать.
  const made = withCount(emptied(6, 6), [], 'england', { order: 'produce', of: 'lumber' }, 2);
  assert.equal(stuffOf(emptied(6, 6), made, 'england', pricesOf(seen, engineer)).find((s) => s.good === 'lumber')!.turns, undefined);
});

test('Г21: на порт нет материалов — якоря не пропадают, а бледные перечёркнутые; касание даёт идти и говорит, чего нет', () => {
  const low = emptied(6, 4);
  assert.ok(unitHints(seen, engineer).some((h) => h.sign === 'port'));
  const shores = unitHints(low, engineer).filter((h) => h.sign === 'no:port');
  assert.ok(shores.length > 0 && shores.every((h) => h.far));
  assert.ok(!unitHints(low, engineer).some((h) => h.sign === 'port'));
  const answer = unitAnswer(low, engineer, shores[0]!.x, shores[0]!.y)!;
  assert.deepEqual(answer.acts.map((a) => a.sign), ['sign:move']);
  assert.equal(answer.blocked, 'port');
  assert.match(answer.why!, /^порт: не хватает: доски 5, чугун 5/);
  assert.deepEqual(answer.need!.map((l) => l.good), ['lumber', 'castIron']);
});

test('Г20, Р1: досок и чугуна нет — у инженера соседние клетки с перечёркнутой дорогой; касание не ведёт его, а говорит, чего нет и кто даст', () => {
  const dry = emptied();
  const crossed = unitHints(dry, engineer).filter((h) => h.sign === 'no:road');
  assert.ok(crossed.length > 0 && crossed.every((h) => h.far));
  const answer = unitAnswer(dry, engineer, crossed[0]!.x, crossed[0]!.y)!;
  assert.deepEqual(answer.acts, []);
  assert.equal(answer.blocked, 'sign:road');
  assert.equal(answer.why, 'не хватает: доски 1, чугун 1 — чугун купить на «Рынке»');
  assert.deepEqual(answer.need!.map((l) => [l.good, l.source]), [['lumber', 'make'], ['castIron', 'buy']]);
  assert.deepEqual(unitHints(seen, engineer).filter((h) => h.sign?.startsWith('no:')), []);
});

test('Г11: нехватка в меню у клетки — значками, словом только начало', async () => {
  const { lackHead } = await import('../src/workShort.ts');
  assert.equal(lackHead('не хватает: доски 2'), 'не хватает');
  assert.equal(lackHead('порт: не хватает: доски 2, чугун 1 — купить на «Рынке»'), 'порт — не хватает');
  assert.equal(lackHead('Форт: нужна наука. Порт: не хватает: доски 2'), null);
});
