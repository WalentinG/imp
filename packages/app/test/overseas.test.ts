// Новый Свет на экране: берег открыт, земля куплена, племя стало колонией — одной партией, приказами с экранов.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellInfo, civilians } from '../src/cellInfo.ts';
import { aidWith, countryOrder, diplomacy, joinGaps } from '../src/countryOrders.ts';
import { check, seenOf } from '../src/draft.ts';
import { offerAt } from '../src/lots.ts';
import { orderText } from '../src/orderWords.ts';
import type { Party } from '../src/party.ts';
import { realmsOf } from '../src/tribes.ts';
import { report } from '../src/turnReport.ts';
import { growthOf } from '../src/cellGrowth.ts';
import { pricesOf } from '../src/shortage.ts';
import { aimed, specOf, targets, workAt } from '../src/unitOrders.ts';
import { CAPITAL, ME, TRIBE, cell, isHidden, landfall, said, start, turn, unitOf } from './newWorld.ts';

const told = (party: Party, pattern: RegExp) => report(party).lines.find((line) => pattern.test(line.text));
const card = (party: Party, at: { x: number; y: number }): string => cellInfo(party.game, seenOf(party), ME, at.x, at.y).lines.join('\n');
const spots = (party: Party, kind: string) => targets(seenOf(party), unitOf(party, kind)).map((o) => ({ x: Number(o.x), y: Number(o.y) }));
const buying = (party: Party, at: { x: number; y: number }) => workAt(seenOf(party), unitOf(party, 'merchant'), at.x, at.y);
/** Старатель на берегу: ещё открывает и сам разведывает руду, на которой стоит. */
const scouted = (party: Party, at: { x: number; y: number }): Party => turn(party, aimed(unitOf(party, 'explorer'), 'move', at.x, at.y));

test('Новый Свет: берег открыт кораблём, внутренние земли — старателем, в итоге хода видно и то и другое', () => {
  let party = start();
  const inland = { x: 41, y: 2 };
  assert.equal(isHidden(party, cell(party, CAPITAL)), true);
  assert.deepEqual([realmsOf(seenOf(party)).tribes, realmsOf(seenOf(party)).distant], [[], []]);
  assert.equal(said(party, aimed(unitOf(party, 'explorer'), 'move', CAPITAL.x, CAPITAL.y)), 'земля не открыта');

  party = landfall(party);
  assert.equal(isHidden(party, cell(party, CAPITAL)), false, 'берег открыт');
  assert.equal(isHidden(party, cell(party, inland)), true, 'глубь — нет');
  assert.equal(told(party, /^Найдена столица племени: Инки$/)?.tab, 'Страны');
  const line = told(party, /^Открыты новые земли: клеток суши \d+, моря \d+$/)!;
  assert.equal(isHidden(party, cell(party, line.cell!)), false);
  assert.deepEqual(realmsOf(seenOf(party)).tribes, [TRIBE]);
  assert.match(card(party, CAPITAL), /столица Инки .*\n.*Инки/);

  // Старателю подсвечены клетки у края неоткрытого, и каждая из них открыта.
  const hints = spots(party, 'explorer');
  assert.ok(hints.length > 0 && hints.every((at) => !isHidden(party, cell(party, at))));
  const edge = hints.find((at) => cell(party, at).neighbors.includes(cell(party, inland).id))!;
  party = scouted(party, edge);
  assert.equal(isHidden(party, cell(party, inland)), false);
  assert.ok(told(party, /^Открыты новые земли: клеток суши \d+/));
});

test('Новый Свет: купец покупает клетку с карточки, дружба делает племя колонией; отказы называют причину', () => {
  let party = landfall(start());
  assert.equal(said(party, countryOrder(ME, 'war', TRIBE)), 'с племенем войны не объявляют');
  assert.equal(said(party, countryOrder(ME, 'embassy', TRIBE)), 'нет консульства');
  party = turn(party, countryOrder(ME, 'consulate', TRIBE), { power: ME, order: 'hire', kind: 'merchant' });
  assert.ok(told(party, /^Открыто консульство: Инки$/));

  // Клетки на продажу: цена видна на карточке; пока посольства нет, купца туда не пустят.
  const farm = seenOf(party).board.cells.find((c) => c.code === 'c' && offerAt(seenOf(party), ME, c) && c.province === cell(party, CAPITAL).province)!;
  assert.match(card(party, farm), /земля продаётся за 500, даёт хлопок/);
  assert.equal(said(party, aimed(unitOf(party, 'merchant'), 'move', farm.x, farm.y)), 'нет посольства');
  assert.deepEqual(spots(party, 'merchant'), []);
  const home = buying(party, seenOf(party).board.cells[unitOf(party, 'merchant').cell]!).verdict;
  assert.equal(!home.ok && home.reason, 'эту землю не продают');

  party = turn(party, countryOrder(ME, 'embassy', TRIBE));
  assert.ok(spots(party, 'merchant').some(({ x, y }) => x === farm.x && y === farm.y));
  party = turn(party, aidWith(seenOf(party), [], ME, TRIBE, 3000));
  // Г15: купец покупает издалека, в тот же ход.
  const buy = buying(party, farm);
  assert.equal(buy.verdict.ok, true);
  assert.match(orderText(seenOf(party), buy.order), /^купец, купить землю, [^()]+$/);
  assert.equal(specOf(seenOf(party), buy.order)?.cost.money, 500);
  party = turn(party, buy.order);
  assert.equal(civilians(seenOf(party)).lots[farm.id], ME);
  assert.deepEqual(told(party, /^Куплена земля за 500$/)?.cell, { x: farm.x, y: farm.y });
  assert.match(card(party, farm), /землю купила держава: Португалия/);
  // Г11: за морем первый уровень стоит столько же, сколько дома; то же в ценах панели и на карточке клетки.
  const seen = seenOf(party);
  const settler = { ...civilians(seen).units.find((u) => u.power === ME && u.kind === 'builder')!, cell: farm.id };
  assert.deepEqual(specOf(seen, { power: ME, order: 'improve', unit: settler.id, x: farm.x, y: farm.y })?.cost, { lumber: 1, castIron: 1 });
  assert.deepEqual(pricesOf(seen, settler)[0]!.cost, { lumber: 1, castIron: 1 });
  assert.deepEqual(growthOf(seen, ME, farm, undefined)?.next?.cost, { lumber: 1, castIron: 1 });
  const again = buying(party, farm).verdict;
  assert.equal(!again.ok && again.reason, 'земля уже куплена');

  const join = countryOrder(ME, 'join', TRIBE);
  assert.match(joinGaps(seenOf(party), ME, TRIBE).join(), /отношения \d+ из 100/);
  for (let n = 0; n < 25 && !check(seenOf(party), join).ok; n++) party = turn(party);
  assert.equal(said(party, join), '');
  party = turn(party, join);
  assert.deepEqual(realmsOf(seenOf(party)).colonies.filter((c) => c.host === ME), [{ tribe: TRIBE, host: ME }]);
  assert.equal(realmsOf(seenOf(party)).tribes.includes(TRIBE), false);
  assert.equal(told(party, /^Новая колония: Инки$/)?.tab, 'Страны');
  assert.match(card(party, CAPITAL), /Инки, колония: Португалия/);
  assert.equal(civilians(seenOf(party)).lots[farm.id], ME, 'своя покупка цела');
  assert.equal(said(party, countryOrder(ME, 'consulate', TRIBE)), 'это колония');
  assert.equal(diplomacy(seenOf(party)).missions[ME]?.[TRIBE], undefined);
});
