// Найм: «силён» и «слаб» — из боя движка, тексты — по правилам.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BATTLE_LIMIT, BREACH, FORT_WORK, LEVEL_WORK, GROUNDS, GUNPORT, LINE, PORT_WORK, RAIL_WORK, REGIMENTS, REGIMENT_KINDS, ROLES, SHIPS, SHIP_KINDS, TECHS, WORKERS, WORKER_LEVELS, CARRY, roadWork, type ShipKind } from '@imp/rules/content';
import { battle } from '../../rules/src/modules/navy/battle.ts';
import { seenOf } from '../src/draft.ts';
import { HULLS, HULL_IDS, eraNow, eraOf, hullOf } from '../src/economyKinds.ts';
import { withCount } from '../src/economyOrders.ts';
import type { Scene } from '../src/economyParts.ts';
import { costOf, lackOf, roomFor } from '../src/hireDeal.ts';
import { SEA, SEA_EDGE, STRONG, WEAK, chance, duel, eraFor, kindIn } from '../src/hireDuels.ts';
import { growth } from '../src/hireGrowth.ts';
import { deeds } from '../src/hireLore.ts';
import { roster, type HireSection } from '../src/hireRoster.ts';
import { PAGE, slips, squads } from '../src/loreSquads.ts';
import { SCENES } from '../src/loreScenes.ts';
import { ARM_WHY, HULL_TEXT, UNIT_TEXT, WORKER_TEXT } from '../src/hireTexts.ts';
import { PLANS, better, siegeRank, sizeOf, type Hired } from '../src/siegeRank.ts';
import { begin, type Party } from '../src/party.ts';
import { word } from '../src/words.ts';
import { findWorld } from './world.ts';

/** Партия, где у игрока известны науки `known`, а на складе всего по `stock`. */
function party(known: readonly string[] = [], stock?: number): Party {
  const found = findWorld(1);
  const p = begin(found, found.made.options.powers[0]!);
  const { modules } = p.game.state as unknown as { modules: Record<string, Record<string, Record<string, unknown>>> };
  const shelf = modules.stock![p.me]!;
  const next = { ...modules, technology: { ...modules.technology, [p.me]: { ...modules.technology![p.me], known } }, stock: { ...modules.stock, [p.me]: stock === undefined ? shelf : Object.fromEntries(Object.keys(shelf).map((good) => [good, stock])) } };
  return { ...p, game: { ...p.game, state: { ...p.game.state, modules: next as unknown as Party['game']['state']['modules'] } } };
}
const scene = (p: Party): Scene => ({ seen: seenOf(p), me: p.me, draft: p.draft, set: () => {}, preview: () => {} });

test('Найм: таблица морских боёв совпадает с движком — 1–3 на 1–3 между кораблями одной эпохи', () => {
  const fleet = (kind: ShipKind, n: number, id: string) => Array.from({ length: n }, (_, i) => ({ id: id + i, kind, damage: 0, medals: 0 }));
  const sum = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0);
  const won = (x: ShipKind, y: ShipKind): number => [1, 2, 3].reduce((all, n) => {
    const { a, b } = battle(fleet(x, n, 'a'), fleet(y, n, 'b'));
    return all + (sum(b) - sum(a)) / n / 3;
  }, 0);
  for (const kind of SHIP_KINDS) {
    const era = (HULLS[hullOf(kind)] as readonly ShipKind[]).indexOf(kind);
    const rows = HULL_IDS.map((id) => HULLS[id][era]!).filter((foe) => foe !== kind).map((foe) => ({ foe, by: won(kind, foe) }));
    assert.deepEqual([...SEA[kind].beats].sort(), rows.filter((r) => r.by >= SEA_EDGE).map((r) => r.foe).sort(), kind);
    assert.deepEqual([...SEA[kind].fears].sort(), rows.filter((r) => r.by <= -SEA_EDGE).map((r) => r.foe).sort(), kind);
  }
});

test('Найм: «силён» и «слаб» — из боя равных чисел одной эпохи; кто силён, того другой боится', () => {
  assert.equal(eraFor('pikemen', 4), 1);
  assert.equal(eraFor('bowmen', 3), 3);
  assert.equal(eraFor('lancers', 1), 2);
  assert.equal(kindIn('lightArtillery', 1), undefined);
  // Главный круг: пики — конница — стрелки — пики.
  assert.ok(duel('halberdiers', 2).beats.includes('lancers') && duel('lancers', 2).beats.includes('musketeers') && duel('musketeers', 2).beats.includes('halberdiers'));
  for (const kind of REGIMENT_KINDS) {
    const era = eraFor(kind, eraOf(kind));
    const { beats, fears } = duel(kind, era);
    assert.ok(![...beats, ...fears].includes(kind) && !beats.some((foe) => fears.includes(foe)), kind);
    if (REGIMENTS[kind].arm === 'heavyArtillery') {
      for (const foe of beats) assert.ok(100 - chance(foe, kind) >= STRONG, `${kind} стоя держит ${foe}`);
      for (const foe of fears) assert.ok(100 - chance(foe, kind) <= WEAK, `${kind} стоя не держит ${foe}`);
      continue;
    }
    for (const foe of beats) if (REGIMENTS[foe].arm !== 'heavyArtillery') assert.ok(duel(foe, era).fears.includes(kind), `${foe} боится ${kind}`);
  }
});

test('Летопись: доли в словах — из правил', () => {
  // «в полтора раза», «на четверть», «вдвое», «на треть», «вполсилы», «две пятых», «почти на треть».
  assert.deepEqual(ROLES.pikes, { hit: 150, taken: 75 });
  assert.deepEqual([ROLES.through, ROLES.crew, ROLES.charge.lance, BREACH], [200, 200, 200, 2]);
  assert.deepEqual([ROLES.flank, ROLES.volley, ROLES.cuirass, ROLES.canister.hit], [125, 125, 75, 150]);
  assert.deepEqual([ROLES.skirmish, ROLES.gallop, ROLES.plate.hit], [67, 50, 50]);
  assert.deepEqual([GROUNDS.forest.cavalry, GROUNDS.forest.fire, GROUNDS.mountains.cavalry, GROUNDS.mountains.attack], [60, 70, 50, 70]);
  assert.deepEqual([GROUNDS.forest.charge, GROUNDS.forest.far, GROUNDS.mountains.charge, GROUNDS.hills.reach], [false, false, false, 1]);
  // «одна пуля из двадцати» (Ч48).
  assert.equal(GUNPORT[1], 5);
  const fast = REGIMENT_KINDS.filter((kind) => deeds(kind, eraOf(kind) < 3).some(({ title }) => title === 'Бегом через поле'));
  assert.deepEqual(fast, ['skirmishers', 'sharpshooters']);
  assert.ok((['pikemen', 'knights'] as const).every((kind) => REGIMENTS[kind].armor >= ROLES.plate.armor));
});

test('Летопись: у каждого нанимаемого вида 3–5 коротких записей, каждая со своей зарисовкой, где он стоит', () => {
  for (const kind of REGIMENT_KINDS) {
    const all = deeds(kind, eraOf(kind) < 3);
    assert.ok(all.length >= 3 && all.length <= 5, kind);
    assert.equal(new Set(all.map(({ scene }) => scene)).size, all.length, kind);
    for (const { title, text, scene } of all) {
      const { ours, foes } = SCENES[scene];
      const arm = REGIMENTS[kind].arm;
      assert.ok(ours.some(([who]) => who === 'me' || who === arm), `${kind}: ${title}`);
      assert.ok(foes.length > 0 && text.length <= 125, `${kind}: ${title}`);
    }
  }
  // Стена пик — только у пехоты без ружья; стена форта не ослабляет только гренадеров и гвардию.
  const has = (title: string) => REGIMENT_KINDS.filter((kind) => deeds(kind, eraOf(kind) < 3).some((one) => one.title === title));
  assert.deepEqual(has('Стена пик'), ['pikemen', 'halberdiers']);
  assert.deepEqual(has('Огонь сквозь укрытие'), ['grenadiers', 'guards']);
});

test('Летопись, «Составы» и «Как не надо»: у каждого вида есть и то и другое, советы и ошибки подтверждает расчёт боя, полки — его эпохи', () => {
  for (const kind of REGIMENT_KINDS) {
    const [good, bad] = [squads(kind), slips(kind)];
    for (const [list, fits] of [[good, (n: number) => n >= 7], [bad, (n: number) => n <= 3]] as const) {
      assert.ok(list.length >= 2 && list.length <= PAGE, `${kind}: ${list.length}`);
      assert.equal(new Set(list.map(({ title }) => title)).size, list.length, kind);
      for (const { title, why, ours, foes, wins, scene, fort } of list) {
        assert.ok(fits(wins) && ours.includes(kind) && why.length <= 110, `${kind}: ${title} ${wins}, ${why.length}`);
        assert.ok([...ours, ...foes].every((of) => eraOf(of) <= eraOf(kind)), `${kind}: ${title}`);
        // Пушки форта тоже нарисованы; у взятого одна сбита.
        assert.deepEqual([scene.ours.length, scene.foes.length], [ours.length, foes.length + (fort && wins >= 7 ? fort - 1 : fort)]);
        // На форт без своих орудий не зовём (Ч9).
        if (fort && wins >= 7) assert.ok(ours.some((of) => /Artillery/.test(REGIMENTS[of].arm)), title);
      }
    }
  }
  // Одни пушки в атаку не ходят (просьба автора).
  for (const kind of REGIMENT_KINDS.filter((k) => /Artillery/.test(REGIMENTS[k].arm))) assert.equal(slips(kind)[0]!.title, 'Одни пушки в атаку');
});

test('Как брать форт: войско на каждый уровень — по расчёту боя, в любой эпохе; без пушек — только стрелки и только форт I', () => {
  for (const era of [1, 2, 3, 4]) {
    const hired: Hired = (arm) => kindIn(arm, era) ?? null;
    const rank = siegeRank(hired);
    assert.deepEqual(rank.map(({ plan }) => plan.name).sort(), PLANS.filter(({ arms }) => arms.every(hired)).map(({ name }) => name).sort());
    rank.slice(1).forEach((place, i) => assert.ok(better(rank[i]!, place) <= 0, `${era}: ${place.plan.name}`));
    for (const { plan, forts } of rank) {
      const guns = /Artillery/.test(plan.arms[0]!);
      forts.forEach(({ empty, held }, i) => {
        for (const a of [empty, held]) if (typeof a !== 'string') assert.ok(sizeOf(a) <= BATTLE_LIMIT && (!guns || a.men[0]![1] >= i + 1), `${era}: ${plan.name}`);
        assert.ok(sizeOf(empty) <= sizeOf(held), `${era}: ${plan.name}`);
        if (guns) assert.ok(empty !== 'never', `${era}: ${plan.name}, форт ${i + 1}`);
        else if (i > 0 || plan.arms[0] === 'lanceCavalry') assert.equal(empty, 'never', `${era}: ${plan.name}, форт ${i + 1}`);
      });
    }
  }
  assert.ok(siegeRank((arm) => (arm === 'lineInfantry' ? 'pikemen' : null)).length === 0);
});

test('Улучшение: цепочка — виды рода от старого к новому, цена без ткани, закрытый назван своей наукой', () => {
  const [young, wise] = [party(), party(Object.keys(TECHS))];
  for (const kind of REGIMENT_KINDS) {
    const { steps, heir } = growth(kind, seenOf(young), young.me);
    assert.deepEqual(steps.map(({ of }) => of), REGIMENT_KINDS.filter((k) => REGIMENTS[k].arm === REGIMENTS[kind].arm));
    assert.equal(!!heir, steps.length === 1, kind);
    for (const { of, cost, tech } of steps) {
      const { cloth: _, ...rest } = REGIMENTS[of].cost as Record<string, number>;
      assert.deepEqual(cost, rest, of);
      assert.equal(tech, word('tech', Object.entries(TECHS).find(([, t]) => t.regiment === of)?.[0] ?? '') || null, of);
    }
    assert.ok(growth(kind, seenOf(wise), wise.me).steps.every(({ tech }) => !tech));
  }
});

test('Найм: слова «равных нет», «всех слабее», «не бьёт никого» верны бою', () => {
  const at = (arm: (typeof LINE)[number], era: number) => duel(kindIn(arm, era)!, era);
  for (const arm of LINE)
    ARM_WHY[arm].forEach((why, i) => {
      const kind = kindIn(arm, i + 1);
      assert.equal(!!why, !!kind, `${arm} ${i + 1}`);
      if (!why) return;
      const { beats, fears } = at(arm, i + 1);
      assert.equal(/не бьют никого|слабее всех/.test(why[0]), !beats.length, `силён: ${kind}`);
      assert.equal(/Равных|не уступает никому/.test(why[1]), !fears.length, `слаб: ${kind}`);
      const said = /Удар (\d+)/.exec(why[0])?.[1];
      if (said) assert.equal(REGIMENTS[kind!].melee, Number(said), kind);
    });
  assert.equal(Math.max(...REGIMENT_KINDS.map((k) => REGIMENTS[k].melee)), REGIMENTS.carbineers.melee);
  for (const [big, light] of [['fluyte', 'carrack'], ['indiaman', 'trader'], ['steamship', 'clipper']] as const) assert.ok(SHIPS[big].hull > SHIPS[light].hull && SHIPS[big].holds > SHIPS[light].holds, HULL_TEXT.bigTrader.why[0]);
});

test('Найм: числа в словах об отрядах и рабочих — из правил', () => {
  assert.deepEqual([LEVEL_WORK[1]!.cost, roadWork('g', 'g').cost, PORT_WORK.cost], [{ lumber: 1, castIron: 1 }, { lumber: 1, castIron: 1 }, { lumber: 5, castIron: 5 }], UNIT_TEXT.engineer.needs[1]);
  assert.deepEqual([RAIL_WORK.cost, CARRY.rail], [{ lumber: 1, steel: 1 }, 4], UNIT_TEXT.railBuilder.needs[1]);
  assert.ok(FORT_WORK[2]!.cost.bronze);
  assert.deepEqual(WORKER_LEVELS.map((level) => WORKERS[level].labor), [1, 4, 6, 8], WORKER_TEXT.master.gives[1]);
  assert.deepEqual(WORKERS.apprentice.cost, { paper: 1, money: 100 });
  for (const level of WORKER_LEVELS.slice(1)) assert.deepEqual([WORKERS[level].luxury], WORKER_TEXT[level].needs[0]);
});

test('Найм: ряд раздела держит род, а вид в нём меняет наука; закрытый назван наукой', () => {
  const names = (section: HireSection, p: Party) => roster(section, seenOf(p), p.me);
  const [young, wise] = [party(), party(Object.keys(TECHS))];
  assert.deepEqual(names('Армия', young).map((r) => r.id), [...LINE]);
  assert.deepEqual(names('Армия', wise).map((r) => r.id), [...LINE]);
  assert.deepEqual([eraNow(seenOf(young), young.me), eraNow(seenOf(wise), wise.me)], [1, 4]);
  const heavy = names('Армия', wise).find((r) => r.id === 'heavyInfantry')!;
  assert.deepEqual([heavy.name, heavy.kind], ['тяжёлая пехота', 'гвардия']);
  assert.deepEqual(names('Рабочие', young).map((r) => !!r.tech), [false, true, true, true]);
  for (const section of ['Армия', 'Флот', 'Рабочие', 'Отряды'] as const)
    for (const p of [young, wise]) {
      const all = names(section, p);
      for (const one of all) for (const id of [...one.pals.ids, ...one.up.faces.map((f) => f.id), ...one.down.faces.map((f) => f.id)]) assert.ok(all.some((r) => r.id === id), `${one.id} → ${id}`);
    }
});

test('Найм: «можно ещё» считает все приказы хода вместе, а нехватка называет товар и число', () => {
  const p = party(['apprenticeWorkers'], 3);
  const [levies, pupil] = [{ order: 'enlist', of: 'levies' }, { order: 'train', of: 'apprentice' }] as const;
  assert.deepEqual(costOf(levies), { peasant: 1, cloth: 1 });
  assert.deepEqual(costOf(pupil), { peasant: 1, paper: 1, money: 100 });
  assert.equal(roomFor(scene(p), levies), 3);
  const after = { ...p, draft: withCount(seenOf(p), p.draft, p.me, levies, 3) };
  assert.equal(roomFor(scene(after), levies), 0);
  assert.deepEqual(lackOf(scene(after), levies), { code: 'cloth', n: 1 });
  assert.deepEqual(lackOf(scene(p), { order: 'build', of: 'carrack' }), { code: 'lumber', n: SHIPS.carrack.cost.lumber - 3 });
  assert.equal(lackOf(scene(p), levies), null);
});
