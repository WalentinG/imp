import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent, Order } from '@imp/rules';
import { capitalOf, provincesToWin, type PoliticsState } from '@imp/rules/modules/politics';
import { civilians } from '../src/cellInfo.ts';
import { check, seenOf } from '../src/draft.ts';
import { endingOf } from '../src/ending.ts';
import { orderText } from '../src/orderWords.ts';
import { begin, endTurn, loadParty, politics, saveParty, type Party } from '../src/party.ts';
import { SIGNS } from '../src/countryParts.ts';
import { ART } from '../src/economyArt.ts';
import { ICONS } from '../src/icons.ts';
import { readSign } from '../src/reportSigns.ts';
import { grouped } from '../src/newsWords.ts';
import { report, type Line } from '../src/turnReport.ts';
import { TECH_IDS } from '@imp/rules/content';
import { aimed } from '../src/unitOrders.ts';
import { provinceName } from '../src/places.ts';
import { findWorld } from './world.ts';

const start = (): Party => {
  const found = findWorld(1);
  return begin(found, found.made.options.powers[0]!);
};
/** Знак строки есть и рисуется: иконка с листа, действие «Стран», наука, раздел картинок или флаг. */
const drawn = ({ sign }: Line): boolean => {
  if (!sign) return false;
  const { kind, name, group } = readSign(sign);
  if (kind === 'icon') return (ICONS as readonly string[]).includes(name);
  if (kind === 'deed') return (SIGNS as readonly string[]).includes(name);
  if (kind === 'tech') return (TECH_IDS as readonly string[]).includes(name);
  if (kind === 'fig') return !!group && group in ART && !!name;
  return !!name;
};
/** Новость листа «Торговля»: строки с товарами показаны в «Сделали». */
const isNews = (line: Line): boolean => line.rank === 1 && !line.bad && !line.goods;
const isShort = ({ brief }: Line): boolean => !!brief && brief.what.length > 0 && brief.what.length <= 24 && (brief.about ?? '').length <= 40;
const texts = (party: Party): string[] => report(party).lines.map((line) => line.text);
const withEvents = (party: Party, ...events: GameEvent[]): Party => ({ ...party, events });
/** Партия, где область за областью отдана державе: так тест доводит её до победы или падения. */
const owned = (party: Party, owners: PoliticsState['owners']): Party => {
  const { game } = party;
  const state = { ...politics(game), owners: { ...politics(game).owners, ...owners } };
  return { ...party, game: { ...game, state: { ...game.state, modules: { ...game.state.modules, politics: state } } } };
};
/** Столько областей, сколько нужно для победы, — у державы `power`. */
const nearWin = (party: Party, power: string): Party => {
  const mine = party.game.board.cells[capitalOf(politics(party.game), party.me)]!.province;
  const all = Object.keys(politics(party.game).owners).map(Number).filter((p) => power === party.me || p !== mine);
  return owned(party, Object.fromEntries(all.slice(0, provincesToWin(party.game.board, party.game.state.settings)).map((p) => [p, power])));
};

test('Часть 10: приказ, отклонённый проверкой, виден в итоге с причиной', () => {
  const party = start();
  const order: Order = { power: party.me, order: 'war', to: party.me };
  const verdict = check(seenOf(party), order);
  assert.ok(!verdict.ok);
  const [line] = report(endTurn(party, [order])).lines;
  assert.equal(line!.rank, 0);
  assert.ok(line!.bad);
  assert.match(line!.text, /^Отказ: объявить войну: Англия — /);
  assert.ok(line!.text.endsWith(verdict.reason.replace(party.me, 'Англия')), line!.text);
});

test('Часть 10: второй свой строитель, посланный на ту же работу, виден в итоге с причиной', () => {
  const first = start();
  const { modules } = first.game.state;
  const land = civilians(first.game);
  const a = land.units.find((u) => u.power === first.me && u.kind === 'builder')!;
  const b = { ...a, id: `${first.me}-builder-9` };
  const party = { ...first, game: { ...first.game, state: { ...first.game.state, modules: { ...modules, civilians: { ...land, units: [...land.units, b] } } } } };
  const seen = seenOf(party);
  const cell = seen.board.cells.find((c) => c.id !== a.cell && check(seen, aimed(a, 'improve', c.x, c.y)).ok)!;
  const orders = [a, b].map((u) => aimed(u, 'improve', cell.x, cell.y));
  const after = endTurn(party, orders);
  const refused = texts(after).filter((text) => text.startsWith('Отказ'));
  assert.equal(refused.length, 1);
  assert.ok(refused[0]!.endsWith(' — здесь уже работает другой отряд'), refused[0]);
  assert.deepEqual(report(after).lines.find((l) => l.text === refused[0])!.cell, { x: cell.x, y: cell.y }, 'отказ ведёт на клетку');
  assert.equal(civilians(seenOf(after)).units.filter((u) => u.cell === cell.id).length, 1);
});

test('Часть 10: отказ склада виден, если о нём не скажет orderDropped; чужие отказы не видны', () => {
  const party = start();
  const { me } = party;
  const cost = { lumber: 2 };
  const seen = texts(withEvents(party,
    { type: 'stock/refused', data: { id: `industry:produce:${me}:paper`, power: me, cost, reason: 'не хватило материалов' } },
    { type: 'stock/refused', data: { id: `technology:${me}:bayonet`, power: me, cost: { money: 40 }, reason: 'не хватило материалов' } },
    { type: 'stock/refused', data: { id: `civilians:${me}-engineer-1`, power: me, cost, reason: 'не хватило материалов' } },
    { type: 'civilians/orderDropped', data: { order: { power: me, order: 'port', unit: `${me}-engineer-1` }, reason: 'не хватило материалов' } },
    { type: 'stock/refused', data: { id: 'industry:produce:france:paper', power: 'france', cost, reason: 'не хватило материалов' } },
    { type: 'army/orderDropped', data: { order: { power: 'france', order: 'attack', to: 3 }, reason: 'полку уже отдан приказ' } },
    { type: 'diplomacy/orderDropped', data: { order: { power: me, order: 'peace', to: 'spain' }, reason: 'войны с spain нет' } },
  ));
  assert.deepEqual(seen, [
    'Склад отказал: производство — бумага — не хватило материалов (нужно: доски 2)',
    'Склад отказал: наука — Штык — не хватило материалов (нужно: деньги 40)',
    'Отказ: инженер, порт, Лондон — не хватило материалов',
    'Отказ: мир: Испания — войны с Испания нет',
  ]);
});

test('Часть 10: сперва важное, потом построенное, открытое, привезённое, проданное; чужое тайное не показано', () => {
  const party = start();
  const { me } = party;
  const lines = report(withEvents(party,
    { type: 'trade/deal', data: { seller: me, buyer: 'spain', good: 'cloth', count: 2, price: 250 } },
    { type: 'trade/deal', data: { seller: 'france', buyer: 'spain', good: 'cloth', count: 2, price: 250 } },
    { type: 'transport/shipped', data: { power: me, byLand: { grain: 2 }, byWater: { grain: 1, fish: 1 }, lost: { timber: 1 }, holdsUsed: 1 } },
    { type: 'technology/learned', data: { power: me, tech: 'bayonet' } },
    { type: 'technology/learned', data: { power: 'france', tech: 'bayonet' } },
    { type: 'civilians/improved', data: { power: me, cell: 0, level: 1 } },
    { type: 'army/captured', data: { power: 'france', from: 'spain', province: 7 } },
    { type: 'politics/captured', data: { power: 'france', from: 'spain', province: 7 } },
    { type: 'diplomacy/war', data: { power: 'france', to: me, reason: 'own' } },
    { type: 'diplomacy/peaceOffered', data: { power: 'france', to: me } },
  )).lines;
  assert.deepEqual(lines.map((l) => [l.rank, l.text]), [
    [0, 'Область Бордо взята: Франция; прежний владелец — Испания'],
    [0, 'Война: Франция объявила вам войну'],
    [0, 'Франция предлагает мир. Согласие — ваш приказ «мир» на экране «Страны»'],
    [1, 'Клетка улучшена до уровня 1'],
    [2, 'Открыта наука: Штык'],
    [3, 'Привезено: зерно 3, рыба 1; не вывезено: древесина 1'],
    [4, 'Продано: ткань × 2 по 250 — покупатель Испания'],
  ]);
  assert.ok(lines.every(drawn), 'у каждой строки свой знак');
  assert.deepEqual(lines.map((l) => l.sign), ['flag:france', 'deed:war', 'deed:peace', 'fig:units/builder', 'tech:bayonet', 'ship:merchant', 'cloth']);
  assert.deepEqual(lines[3]!.cell, { x: party.game.board.cells[0]!.x, y: party.game.board.cells[0]!.y });
  assert.equal(lines[4]!.tab, 'Наука');
  const town = party.game.board.towns.find((t) => t.province === 7)!;
  assert.deepEqual(lines[0]!.cell, { x: party.game.board.cells[town.cell]!.x, y: party.game.board.cells[town.cell]!.y });
});

test('Часть 10: привезённое и произведённое — товарами числом; с потерей — словами', () => {
  const party = start();
  const { me } = party;
  const lines = report(withEvents(party,
    { type: 'transport/shipped', data: { power: me, byLand: { grain: 2 }, byWater: { grain: 1, fish: 1 }, lost: {}, holdsUsed: 1 } },
    { type: 'industry/produced', data: { power: me, goods: { cloth: 4, lumber: 2 } } },
  )).lines;
  assert.deepEqual(lines.map((l) => [l.text, l.goods]), [
    ['Произведено: ткань 4, доски 2', { cloth: 4, lumber: 2 }],
    ['Привезено: зерно 3, рыба 1', { grain: 3, fish: 1 }],
  ]);
});

test('Часть 11: сделки по товару — одной строкой, урезанный план — на рынке, а не в важном', () => {
  const party = start();
  const { me } = party;
  const lines = report(withEvents(party,
    { type: 'trade/cut', data: { power: me, side: 'offer', good: 'lumber', planned: 4, count: 2, reason: 'market' } },
    { type: 'trade/deal', data: { seller: me, buyer: 'alba', good: 'lumber', count: 1, price: 250 } },
    { type: 'trade/deal', data: { seller: me, buyer: 'bern', good: 'lumber', count: 1, price: 250 } },
  )).lines;
  assert.deepEqual(lines.map((l) => [l.rank, l.text]), [
    [4, 'Продажа урезана: доски — 2 из 4, не нашлось встречной заявки'],
    [4, 'Продано: доски × 2 по 250 — покупатели Шотландия, Берн'],
  ]);
});

test('Часть 11: мир заключён этим ходом — согласия на него итог уже не просит', () => {
  const party = start();
  const { me } = party;
  const said = texts(withEvents(party,
    { type: 'diplomacy/peaceOffered', data: { power: 'france', to: me } },
    { type: 'diplomacy/peaceOffered', data: { power: 'spain', to: me } },
    { type: 'diplomacy/peace', data: { power: 'france', to: me } },
  ));
  assert.deepEqual(said, ['Испания предлагает мир. Согласие — ваш приказ «мир» на экране «Страны»', 'Мир: Франция — Англия']);
});

test('Часть 11: приказ обучения назван по плану движка, область — по городу', () => {
  const seen = seenOf(start());
  assert.equal(orderText(seen, { power: 'england', order: 'train', plan: { apprentice: 2, journeyman: 1 } }), 'обучить: ученик × 2, подмастерье');
  assert.equal(orderText(seen, { power: 'england', order: 'march', regiments: [], to: 7 }), 'поход в область Бордо');
});

test('Часть 10: победа показана', () => {
  const party = endTurn(nearWin(start(), start().me));
  assert.equal(politics(party.game).winner, party.me);
  assert.equal(endingOf(party)!.kind, 'won');
  assert.match(report(party).ending!.text, /^Победа! У вас областей \d+ из \d+ нужных\.$/);
  assert.ok(texts(party).some((text) => text.startsWith('Победа: Англия')));
});

test('Часть 10: чужая победа показана', () => {
  const party = endTurn(nearWin(start(), 'france'));
  assert.equal(politics(party.game).winner, 'france');
  assert.deepEqual(report(party).ending!.kind, 'lost');
  assert.match(report(party).ending!.text, /^Победила Франция: областей \d+ из \d+ нужных\. Партия окончена\.$/);
  assert.ok(texts(party).some((text) => text.startsWith('Победа: Франция')));
});

test('Часть 10: падение показано — с тем, кто взял столицу, и без событий, после загрузки', () => {
  const first = start();
  const capital = first.game.board.cells[capitalOf(politics(first.game), first.me)]!.province;
  const fallen = owned(first, { [capital]: 'france' });
  const party = withEvents(fallen, { type: 'politics/fallen', data: { country: first.me, power: 'france', provinces: [] } });
  assert.deepEqual(report(party).ending, { kind: 'fallen', text: 'Ваша держава пала: столицу взяла Франция. Партия окончена.' });
  assert.deepEqual(texts(party), ['Пала страна: Англия; столицу взяла Франция']);
  assert.deepEqual(endingOf(loadParty(saveParty(fallen))), { kind: 'fallen', text: 'Ваша держава пала. Партия окончена.' });
  const united = withEvents(fallen, { type: 'politics/annexed', data: { power: 'france', minor: first.me, provinces: [capital], union: true } });
  assert.equal(endingOf(united)!.kind, 'united');
});

test('Часть 10: партия идёт — конца нет; за 30 ходов каждый свой отказ в итоге, строки без кодов', () => {
  let party = start();
  assert.equal(endingOf(party), null);
  for (let turn = 0; turn < 30; turn++) {
    party = endTurn(party);
    const lines = texts(party);
    const mine = party.events.filter((e) => /\/order(Rejected|Dropped)$/.test(e.type) && (e.data as { order: Order }).order.power === party.me);
    assert.equal(lines.filter((text) => text.startsWith('Отказ')).length, mine.length);
    for (const text of lines) assert.doesNotMatch(text, /undefined|NaN|\[object/);
    for (const line of report(party).lines) assert.ok(drawn(line), `${line.sign} — ${line.text}`);
    for (const line of report(party).lines) if (isNews(line)) assert.ok(isShort(line), line.text);
  }
});

test('Лист «Торговля»: у каждой новости короткая подпись — что и где; одинаковые — одной строкой с числом', () => {
  const party = start();
  const { me, game } = party;
  const seen = seenOf(party);
  const home = capitalOf(politics(game), me);
  const other = seen.board.towns.find((t) => t.province !== game.board.cells[home]!.province && politics(game).owners[t.province] === me)!;
  const crop = seen.board.cells.find((c) => c.terrain?.resource === 'grain')!;
  const own = (type: string, data: object): GameEvent => ({ type, data: { power: me, ...data } });
  const lines = report(withEvents(party,
    own('civilians/roadBuilt', { from: home, to: 0 }),
    own('civilians/roadBuilt', { from: other.cell, to: 0 }),
    own('civilians/surveyed', { cell: home, found: null }),
    own('civilians/surveyed', { cell: home, found: null }),
    own('civilians/surveyed', { cell: home, found: 'iron' }),
    own('civilians/improved', { cell: crop.id, level: 1 }),
    own('civilians/portBuilt', { cell: home }),
    own('civilians/railBuilt', { from: home, to: home }),
    own('civilians/townUpgraded', { cell: home }),
    own('civilians/disbanded', { unit: 'england-engineer-1' }),
    own('civilians/fortBuilt', { cell: home, level: 2 }),
    own('civilians/bought', { cell: home, price: 100 }),
    own('civilians/hired', { kind: 'builder', cell: home }),
    own('army/enlisted', { kind: 'pikemen' }),
    own('navy/built', { kind: 'indiaman' }),
    own('army/disbanded', { regiment: `${me}-arquebusiers-1` }),
    own('navy/disbanded', { ship: `${me}-carrack-1` }),
    own('industry/recruited', { count: 2 }),
    own('industry/trained', { level: 'journeyman', count: 3 }),
  )).lines;
  assert.equal(lines.length, 19);
  for (const line of lines) assert.ok(isNews(line) && isShort(line) && drawn(line), line.text);
  const said = grouped(lines).map(({ what, about, n }) => [what, about, n]);
  assert.deepEqual(said.filter(([what]) => !String(what).startsWith('Улучшено')), [
    ['Дорога построена', `Лондон; ${provinceName(seen, me, other.province)}`, 2],
    ['Разведка: руды нет', 'Лондон', 2],
    ['Найдено: железо', 'Лондон', 1],
    ['Порт построен', 'Лондон', 1],
    ['Рельсы проложены', 'Лондон', 1],
    ['Город улучшен', 'Лондон', 1],
    ['Отряд распущен', 'инженер', 1],
    ['Форт построен', 'уровень 2, Лондон', 1],
    ['Земля куплена', 'Лондон', 1],
    ['Нанят строитель', '', 1],
    ['Новый полк', 'пикинёры', 1],
    ['Новый корабль', 'ост-индский корабль', 1],
    ['Полк распущен', 'аркебузиры', 1],
    ['Корабль распущен', 'каракка', 1],
    ['Новый крестьянин', '', 2],
    ['Новый подмастерье', '', 3],
  ]);
  assert.ok(said.some(([what]) => what === 'Улучшено: зерно'));
});
