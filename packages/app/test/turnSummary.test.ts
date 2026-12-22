import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { seenBy } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { seenOf } from '../src/draft.ts';
import { shelfOf } from '../src/economyNeeds.ts';
import { withMade } from '../src/economyLimits.ts';
import { begin, type Party } from '../src/party.ts';
import { openTechs, startOf, withResearch } from '../src/researchOrders.ts';
import { techPrice } from '../src/scienceSum.ts';
import { withLot } from '../src/tradeOrders.ts';
import { aheadOf } from '../src/turnAhead.ts';
import { turnPlan } from '../src/turnPlan.ts';
import { stockFlow } from '../src/turnStock.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const botOrders = (p: Party) => bot(seenBy(p.game, p.me), p.me, byCountry(p.game.state.settings.powers)[p.me]);
/** План наук с первой открытой наукой. */
function studying(p: Party): { party: Party; tech: TechId } {
  const seen = seenOf(p);
  const tech = openTechs(seen, p.draft, p.me)[0]!;
  const money = (startOf(seen, p.draft, p.me, tech) as { money: number }).money;
  return { party: { ...p, draft: withResearch(seen, p.draft, p.me, tech, money) }, tech };
}

test('Конец хода, «Склад за ход»: товар уходит и приходит — было и станет по складу, рынок — прикидка', () => {
  const p = start();
  const seen = seenOf(p);
  let draft = withMade(seen, p.draft, p.me, 'castIron', 1);
  draft = withLot(seen, draft, p.me, 'bids', 'wool', 1);
  const plan = turnPlan({ ...p, draft });
  const flow = stockFlow(seen, p.me, plan);
  const shelf = shelfOf(seen, p.me);
  const iron = flow.out.find((f) => f.code === 'iron')!;
  assert.deepEqual([iron.net, iron.was, iron.will], [-2, shelf.iron, shelf.iron - 2]);
  assert.deepEqual(iron.why, ['мастерские −2']);
  assert.equal(flow.in.find((f) => f.code === 'castIron')!.will, shelf.castIron + 1);
  const wool = flow.in.find((f) => f.code === 'wool')!;
  assert.equal(wool.about, true, 'покупка — по нынешним ценам, сделки может не быть');
  assert.ok(Object.values(flow.haul).some(Boolean), 'перевозка с клеток видна и без приказов');
});

test('Конец хода, «Что будет и когда»: наука — накоплено, вклад с прибавкой, срок наверняка (У8); работа отряда — место словами', () => {
  const { party, tech } = studying(start());
  const seen = seenOf(party);
  const science = aheadOf(seen, party.draft, party.me).find((a) => a.sign === `tech:${tech}`)!;
  assert.equal(science.bar!.of, 2 * techPrice(seen, party.me, tech).price);
  assert.ok(science.bar!.will > science.bar!.was);
  assert.match(science.note, /шанс ≈ \d+% · наверняка через \d+ ход/);
  const draft = botOrders(party).filter((o) => typeof o.unit === 'string');
  const works = aheadOf(seen, draft, party.me).filter((a) => a.cell);
  assert.ok(works.length > 0);
  for (const w of works) assert.ok(!/\d+,\s*\d+|\(\d/.test(w.title), `без координат: ${w.title}`);
});
