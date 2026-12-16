// Заступничество за малую страну: правила Ы23–Ы28 свода «Договоры», по одному тесту на правило; пример раздела 5. Карта — league.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, validate, type Game } from '../src/index.ts';
import { alliedWith, atWar, standingOf } from '../src/modules/diplomacy/api.ts';
import { hit } from './front.ts';
import { arm, onTurn, pol } from './helpers.ts';
import { allied, dip, foe, said, step, ties, to, warring } from './lands.ts';
import { league } from './league.ts';

const refuse = (reason: string) => ({ ok: false, reason });
const war = (target: string, power: string) => foe(target, 'war', power);
const defend = (power: string) => ({ power, order: 'defend', minor: 'alba' });
const EMBASSIES = { france: { alba: 'embassy' }, holland: { alba: 'embassy' }, spain: { alba: 'embassy' }, portugal: { alba: 'embassy' } } as const;
/** Посольства стоят; отношения с Альбой: Франция 60, Голландия 55, Испания 40. Португалия — с рыцарями в области 1. */
const world = (france = 60, holland = 55, spain = 40, game = league([['portugal', 'knights', 1]])): Game =>
  ties(game, { missions: EMBASSIES, relations: { france: { alba: france }, holland: { alba: holland }, spain: { alba: spain }, portugal: { alba: 0 } } });
/** Ход нападения: Португалия объявила Альбе войну. */
const attacked = (game = world()): Game => step(game, [war('alba', 'portugal')]).game;
const owners = (game: Game): string[] => [2, 3].map((p) => pol(game).owners[p]!);

test('Ы23: объявили войну малой стране — она просит защиты; вступиться можно только на следующий ход; новая война — новая просьба', () => {
  const first = step(world(), [war('alba', 'portugal')]);
  assert.deepEqual([said(first.events, 'diplomacy/pleaded'), dip(first.game).pleas], [[{ minor: 'alba', attacker: 'portugal' }], [['alba', 'portugal']]]);
  assert.deepEqual(said(step(world(), [war('holland', 'portugal')]).events, 'diplomacy/pleaded'), []);
  assert.equal(validate(first.game, defend('france')).ok, true);
  assert.deepEqual(loadGame(saveGame(first.game)).state, first.game.state); // просьба переживает сохранение
  // Через ход просьба кончилась; Испания напала в этот ход — просьба новая, но про Португалию уже не помнит.
  const next = step(first.game, [war('alba', 'spain')]);
  assert.deepEqual(dip(next.game).pleas, [['alba', 'spain']]);
  assert.deepEqual(validate(step(step(first.game).game).game, defend('france')), refuse('страна не просит защиты'));
  assert.equal(validate(next.game, defend('france')).ok, true);
});

test('Ы24: вступиться может держава с посольством и отношениями не ниже 50, если сама с ней не воюет', () => {
  const game = attacked();
  assert.deepEqual(validate(game, defend('spain')), refuse('отношения 40, а нужно 50'));
  assert.deepEqual(validate(attacked(world(49)), defend('france')), refuse('отношения 49, а нужно 50'));
  assert.equal(validate(attacked(world(50)), defend('france')).ok, true);
  const consulate = ties(world(), { missions: { france: { alba: 'consulate' } } });
  assert.deepEqual(validate(attacked(consulate), defend('france')), refuse('нет посольства'));
  assert.deepEqual(validate(game, defend('portugal')), refuse('идёт война'));
  assert.deepEqual(validate(game, { power: 'france', order: 'defend', minor: 'bern' }), refuse('страна не просит защиты'));
  // Война Франции с Альбой в этот же ход вступиться не даёт.
  const both = step(game, [defend('france'), war('alba', 'france')]);
  assert.deepEqual([owners(both.game), said(both.events, 'diplomacy/orderDropped').map((d) => d.reason)], [['alba', 'alba'], ['война объявлена в этот ход']]);
});

test('Ы25: страна сразу присоединяется к заступнику, а он воюет со всеми державами, которые воевали с ней', () => {
  // Испания тоже напала на Альбу, а с Францией уже воюет; Португалия не воевала бы с Францией, если бы не Альба.
  const start = warring(world(), ['france', 'spain']);
  const both = step(start, [war('alba', 'portugal'), war('alba', 'spain')]).game;
  const { game, events } = step(both, [defend('france')]);
  assert.deepEqual(said(events, 'diplomacy/joined'), [{ power: 'france', minor: 'alba' }]);
  assert.deepEqual(said(events, 'diplomacy/war'), [{ power: 'france', to: 'portugal', reason: 'defence' }]);
  assert.deepEqual([atWar(dip(game), 'france', 'portugal'), atWar(dip(game), 'france', 'spain'), dip(game).wars.some(([, b]) => b === 'alba')], [true, true, false]);
  // А13, Э12: области и гарнизон — Франции ещё до боёв; отношения и представительства Альбы забыты.
  assert.deepEqual(owners(game), ['france', 'france']);
  assert.equal(said(events, 'army/joined')[0]!.regiments.length, 4);
  assert.deepEqual(arm(game).filter((r) => r.owner === 'france').length, 4);
  assert.deepEqual([dip(game).relations.france, dip(game).missions.holland], [{}, {}]);
  // Консульство в стране, которую в этот же ход взял заступник, не открывается: деньги ушли, как у павшей страны.
  const late = step(ties(both, { missions: { holland: {} } }), [defend('france'), to('alba', 'consulate', 'holland')]);
  assert.deepEqual([said(late.events, 'diplomacy/orderDropped').map((d) => d.reason), dip(late.game).missions.holland, said(late.events, 'diplomacy/opened')], [['страна присоединилась в этот ход'], {}, []]);
});

test('Ы26: страна выбирает того, с кем отношения лучше; при равных — по очереди Б3; остальные в войну не вступают', () => {
  const orders = ['spain', 'holland', 'france'].map(defend);
  const best = step(attacked(world(60, 55, 55)), orders);
  assert.deepEqual([owners(best.game), said(best.events, 'diplomacy/war').map((w) => w.power)], [['france', 'france'], ['france']]);
  assert.deepEqual(said(best.events, 'diplomacy/orderDropped').map((d) => [d.order.power, d.reason]), [['spain', 'страна выбрала другого'], ['holland', 'страна выбрала другого']]);
  assert.equal(atWar(dip(best.game), 'holland', 'portugal'), false);
  // 60 и 60: в чётный ход раньше Франция, в нечётный — Голландия.
  const pick = (n: number): string => owners(resolveTurn(onTurn(attacked(world(60, 60, 0)), n), orders).game)[0]!;
  assert.deepEqual([pick(4), pick(5)], ['france', 'holland']);
});

test('Ы27: напавший помирился со страной или она в этот же ход присоединилась по А10 — заступаться не за кого, приказ отпадает', () => {
  const peace = step(attacked(), [defend('france'), foe('alba', 'peace', 'portugal')]);
  assert.deepEqual([owners(peace.game), said(peace.events, 'diplomacy/orderDropped').map((d) => d.reason)], [['alba', 'alba'], ['мир']]);
  const game = ties(attacked(), { relations: { holland: { alba: 100 } } });
  const joined = step(game, [defend('france'), to('alba', 'join', 'holland')]);
  assert.deepEqual([owners(joined.game), said(joined.events, 'diplomacy/orderDropped').map((d) => d.reason)], [['holland', 'holland'], ['страна присоединилась в этот ход']]);
});

test('Ы28: заступничество — объявление войны по своей воле: цена Ы5–Ы7, война союзнику нарушает слово, союзники напавшего получают вызов; пример раздела 5', () => {
  // Голландия — союзница Португалии, Франция — тоже; Голландия и Испания остаются в стороне, Франция вступается.
  const start = allied(world(), ['holland', 'portugal'], ['france', 'portugal']);
  const next = attacked(start);
  assert.deepEqual([standingOf(dip(next), 'portugal', 'france'), standingOf(dip(next), 'portugal', 'holland')], [-10, -10]); // Ы6: друзья Альбы
  const { game, events } = resolveTurn(next, [defend('france'), defend('holland'), defend('spain'), hit(2, 'portugal-knights-1')]);
  assert.deepEqual(said(events, 'engine/orderRejected').map((d) => [d.order.power, d.reason]), [['spain', 'отношения 40, а нужно 50']]);
  assert.deepEqual(said(events, 'diplomacy/war'), [{ power: 'france', to: 'portugal', reason: 'defence' }]);
  assert.deepEqual([said(events, 'diplomacy/breach'), alliedWith(dip(game), 'france', 'portugal')], [[{ power: 'france', reason: 'ally' }], false]);
  assert.deepEqual(said(events, 'diplomacy/called'), [{ ally: 'holland', victim: 'portugal', attacker: 'france' }]);
  // Французская атака не отменяется: Португалия бьёт по области, которая уже французская, и берёт её (Ч6).
  assert.deepEqual(said(events, 'army/battle').map((b) => [b.province, b.attacker, b.defender]), [[2, 'portugal', 'france']]);
  assert.equal(pol(game).owners[2], 'portugal');
});
