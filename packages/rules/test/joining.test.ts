// Присоединение малых стран: правила А10–А16 свода «Дипломатия», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, createGame, loadGame, resolveTurn, saveGame, validate, viewFor, type Game } from '../src/index.ts';
import { ownerOf } from '../src/modules/politics/api.ts';
import type { Booking, Shipment } from '../src/modules/transport/api.ts';
import { PORTUGAL, at, cells, civ, deal, patch, pol, shelf } from './helpers.ts';
import { aid, dip, lands, said, step, ties, to } from './lands.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const EMBASSIES = { portugal: { alba: 'embassy', bern: 'embassy' }, spain: { alba: 'embassy' } } as const;
/** Посольства стоят; отношения Португалии и Испании с Альбой, Португалии с Берном. */
const friends = (portugal: number, spain = 0, bern = 0, modules: Record<string, unknown> = {}): Game =>
  ties(lands(modules), { missions: EMBASSIES, relations: { portugal: { alba: portugal, bern }, spain: { alba: spain, bern: 0 } } });
const join = to('alba', 'join');

test('А10: зовёт держава с посольством и отношениями не ниже 100; приглашение бесплатное', () => {
  assert.deepEqual(validate(friends(99), join), refuse('отношения 99, а нужно 100'));
  assert.equal(validate(friends(100), join).ok, true);
  const consulate = ties(friends(100), { missions: { portugal: { alba: 'consulate' } } });
  assert.deepEqual(validate(consulate, join), refuse('нет посольства'));
  assert.deepEqual(validate(friends(100), to('saxony', 'join')), refuse('нет такой малой страны на карте'));
  const { game, events } = step(friends(100), [join, join]);
  assert.deepEqual(said(events, 'diplomacy/joined'), [{ power: 'portugal', minor: 'alba' }]);
  assert.deepEqual(said(events, 'diplomacy/orderDropped').map((d) => d.reason), ['такой приказ уже отдан']);
  assert.equal(shelf(game).money, shelf(step(friends(100)).game).money);
});

test('А11: страна соглашается, только если отношения лучше, чем с любой другой державой; равные — отказ', () => {
  assert.equal(validate(friends(104, 103), join).ok, true);
  assert.deepEqual(validate(friends(104, 104), join), refuse('у spain отношения не хуже'));
  assert.deepEqual(validate(friends(104, 104), to('alba', 'join', 'spain')), refuse('у portugal отношения не хуже'));
  assert.deepEqual(validate(friends(104, 105), join), refuse('у spain отношения не хуже'));
});

test('А12: отношения — на начало хода: принятый приказ исполняется, двум державам одна страна не достаётся', () => {
  // Подарок Испании в этот же ход ничего не меняет.
  const { game, events } = resolveTurn(friends(104, 103), [aid({ alba: 3000 }, 'spain'), to('alba', 'join', 'spain'), join]);
  assert.deepEqual(said(events, 'engine/orderRejected').map((d) => [d.order.power, d.reason]), [['spain', 'у portugal отношения не хуже']]);
  assert.deepEqual(said(events, 'diplomacy/joined'), [{ power: 'portugal', minor: 'alba' }]);
  assert.equal(pol(game).owners[2], 'portugal');
  // Сделки и подарки этого хода до порога не дотягивают: приказ проверен раньше.
  assert.equal(said(resolveTurn(friends(99), [aid({ alba: 3000 }), join]).events, 'diplomacy/joined').length, 0);
});

test('А13: страна исчезает: области, города, уровни клеток и порты у державы, столица — обычный город с портом', () => {
  // Альбе отдан Лиссабон — город-столица на сетке; Испания у Алекса.
  const modules = { politics: { powers: { spain: { provinces: [3], capital: [9, 4] } }, minors: { alba: { provinces: [1, 2, 4, 5] } } }, technology: { known: ['nationalBureaucracy'] } };
  const start = ties(createGame(PORTUGAL, { powers: ['spain'], modules }, 1), { missions: { spain: { alba: 'embassy' } }, relations: { spain: { alba: 100 } } });
  const { game, events } = step(start, [to('alba', 'join', 'spain')]);
  assert.deepEqual(said(events, 'politics/annexed'), [{ power: 'spain', minor: 'alba', provinces: [1, 2, 4, 5] }]);
  assert.deepEqual(pol(game), { owners: { 1: 'spain', 2: 'spain', 3: 'spain', 4: 'spain', 5: 'spain' }, capitals: { spain: at(game, 9, 4) }, colonies: {}, winner: null });
  assert.deepEqual(dip(game), { relations: { spain: {} }, missions: { spain: {} }, aid: { spain: {} }, wars: [], offers: [], pacts: [], standing: {}, alliances: [], proposals: [], calls: [], pleas: [], unions: [] });
  assert.deepEqual([civ(game).levels, civ(game).ports], [civ(start).levels, cells(game, [5, 1], [4, 4])]);

  // Порт бывшей столицы был скрыт, теперь виден, и рисуется она как город; разницу снимков мир получает операциями.
  const [before, after] = [viewFor(start, 'spain'), viewFor(game, 'spain')];
  const lisbon = (board: typeof after) => board.towns.find((t) => t.name === 'Lisbon')!.type;
  assert.deepEqual([lisbon(before), before.ports], ['capital', [{ x: 5, y: 1 }]]);
  assert.deepEqual([lisbon(after), after.ports], ['town', [{ x: 5, y: 1 }, { x: 4, y: 4 }]]);
  assert.deepEqual(applyChanges(before, boardChanges(before, after)), after);

  // Обычный город: второй порт не поставить, а улучшить можно: порт связывает его со столицей по воде.
  const stand = (kind: string): Game => patch(game, 'civilians', { ...civ(game), units: civ(game).units.map((u) => (u.kind === kind ? { ...u, cell: at(game, 4, 4) } : u)) });
  assert.deepEqual(validate(stand('engineer'), { power: 'spain', order: 'port', unit: 'spain-engineer-1' }), refuse('порт уже есть'));
  assert.deepEqual(validate(stand('builder'), { power: 'spain', order: 'town', unit: 'spain-builder-1' }), { ok: true });
});

test('порядок хода: области, взятые в этот ход, сразу считаются для победы', () => {
  const { game, events } = step(friends(110, 0, 100), [to('bern', 'join')]);
  assert.deepEqual(said(events, 'politics/won'), [{ power: 'portugal', provinces: 3, needed: 3 }]);
  assert.equal(pol(game).winner, 'portugal');
  // Партия идёт дальше: присоединять можно и после победы, второй раз её не объявляют (Я3).
  const next = step(game, [join]);
  assert.equal(pol(next.game).owners[2], 'portugal');
  assert.deepEqual(said(next.events, 'politics/won'), []);
});

test('А14: с того же хода страна не торгует, приказов о ней нет, деньги на неё не списываются', () => {
  const trade = { trade: { minors: [{ id: 'alba', buys: { cloth: 3 } }, { id: 'bern', buys: { lumber: 1 } }] } };
  const bare = ties(friends(100, 0, 0, trade), { missions: { spain: {} }, aid: { portugal: { alba: 300 } } });
  const consulate = to('alba', 'consulate', 'spain');
  const orders = [deal('portugal', { timber: 2 }, { cloth: 2, lumber: 1 }), join, consulate];
  const { game, events } = step(bare, orders);
  assert.deepEqual(said(events, 'trade/deal').map((d) => [d.seller, d.buyer]), [['portugal', 'bern']]);
  assert.deepEqual(said(events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:')), []);
  assert.deepEqual(said(events, 'diplomacy/orderDropped'), [{ order: consulate, reason: 'страна присоединилась в этот ход' }]);
  assert.deepEqual(said(events, 'diplomacy/opened'), []);
  // План помощи другой державы тоже не оплачен и дальше без этой страны.
  const rival = step(ties(friends(100, 50), { aid: { spain: { alba: 3000 } } }), [join]);
  assert.deepEqual(said(rival.events, 'stock/spent').filter((c) => c.id.startsWith('diplomacy:')), []);
  assert.deepEqual(dip(rival.game).aid.spain, {});
  for (const order of [consulate, to('alba', 'embassy'), join, aid({ alba: 100 })]) assert.deepEqual(validate(game, order), refuse('нет такой малой страны на карте'));
  assert.deepEqual(said(step(game, [deal('portugal', { timber: 2 }, { cloth: 2 })]).events, 'trade/deal'), []);
});

test('А15: присоединённая земля возит груз новой державе со следующего хода', () => {
  const of = (events: readonly unknown[]) => ({
    booked: said(events as never, 'transport/booked').find((d) => d.power === 'portugal') as Booking,
    shipped: said(events as never, 'transport/shipped').find((d) => d.power === 'portugal') as Shipment,
  });
  const first = step(friends(100), [join]);
  assert.deepEqual([of(first.events).booked.holds, of(first.events).shipped.byWater], [0, {}]);
  assert.ok(ownerOf(first.game.board, pol(first.game), at(first.game, 5, 1)) === 'portugal');
  const next = step(first.game);
  const { booked, shipped } = of(next.events);
  assert.equal(shipped.byWater.timber, 2);
  assert.ok(booked.holds > 2);
  assert.deepEqual(booked.shipment, shipped);
});

test('А16: за каждую присоединённую область отношения со всеми оставшимися странами падают на 5, не ниже нуля', () => {
  // В Берне две области.
  const { game, events } = step(friends(20, 30, 100), [to('bern', 'join')]);
  assert.deepEqual(dip(game).relations, { portugal: { alba: 10 }, spain: { alba: 30 } });
  assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 20, to: 10 }]);
  assert.equal(dip(step(friends(4, 0, 100), [to('bern', 'join')]).game).relations.portugal!.alba, 0);
  // Сначала прибавки хода, потом штраф: 4 + 7 − 10.
  assert.equal(dip(step(friends(4, 0, 100), [aid({ alba: 3000 }), to('bern', 'join')]).game).relations.portugal!.alba, 1);
});

test('присоединение: партия через сохранение после каждого хода совпадает точь-в-точь', () => {
  const script = [[aid({ bern: 300 }), join], [deal('portugal', { timber: 1 })], [to('bern', 'join')], []];
  const play = (pass: (game: Game) => Game) => script.reduce((game, orders) => pass(step(game, orders).game), friends(100, 99, 103));
  assert.equal(saveGame(play((g) => loadGame(saveGame(g)))), saveGame(play((g) => g)));
});
