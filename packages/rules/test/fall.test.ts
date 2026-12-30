// Падение страны: правила Э4–Э8 и Э13 свода «Армия и бой», по одному тесту на правило. Карта держав — front.ts, малых стран — lands.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyChanges, boardChanges, validate, viewFor, type Game, type GameEvent } from '../src/index.ts';
import { arm, at, built, civ, patch, pol, shelf, stocked } from './helpers.ts';
import { dip, foe, lands, said, step, ties, to, warring } from './lands.ts';
import { front, hit, post } from './front.ts';

const refuse = (reason: string) => ({ ok: false, reason });
type Posts = Parameters<typeof front>[0];
/** Три оруженосца и две кулеврины Португалии в области 1 берут столицу Франции — область 5 с фортом уровня 1. */
const squad = (power: 'portugal' | 'france', province: number): Posts => (['squires', 'squires', 'squires', 'culverin', 'culverin'] as const).map((kind) => [power, kind, province]);
const ids = (power: string): string[] => [...[1, 2, 3].map((n) => `${power}-squires-${n}`), ...[1, 2].map((n) => `${power}-culverin-${n}`)];
const SQUAD = squad('portugal', 1);
const TAKE = hit(5, ...ids('portugal'));

test('Э4: страна падает, когда её столица захвачена; падения считаются после всех боёв хода', () => {
  // Область без столицы — ещё не падение.
  const field = step(front([['portugal', 'knights', 2]]), [hit(6, 'portugal-knights-1')]);
  assert.deepEqual([said(field.events, 'politics/captured').length, said(field.events, 'politics/fallen')], [1, []]);
  // Столица Франции взята, но её кулеврина ещё бьётся и берёт область 2; после боёв и эта область ничья.
  const { game, events } = step(front([...SQUAD, ['france', 'culverin', 6]]), [TAKE, hit(2, 'france-culverin-1')]);
  assert.deepEqual(said(events, 'politics/captured'), [{ power: 'portugal', from: 'france', province: 5 }, { power: 'france', from: 'portugal', province: 2 }]);
  assert.deepEqual(said(events, 'politics/fallen'), [{ country: 'france', power: 'portugal', provinces: [2, 6, 7] }]);
  assert.deepEqual(pol(game).owners, { 1: 'portugal', 3: 'spain', 4: 'spain', 5: 'portugal' });
  // Один раз: на следующий ход о падении уже не говорят.
  assert.deepEqual(said(step(game).events, 'politics/fallen'), []);
  // Взяли столицы друг у друга — пали обе.
  const both = step(front([...SQUAD, ...squad('france', 5)]), [TAKE, hit(1, ...ids('france'))]);
  assert.deepEqual(said(both.events, 'politics/fallen').map((f) => [f.country, f.power]), [['portugal', 'france'], ['france', 'portugal']]);
  assert.deepEqual(pol(both.game).owners, { 3: 'spain', 4: 'spain' });
  // Малая страна падает так же.
  const bern = step(warring(post(lands(), [['portugal', 'knights', 1]]), ['portugal', 'bern']), [hit(4, 'portugal-knights-1')]);
  assert.deepEqual(said(bern.events, 'politics/fallen'), [{ country: 'bern', power: 'portugal', provinces: [5] }]);
});

test('Э5: столица остаётся у победителя обычным городом с портом, остальные области ничьи, с тем, что на них стоит', () => {
  const start = built(front(SQUAD), { levels: [[4, 3, 2]], roads: [[3, 3, 4, 3]], ports: [[4, 3]] });
  const { game, events } = step(start, [TAKE]);
  assert.equal(said(events, 'politics/fallen').length, 1);
  assert.deepEqual(pol(game).owners, { 1: 'portugal', 2: 'portugal', 3: 'spain', 4: 'spain', 5: 'portugal' });
  assert.deepEqual([civ(game).levels, civ(game).roads], [civ(start).levels, civ(start).roads]);
  assert.deepEqual(civ(game).ports, [at(game, 0, 3), at(game, 4, 3)]);
  const [before, after] = [viewFor(start, 'spain'), viewFor(game, 'spain')];
  assert.deepEqual([before, after].map((b) => b.towns.find((t) => t.name === 'F')!.type), ['capital', 'town']);
  assert.deepEqual([before, after].map((b) => b.ports.length), [1, 2]);
  assert.deepEqual(applyChanges(before, boardChanges(before, after)), after);
  // Обычный город: второго порта не поставить, а улучшать можно — мешает только наука.
  const stand = (kind: string): Game => patch(game, 'civilians', { ...civ(game), units: civ(game).units.map((u) => (u.id === `portugal-${kind}-1` ? { ...u, cell: at(game, 0, 3) } : u)) });
  assert.deepEqual(validate(stand('engineer'), { power: 'portugal', order: 'port', unit: 'portugal-engineer-1' }), refuse('порт уже есть'));
  assert.deepEqual(validate(stand('builder'), { power: 'portugal', order: 'town', unit: 'portugal-builder-1' }), refuse('нужна наука'));
  // Ничью область берут без войны (Э9).
  assert.equal(validate(warring(game), hit(6, 'portugal-squires-3')).ok, true);
});

test('Э6: полки павшей страны остаются гарнизоном в её ничьих областях и не едят; гражданские исчезают, войны и предложения мира кончаются', () => {
  const start = front([...SQUAD, ['france', 'levies', 7], ['france', 'knights', 6], ['spain', 'levies', 4]]);
  // Рыцари Франции в этот же ход берут область 2 и остаются там.
  const { game, events } = step(start, [TAKE, hit(2, 'france-knights-1'), foe('portugal', 'peace', 'france'), foe('france', 'peace', 'spain'), foe('spain', 'peace')]);
  assert.deepEqual(arm(game).map((r) => [r.owner, r.province]), [...SQUAD.map(() => ['portugal', 5]), ['france', 7], ['france', 2], ['spain', 4]]);
  assert.deepEqual([pol(game).owners[7], pol(game).owners[2]], [undefined, undefined]);
  // Едой гарнизон не занят, от голода не гибнет и не лечится.
  const garrison = (from: Game) => arm(from).filter((r) => r.owner === 'france');
  const hungry = stocked(game, { france: { grain: 0, fish: 0 } });
  const later = step(step(hungry).game);
  assert.deepEqual([garrison(later.game), said(later.events, 'army/fed').filter((f) => f.power === 'france')], [garrison(game), []]);
  assert.ok(civ(start).units.some((u) => u.power === 'france') && !civ(game).units.some((u) => u.power === 'france'));
  assert.deepEqual([dip(game).wars, dip(game).offers], [[['portugal', 'spain']], [['portugal', 'spain']]]);
  assert.equal(said(events, 'civilians/died').length, 3);
});

test('Э7: павшая держава не играет: приказам отказ, нет сделок, производства, еды, науки и процентов, склад замер', () => {
  // У Франции долг, сырьё, планы производства, торговли и науки и полк в очереди на наём.
  const plans = [
    { power: 'france', order: 'produce', plan: { lumber: 2 } },
    { power: 'france', order: 'trade', bids: { coal: 1 }, offers: { cloth: 1 } },
    { power: 'france', order: 'research', plan: { sawMill: 20 } },
  ];
  const rich = stocked(front(SQUAD), { france: { timber: 20, cloth: 9, money: 900 }, spain: { money: 900 } });
  const busy = step(rich, plans).game;
  const enlist = { power: 'france', order: 'enlist', kind: 'levies', count: 1 };
  const owing = stocked(busy, { france: { money: -100, limit: 500 } });
  const { game, events } = step(owing, [TAKE, enlist]);
  const about = (list: readonly GameEvent[], type: string): any[] => said(list, type).filter((d) => [d.power, d.seller, d.buyer].includes('france'));
  // В ход падения сделки и заявки фазы 0 уже прошли, остального нет.
  assert.deepEqual(said(events, 'army/orderDropped'), [{ order: enlist, reason: 'держава пала' }]);
  const LATER = ['transport/shipped', 'industry/produced', 'industry/fed', 'credit/interest'];
  for (const type of LATER) assert.deepEqual([type, about(step(owing).events, type).length, about(events, type).length], [type, 1, 0]);
  assert.deepEqual(events.filter((e) => e.type.startsWith('technology/')), []);

  // Дальше её нет ни в чём, хотя планы записаны; обычные события остаются у других держав.
  const trading = [{ power: 'spain', order: 'trade', bids: { cloth: 1 }, offers: {} }];
  const next = step(game, trading);
  assert.deepEqual(next.events.filter((e) => JSON.stringify(e).includes('france')), []);
  assert.deepEqual(next.events.filter((e) => e.type === 'industry/fed').length, 2);
  for (const part of ['stock', 'industry', 'credit', 'technology'] as const) {
    const of = (from: Game): unknown => { const state = from.state.modules[part] as any; return (state.workers ?? state).france; };
    assert.deepEqual(of(next.game), of(game), part);
  }
  // Приказы отклоняют все модули, войну ей не объявить.
  const all = [...plans, enlist, hit(2, 'france-levies-1'), { power: 'france', order: 'hire', kind: 'builder' }, { power: 'france', order: 'holds', split: null }, foe('spain', 'war', 'france')];
  for (const order of all) assert.deepEqual(validate(game, order), refuse('держава пала'), order.order);
  assert.deepEqual(validate(warring(game), foe('france')), refuse('нет такой страны'));
});

test('Э8: павшая малая страна уходит с торгов и из дипломатии, как присоединённая', () => {
  const modules = { trade: { minors: [{ id: 'bern', buys: { cloth: 3 } }, { id: 'alba', buys: { cloth: 1 } }] } };
  const open = { portugal: { alba: 'consulate' }, spain: { bern: 'embassy' } } as const;
  const start = ties(warring(post(lands(modules), [['portugal', 'knights', 1]]), ['portugal', 'bern']), { missions: open, relations: { portugal: { alba: 9, bern: 0 }, spain: { alba: 3, bern: 40 } }, aid: { spain: { bern: 300 } } });
  const { game, events } = step(start, [hit(4, 'portugal-knights-1')]);
  assert.deepEqual(dip(game), { relations: { portugal: { alba: 4 }, spain: { alba: 3 } }, missions: { portugal: { alba: 'consulate' }, spain: {} }, aid: { portugal: {}, spain: {} }, wars: [], offers: [], pacts: [], standing: { 'portugal|spain': -5 }, alliances: [], proposals: [], calls: [], pleas: [], unions: [] });
  assert.deepEqual(said(events, 'diplomacy/relation'), [{ power: 'portugal', minor: 'alba', from: 9, to: 4 }]);
  for (const order of [to('bern', 'consulate', 'spain'), to('bern', 'join', 'spain')]) assert.deepEqual(validate(game, order), refuse('нет такой малой страны на карте'));
  assert.deepEqual(validate(game, foe('bern')), refuse('нет такой страны'));
  // Ткань теперь берёт одна Альба.
  const sell = { power: 'spain', order: 'trade', offers: { cloth: 4 } };
  const buyers = (from: Game): string[] => said(step(from, [sell]).events, 'trade/deal').map((d) => d.buyer);
  assert.deepEqual([buyers(start), buyers(game)], [['bern', 'alba'], ['alba']]);
  // Консульство, заказанное в ход падения, не открывают.
  const shut = ties(start, { missions: { portugal: {}, spain: {} } });
  const order = to('bern', 'consulate', 'spain');
  assert.deepEqual(said(step(shut, [hit(4, 'portugal-knights-1'), order]).events, 'diplomacy/orderDropped'), [{ order, reason: 'страна пала в этот ход' }]);
});

test('Э13: захватчик столицы державы получает половину её казны, вниз до доллара; долг не переходит, за обычную область и малую страну добычи нет', () => {
  const taken = (money: number, posts: Posts = SQUAD, orders = [TAKE]) => {
    const start = stocked(front(posts), { france: { money, limit: 900 }, portugal: { money: 220, limit: 900 }, spain: { money: 100 } });
    const { game, events } = step(start, orders);
    return { left: ['portugal', 'france', 'spain'].map((p) => shelf(game, p).money), plunder: said(events, 'stock/plundered') };
  };
  // $901: $450 захватчику, $451 остаётся; вместе денег столько же, сколько было.
  const { left, plunder } = taken(901);
  assert.deepEqual(plunder, [{ power: 'portugal', from: 'france', money: 450 }]);
  assert.deepEqual(left, [420, 451, 100]);
  for (const money of [-200, 0, 1]) assert.deepEqual([taken(money).plunder, taken(money).left[1]], [[], money]);
  // Обычная область.
  assert.deepEqual(taken(901, [['portugal', 'knights', 2]], [hit(6, 'portugal-knights-1')]).plunder, []);
  // Взяли столицы друг у друга: пали обе, казны замерли.
  const both = taken(901, [...SQUAD, ...squad('france', 5)], [TAKE, hit(1, ...ids('france'))]);
  assert.deepEqual([both.plunder, both.left], [[], [-30, 651, 100]]);
  const bern = step(warring(post(lands(), [['portugal', 'knights', 1]]), ['portugal', 'bern']), [hit(4, 'portugal-knights-1')]);
  assert.deepEqual([said(bern.events, 'politics/fallen').length, said(bern.events, 'stock/plundered')], [1, []]);
});
