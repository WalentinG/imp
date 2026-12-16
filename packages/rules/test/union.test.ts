// Присоединение великих держав: правила Ы29–Ы33 свода «Договоры», по одному тесту на правило; пример раздела 6. Карта — league.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, saveGame, validate, type Game, type Order } from '../src/index.ts';
import { standingOf } from '../src/modules/diplomacy/api.ts';
import { playing } from '../src/modules/politics/api.ts';
import { E, F, sail, squads } from './fleets.ts';
import { hit, post } from './front.ts';
import { arm, civ, nav, patch, pol, shelf, stocked, studying } from './helpers.ts';
import { allied, dip, foe, said, standings, step, ties, to, warring } from './lands.ts';
import { league } from './league.ts';
import { sea } from './sea.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const absorb = (who = 'holland', power = 'portugal'): Order => ({ power, order: 'absorb', to: who });
const agree = (empire = 'portugal', power = 'holland'): Order => ({ power, order: 'yield', to: empire });
type Posts = Parameters<typeof post>[1];
const KNIGHTS: Posts = [['portugal', 'knights', 1], ['portugal', 'knights', 1], ['portugal', 'knights', 1]];
/** Португалия с тремя областями (1, 6, 7), тремя рыцарями и наукой; у Голландии область 8 и один полк. */
function empire(posts: Posts = [...KNIGHTS, ['holland', 'pikemen', 8]], land: Record<number, string> = { 6: 'portugal', 7: 'portugal' }): Game {
  const game = studying(league(posts), { known: ['diplomaticExpertise', 'empireBuilding'] });
  return patch(game, 'politics', { ...pol(game), owners: { ...pol(game).owners, ...land } });
}
const left = (game: Game): string[] => playing(game.board, game.state.settings, pol(game));
const reasons = (events: Parameters<typeof said>[0], module = 'diplomacy'): string[] => said(events, `${module}/orderDropped`).map((d) => `${d.order.power} ${d.order.order}: ${d.reason}`);

test('Ы29: звать может держава, которая знает «строительство империи», и только другую державу', () => {
  assert.equal(validate(empire(), absorb()).ok, true);
  assert.deepEqual(validate(studying(empire(), { known: ['diplomaticExpertise', 'nationalism'] }), absorb()), refuse('нужна наука'));
  assert.deepEqual(validate(empire(), absorb('alba')), refuse('нет такой державы'));
  assert.deepEqual(validate(empire(), absorb('portugal')), refuse('это ты сам'));
  assert.deepEqual(validate(empire(), absorb('portugal', 'holland')), refuse('нужна наука'));
  // Приглашение видно всем, но само ничего не меняет.
  const { game, events } = step(empire(), [absorb()]);
  assert.deepEqual([said(events, 'diplomacy/unionOffered'), pol(game).owners[8]], [[{ power: 'portugal', to: 'holland' }], 'holland']);
});

test('Ы30: положение безнадёжно, если у зовущего хотя бы втрое больше и областей, и неразбитых полков', () => {
  const PIKE: [string, 'pikemen', number] = ['holland', 'pikemen', 8];
  const no = refuse('положение не безнадёжное');
  assert.deepEqual(validate(empire(undefined, { 6: 'portugal' }), absorb()), no); // областей 2 против 1
  assert.deepEqual(validate(empire([...KNIGHTS, PIKE, PIKE]), absorb()), no); // полков 3 против 2
  // Разбитый полк не в счёт ни у того, ни у другого.
  assert.equal(validate(empire([...KNIGHTS, PIKE, [...PIKE, 60]]), absorb()).ok, true);
  assert.deepEqual(validate(empire([...KNIGHTS.slice(1), ['portugal', 'knights', 1, 60], PIKE]), absorb()), no);
  // Полков нет у самой державы — хватает областей.
  assert.equal(validate(empire(KNIGHTS), absorb()).ok, true);
  assert.deepEqual(validate(empire(undefined, { 6: 'portugal' }), agree()), no);
});

test('Ы31: держава присоединяется, только если согласна, в тот же ход или в следующий; война и отношения не мешают', () => {
  const now = step(empire(), [agree(), absorb()]); // порядок приказов не важен
  assert.deepEqual(said(now.events, 'diplomacy/joined'), [{ power: 'portugal', minor: 'holland' }]);
  const called = step(empire(), [absorb()]).game;
  assert.deepEqual([dip(called).unions, loadGame(saveGame(called)).state], [[['portugal', 'holland']], called.state]);
  assert.equal(left(step(called, [agree()]).game).includes('holland'), false);
  // Промолчала — ход спустя приглашения уже нет; без приглашения согласие ничего не значит.
  const late = step(step(called).game, [agree()]);
  assert.deepEqual([left(late.game).includes('holland'), reasons(late.events)], [true, ['holland yield: в империю не звали']]);
  const angry = standings(warring(empire(), ['portugal', 'holland']), { 'holland|portugal': -80 });
  assert.equal(left(step(angry, [absorb(), agree()]).game).includes('holland'), false);
  assert.deepEqual(validate(empire(), agree('spain')), refuse('у неё нет науки'));
  assert.deepEqual(validate(empire(), agree('alba')), refuse('нет такой державы'));
  assert.deepEqual(validate(empire(), agree('holland')), refuse('это ты сам'));
});

test('Ы31: зовут двое — держава уходит к той, кому ответила первой; кто сам присоединился, никого не берёт', () => {
  const TRIO: Posts = [['spain', 'knights', 4], ['spain', 'knights', 4], ['spain', 'knights', 4]];
  /** Испания тоже знает «строительство империи» и владеет областями Альбы. */
  const world = (posts: Posts, land: Record<number, string>): Game => studying(empire(posts, { 2: 'spain', 3: 'spain', ...land }), { known: ['empireBuilding'] }, 'spain');
  const both = step(world([...KNIGHTS, ...TRIO], { 6: 'portugal', 7: 'portugal' }), [absorb(), absorb('holland', 'spain'), agree('spain'), agree()]);
  assert.deepEqual([pol(both.game).owners[8], reasons(both.events)], ['spain', ['holland yield: держава присоединилась в этот ход']]);
  // Португалия в прошлый ход звала Голландию, а в этот ушла к Испании: звать больше некому.
  const start = world(TRIO, { 6: 'portugal', 7: 'portugal' });
  const invited = patch(start, 'diplomacy', { ...dip(start), unions: [['portugal', 'holland']] });
  const fallen = patch(invited, 'politics', { ...pol(start), owners: { 1: 'portugal', 2: 'spain', 3: 'spain', 4: 'spain', 8: 'holland' } });
  const gone = step(fallen, [absorb('portugal', 'spain'), agree('spain', 'portugal')]);
  assert.deepEqual([pol(gone.game).owners[1], pol(gone.game).owners[8], dip(gone.game).unions], ['spain', 'holland', []]);
});

test('Ы32: области и полки переходят зовущему, столица — обычный город с портом; отряды гибнут, склад замирает, добычи нет; пример раздела 6', () => {
  // 5 областей и 3 полка против столицы и одного полка. У Альбы областей здесь нет, её четыре полка — не в счёт.
  const five = { 2: 'portugal', 3: 'portugal', 6: 'portugal', 7: 'portugal' };
  const start = stocked(empire(undefined, five), { holland: { money: 900, paper: 5 } });
  const { game, events } = step(start, [absorb(), agree(), { power: 'holland', order: 'hire', kind: 'builder' }]);
  const count = (of: string): number => Object.values(pol(game).owners).filter((o) => o === of).length;
  assert.deepEqual([count('portugal'), arm(game).filter((r) => r.owner === 'portugal').length, pol(game).owners[8]], [6, 4, 'portugal']);
  assert.deepEqual(said(events, 'army/joined'), [{ power: 'portugal', minor: 'holland', regiments: ['holland-pikemen-1'] }]);
  assert.deepEqual(said(events, 'politics/annexed'), [{ power: 'portugal', minor: 'holland', provinces: [8], union: true }]);
  for (const power of ['spain', 'france']) assert.equal(standingOf(dip(game), 'portugal', power), -5); // Ы4
  // Столица — город с портом, отряды и корабли исчезли, уплаченное за отряд пропало, остальной склад на месте.
  const capital = pol(game).capitals.holland!;
  assert.ok(civ(game).ports.includes(capital));
  assert.ok(civ(start).units.some((u) => u.power === 'holland') && !civ(game).units.some((u) => u.power === 'holland'));
  assert.ok(nav(start).ships.some((s) => s.owner === 'holland') && !nav(game).ships.some((s) => s.owner === 'holland'));
  assert.deepEqual([shelf(game, 'holland').money, said(events, 'stock/plundered'), said(events, 'politics/fallen')], [400, [], []]);
});

test('Ы32: приказы присоединённой державы отпадают, атака на её область — по Ч6; полки в этот ход не едят', () => {
  const start = warring(empire([...KNIGHTS, ['holland', 'knights', 8], ['france', 'knights', 5]]), ['france', 'holland']);
  // Франция стоит в седьмой, соседней с Голландией; третьей у Португалии вместо неё — вторая.
  const game = patch(start, 'politics', { ...pol(start), owners: { ...pol(start).owners, 2: 'portugal', 7: 'france' } });
  const moved = patch(game, 'army', { regiments: arm(game).map((r) => (r.owner === 'france' ? { ...r, province: 7 } : r)) });
  const rich = stocked(moved, { holland: { cloth: 5, grain: 50, lumber: 5, castIron: 5, bronze: 5, horses: 5 } });
  const enlist = { power: 'holland', order: 'enlist', kind: 'levies', count: 1 };
  const result = step(rich, [absorb(), agree(), hit(8, 'france-knights-1'), hit(7, 'holland-knights-1'), to('alba', 'consulate', 'holland'), enlist]);
  const told = reasons(result.events, 'army');
  assert.ok(told.includes('holland attack: держава присоединилась в этот ход') && told.includes('france attack: область сменила владельца'), told.join('; '));
  assert.deepEqual(told.filter((t) => t.includes('enlist')), ['holland enlist: держава присоединилась в этот ход']);
  assert.ok(reasons(result.events).includes('holland consulate: держава присоединилась в этот ход'));
  assert.deepEqual(said(result.events, 'army/battle'), []);
  assert.deepEqual(said(result.events, 'army/fed').find((d) => d.power === 'portugal')?.hungry, 0);
  assert.equal(arm(result.game).find((r) => r.id === 'holland-knights-1')!.owner, 'portugal');
});

test('Ы33: присоединённая держава больше не играет; её войны, союзы, пакты и представительства кончаются, вызовов это не рождает', () => {
  const treaties = ties(allied(warring(empire(), ['holland', 'spain']), ['france', 'holland']), { missions: { holland: { alba: 'embassy' } } });
  const start = patch(treaties, 'diplomacy', { ...dip(treaties), pacts: [['holland', 'alba']], proposals: [['holland', 'portugal']], offers: [['spain', 'holland']] });
  const plans: Order[] = [
    { power: 'holland', order: 'produce', plan: { lumber: 1 } }, { power: 'holland', order: 'trade', bids: { coal: 1 }, offers: { cloth: 1 } },
    { power: 'holland', order: 'research', plan: { sawMill: 20 } },
  ];
  const rich = { timber: 20, cloth: 5 };
  const busy = step(stocked(start, { holland: rich }), plans).game;
  const { game, events } = step(busy, [absorb(), agree()]);
  assert.ok(!left(game).includes('holland'));
  const { relations, missions, aid, ...rest } = dip(game);
  assert.deepEqual([relations.holland, missions.holland, aid.holland], [{}, {}, {}]);
  assert.ok(!JSON.stringify(rest).includes('holland'), JSON.stringify(rest));
  assert.deepEqual(said(events, 'diplomacy/called'), []);
  for (const type of ['trade/deal', 'industry/produced', 'industry/fed', 'transport/shipped', 'credit/interest', 'navy/fed'])
    assert.ok(!said(events, type).some((d) => [d.power, d.seller, d.buyer].includes('holland')), type);
  // Дальше её нет ни в чём, склад, рабочие и науки замерли.
  const next = step(game, [{ power: 'spain', order: 'trade', bids: { cloth: 1 }, offers: {} }]);
  assert.deepEqual(next.events.filter((e) => [(e.data as any)?.power, (e.data as any)?.seller, (e.data as any)?.buyer].includes('holland')), []);
  for (const part of ['stock', 'credit', 'technology'] as const) assert.deepEqual((next.game.state.modules[part] as any).holland, (game.state.modules[part] as any).holland, part);
  for (const order of [plans[2]!, foe('spain', 'peace', 'holland'), agree()]) assert.deepEqual(validate(game, order), refuse('держава пала'));
  assert.deepEqual([validate(game, foe('holland', 'war', 'spain')), validate(game, absorb())], [refuse('нет такой страны'), refuse('нет такой державы')]);
  assert.deepEqual(loadGame(saveGame(game)).state, game.state);
});

test('Ы33: корабли присоединённой державы исчезают до морских встреч, приказы им отпадают (Щ11)', () => {
  const start = studying(sea(), { known: ['empireBuilding'] }, E);
  const land = patch(start, 'politics', { ...pol(start), owners: { 1: E, 2: F, 3: 'holland', 4: E, 5: E } });
  const game = warring(squads(land, { owner: 'holland', kind: 'carrack', at: 2 }, { owner: F, kind: 'sloop', n: 3, at: 2, mission: 'patrol', courage: 'bold' }), [F, 'holland']);
  assert.equal(said(step(game).events, 'navy/battle').length, 1); // без присоединения их догнали бы
  const { game: after, events } = step(game, [absorb('holland', E), agree(E), sail(game, ['holland-carrack-1'], 'home', 'holland')]);
  assert.deepEqual([said(events, 'navy/battle'), said(events, 'navy/sailed'), reasons(events, 'navy')], [[], [], ['holland sail: держава присоединилась в этот ход']]);
  assert.ok(!nav(after).ships.some((s) => s.owner === 'holland'));
});

test('Ы32: страна, которую держава взяла в этот же ход, уходит вместе с ней; от напавшей и тут же присоединённой защиты не просят', () => {
  const friend = ties(empire(), { missions: { holland: { alba: 'embassy' } }, relations: { holland: { alba: 100 } } });
  const { game, events } = step(friend, [to('alba', 'join', 'holland'), absorb(), agree()]);
  assert.deepEqual([2, 3, 8].map((p) => pol(game).owners[p]), ['portugal', 'portugal', 'portugal']);
  assert.deepEqual([arm(game).filter((r) => r.owner !== 'portugal'), said(events, 'diplomacy/standing').map((d) => d.to)], [[], [-15, -15]]);
  const attack = step(empire(), [foe('alba', 'war', 'holland'), absorb(), agree()]);
  assert.deepEqual([said(attack.events, 'diplomacy/war').length, said(attack.events, 'diplomacy/pleaded'), dip(attack.game).pleas], [1, [], []]);
});
