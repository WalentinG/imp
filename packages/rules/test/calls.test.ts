// Вызов союзника: правила Ы16–Ы21 и друг-союзник в Ы6 свода «Договоры», по одному тесту на правило. Карта — league.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alliedWith, atWar, standingOf, type DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { validate, type Game } from '../src/index.ts';
import { arm, patch } from './helpers.ts';
import { allied, dip, foe, said, standings, step, warring } from './lands.ts';
import { front, hit } from './front.ts';
import { league } from './league.ts';

const war = (to: string, power: string) => foe(to, 'war', power);
const peace = (to: string, power: string) => foe(to, 'peace', power);
const leave = (to: string, power: string) => ({ power, order: 'leave', to });
const st = (game: Game, a: string, b: string): number => standingOf(dip(game), a, b);
const friends = (game: Game, a: string, b: string): boolean => alliedWith(dip(game), a, b);
/** Англия — Испания (союзница Франции), Голландия нападает на Францию. */
const pair = (): Game => allied(league(), ['spain', 'france']);
/** Первый ход таблицы раздела 4: Голландия объявила войну Франции. */
const called = (game = pair()): Game => step(game, [war('france', 'holland')]).game;

test('Ы16: объявили войну державе — все союзники жертвы получают вызов; малой стране и союзникам напавшего — нет', () => {
  const { game, events } = step(allied(league(), ['spain', 'france'], ['portugal', 'france'], ['portugal', 'holland']), [war('france', 'holland')]);
  assert.deepEqual(said(events, 'diplomacy/called').map((c) => c.ally).sort(), ['portugal', 'spain']);
  assert.deepEqual(said(events, 'diplomacy/called')[0], { ally: 'spain', victim: 'france', attacker: 'holland' });
  assert.deepEqual(dip(game).calls.length, 2);
  assert.deepEqual(said(step(pair(), [war('alba', 'holland')]).events, 'diplomacy/called'), []);
  // Вызов живёт один ход: на следующий о нём уже не говорят.
  assert.deepEqual(dip(step(game).game).calls, []);
});

test('Ы17: на вызов отвечают на следующий ход приказом war напавшему; это обычная война, цена Ы5–Ы7, союз остаётся', () => {
  const next = step(called(), [war('holland', 'spain')]);
  assert.deepEqual(said(next.events, 'diplomacy/war'), [{ power: 'spain', to: 'holland', reason: 'call' }]);
  assert.deepEqual([said(next.events, 'diplomacy/breach'), said(next.events, 'diplomacy/allianceEnded')], [[], []]);
  assert.deepEqual([friends(next.game, 'spain', 'france'), atWar(dip(next.game), 'spain', 'holland')], [true, true]);
  // Ы5: −20; Ы6: у Голландии с Испанией было −10 за союз с Францией, друг Голландии — никто.
  assert.deepEqual([st(next.game, 'spain', 'holland'), st(next.game, 'spain', 'portugal')], [-29, 0]);
});

test('Ы18: не ответил — союз с жертвой кончился, слово нарушено; выход из союза в ход ответа тоже отказ', () => {
  const silent = step(called());
  assert.deepEqual(said(silent.events, 'diplomacy/breach'), [{ power: 'spain', reason: 'call' }]);
  assert.deepEqual(said(silent.events, 'diplomacy/allianceEnded'), [{ power: 'spain', with: 'france', reason: 'refusal' }]);
  assert.equal(friends(silent.game, 'spain', 'france'), false);
  // −30 со всеми державами, как у любого нарушителя слова (Ы11).
  assert.deepEqual(['portugal', 'france', 'holland'].map((p) => st(silent.game, 'spain', p)).slice(0, 2), [-30, -30]);
  // Выход вместо ответа — тот же отказ, и второй раз слово не нарушается.
  const out = step(called(), [leave('france', 'spain')]);
  assert.deepEqual([said(out.events, 'diplomacy/breach').length, said(out.events, 'diplomacy/orderDropped').map((d) => d.reason)], [1, ['союза уже нет']]);
  // Ответил и вышел — слово цело.
  const both = step(called(), [war('holland', 'spain'), leave('france', 'spain')]);
  assert.deepEqual([said(both.events, 'diplomacy/breach'), friends(both.game, 'spain', 'france')], [[], false]);
});

test('Ы19: вызов снимается без штрафа: война кончилась, союзник и так воюет с напавшим, союза уже нет, жертвы больше нет', () => {
  // К ответу война уже кончилась: Франция и Голландия помирились на следующий ход.
  const peaceful = step(called(), [peace('holland', 'france'), peace('france', 'holland')]);
  assert.deepEqual([atWar(dip(peaceful.game), 'holland', 'france'), said(peaceful.events, 'diplomacy/breach'), friends(peaceful.game, 'spain', 'france')], [false, [], true]);
  // Англия и так воюет с Голландией.
  const busy = step(warring(pair(), ['holland', 'spain']), [war('france', 'holland')]);
  assert.deepEqual([said(step(busy.game).events, 'diplomacy/breach'), friends(step(busy.game).game, 'spain', 'france')], [[], true]);
  // Союз кончился в ход нападения: выход в тот же ход, когда ещё никто не знал о вызове.
  const gone = step(pair(), [war('france', 'holland'), leave('france', 'spain')]);
  assert.deepEqual(said(step(gone.game).events, 'diplomacy/breach'), []);
  // Жертва пала в тот же ход, когда Голландия объявила войну: Испания берёт её столицу, а Франция — союзница Голландии.
  const start = allied(warring(league((['levies', 'levies', 'levies', 'levies', 'culverin', 'culverin'] as const).map((kind) => ['spain', kind, 4])), ['spain', 'holland']), ['france', 'holland']);
  const fall = step(start, [war('holland', 'portugal'), hit(8, ...arm(start).filter((r) => r.owner === 'spain' && (r.kind === 'levies' || r.kind === 'culverin')).map((r) => r.id))]);
  assert.deepEqual(said(fall.events, 'politics/fallen').map((f) => f.country), ['holland']);
  assert.deepEqual([dip(fall.game).calls, dip(fall.game).alliances, said(step(fall.game).events, 'diplomacy/breach')], [[], [], []]);
});

test('Ы20: вызов рождает только собственное решение напасть: ответ вызовов не рождает, вступление нового союзника (Ы34) — тоже', () => {
  const start = allied(league(), ['spain', 'france'], ['holland', 'portugal'], ['spain', 'portugal']);
  const answer = step(called(start), [war('holland', 'spain')]);
  assert.deepEqual([said(answer.events, 'diplomacy/war')[0]!.reason, said(answer.events, 'diplomacy/called')], ['call', []]);
  // Испания давно воюет с Голландией, Португалия стала её союзницей: вступает сама, никого не зовут.
  const fresh = step(warring(league(), ['spain', 'holland']), [{ power: 'spain', order: 'ally', to: 'portugal' }, { power: 'portugal', order: 'ally', to: 'spain' }]);
  assert.deepEqual([friends(fresh.game, 'spain', 'portugal'), said(fresh.events, 'diplomacy/called')], [true, []]);
});

test('Ы21: союзник обеих сторон может ответить на вызов: союз с напавшим кончается, но слово не нарушено', () => {
  const both = allied(league(), ['spain', 'france'], ['spain', 'holland']);
  const answer = step(called(both), [war('holland', 'spain')]);
  assert.deepEqual(said(answer.events, 'diplomacy/allianceEnded'), [{ power: 'spain', with: 'holland', reason: 'war' }]);
  assert.deepEqual([said(answer.events, 'diplomacy/breach'), friends(answer.game, 'spain', 'france'), friends(answer.game, 'spain', 'holland')], [[], true, false]);
  // Не ответил — кончился союз с жертвой, с напавшим остался.
  const silent = step(called(both));
  assert.deepEqual([said(silent.events, 'diplomacy/allianceEnded'), friends(silent.game, 'spain', 'holland')], [[{ power: 'spain', with: 'france', reason: 'refusal' }], true]);
});

test('Ы6 (союзник): друг державы — её союзник на начало хода; с тем, у кого и отношения 50, считается один раз', () => {
  const lost = (game: Game, orders = [war('france', 'holland')]): number => st(step(game, orders).game, 'holland', 'spain');
  assert.equal(lost(pair()), -10);
  assert.equal(lost(standings(pair(), { 'france|spain': 70 })), -10);
  // Вышел из союза в этот же ход — всё равно был другом; вступил в этот же ход — ещё не был: −20 здесь — за его войну вслед за союзником (Ы5, Ы34).
  assert.equal(lost(pair(), [war('france', 'holland'), leave('france', 'spain')]), -10);
  assert.equal(lost(league(), [war('france', 'holland'), { power: 'spain', order: 'ally', to: 'france' }, { power: 'france', order: 'ally', to: 'spain' }]), -20);
  assert.equal(lost(league()), 0);
});

test('Ы17 (таблица раздела 4): ход 10 — война и вызов, 11 — нападение и ответ, 12 — союзник может бить напавшего', () => {
  const start = allied(front([['portugal', 'knights', 1], ['spain', 'knights', 3]], { wars: [] }), ['spain', 'france']);
  const [strike, answer] = [hit(5, 'portugal-knights-1'), hit(2, 'spain-knights-1')];
  const canHit = (game: Game, order: typeof strike): boolean => validate(game, order).ok;
  assert.deepEqual([canHit(start, strike), canHit(start, answer)], [false, false]);
  const ten = step(start, [war('france', 'portugal')]).game; // Португалия объявила войну Франции, Испания получила вызов
  assert.deepEqual([dip(ten).calls, canHit(ten, strike), canHit(ten, answer)], [[{ ally: 'spain', victim: 'france', attacker: 'portugal' }], true, false]);
  const eleven = step(ten, [war('portugal', 'spain'), strike]).game; // Испания отвечает, Португалия бьёт
  assert.deepEqual([atWar(dip(eleven), 'spain', 'portugal'), canHit(eleven, answer)], [true, true]);
});

test('Ы34: новые союзники в тот же ход вступают в войны друг друга с державами, но не против своих союзников; вызовов это не рождает', () => {
  const both = (a: string, b: string) => [{ power: a, order: 'ally', to: b }, { power: b, order: 'ally', to: a }];
  const one = step(warring(league(), ['holland', 'spain'], ['spain', 'alba']), both('spain', 'portugal'));
  assert.deepEqual(said(one.events, 'diplomacy/war'), [{ power: 'portugal', to: 'holland', reason: 'alliance' }]);
  assert.deepEqual([atWar(dip(one.game), 'portugal', 'holland'), atWar(dip(one.game), 'portugal', 'alba'), dip(one.game).calls], [true, false, []]);
  // Врагу союзница — в такую войну не вступает; своя война ведёт за собой другую сторону.
  const torn = step(patch(allied(league(), ['holland', 'portugal']), 'diplomacy', { ...dip(allied(league(), ['holland', 'portugal'])), wars: [['spain', 'holland'], ['portugal', 'france']] }), both('spain', 'portugal'));
  assert.deepEqual(said(torn.events, 'diplomacy/war'), [{ power: 'spain', to: 'france', reason: 'alliance' }]);
});
