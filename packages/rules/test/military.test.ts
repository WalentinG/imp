// Военные науки: правила У23–У26 и Ш12 свода «Армия и бой», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTribal, GUNS, REGIMENTS, TECHS, TECH_IDS, type Bundle, type GunKind, type RegimentKind, type TechId } from '../src/content/index.ts';
import { resolveTurn, validate, type Game, type Order } from '../src/index.ts';
import { battle } from '../src/modules/army/battle.ts';
import { gunsOf, levelCap, railTerrain } from '../src/modules/technology/api.ts';
import { front, go, hit } from './front.ts';
import { said } from './lands.ts';
import { arm, civ, duo, ind, patch, pol, shelf, solo, staff, stocked, studying, tec } from './helpers.ts';
import { CIVIL } from './scholar.ts';

const P = 'portugal';
const PLENTY = { stock: { start: { cloth: 20, castIron: 20, bronze: 20, lumber: 20, horses: 20, steel: 20, grain: 100 } } };
const camp = (known: TechId[]): Game => studying(staff(solo(PLENTY), { peasant: 10 }), { known });
const enlist = (kind: RegimentKind, power = P): Order => ({ power, order: 'enlist', kind, count: 1 });
const why = (game: Game, order: Order): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};

/** Наука → вид полка, по таблицам разделов 2 и 7. */
const OPENS: Partial<Record<TechId, RegimentKind>> = {
  organisedRegiments: 'lancers', improvedInfantryTactics: 'calivermen', improvedIronWeapons: 'halberdiers', weaponCraftsmanship: 'musketeers',
  recruitSteppeHorsemen: 'cossacks', improvedCavalryTactics: 'harquebusiers', horseArtillery: 'horseArtillery', siegeEngineering: 'royalArtillery',
  earlyRifles: 'skirmishers', bayonet: 'regulars', explosives: 'grenadiers', hussars: 'hussars',
  improvedCavalryWeapons: 'cuirassiers', artilleryTactics: 'lightArtillery', heavyArtillery: 'heavyArtillery',
  longRangeRifles: 'sharpshooters', needleGun: 'rifleInfantry', eliteTraining: 'guards', scouting: 'scouts',
  repeatingCarbines: 'carbineers', fieldArtillery: 'fieldArtillery', highGradeSteel: 'siegeArtillery',
};

test('таблица раздела 2: свойства и цены полков эпох 2–4', () => {
  const rows: [RegimentKind, string, number, number, number, number, number, Bundle][] = [
    ['calivermen', 'lightInfantry', 3, 2, 5, 5, 4, { cloth: 1, bronze: 1 }], ['halberdiers', 'lineInfantry', 0, 7, 1, 6, 4, { cloth: 1, castIron: 1 }],
    ['musketeers', 'heavyInfantry', 7, 2, 4, 4, 3, { cloth: 1, bronze: 2 }], ['cossacks', 'lightCavalry', 0, 5, 1, 5, 8, { cloth: 1, horses: 1 }],
    ['lancers', 'lanceCavalry', 0, 8, 1, 5, 6, { cloth: 1, castIron: 1, horses: 1 }], ['harquebusiers', 'heavyCavalry', 2, 6, 3, 5, 6, { cloth: 1, bronze: 1, horses: 1 }],
    ['horseArtillery', 'lightArtillery', 5, 2, 7, 2, 3, { lumber: 1, bronze: 2, horses: 1 }], ['royalArtillery', 'heavyArtillery', 9, 2, 8, 2, 2, { lumber: 1, bronze: 3 }],
    ['skirmishers', 'lightInfantry', 4, 3, 5, 6, 6, { cloth: 2, steel: 1 }], ['regulars', 'lineInfantry', 7, 7, 5, 5, 4, { cloth: 1, steel: 2 }],
    ['grenadiers', 'heavyInfantry', 10, 8, 5, 5, 4, { cloth: 2, steel: 2 }], ['hussars', 'lightCavalry', 2, 8, 3, 6, 11, { cloth: 1, steel: 1, horses: 1 }],
    ['cuirassiers', 'heavyCavalry', 5, 13, 3, 5, 9, { cloth: 1, steel: 2, horses: 1 }], ['lightArtillery', 'lightArtillery', 8, 3, 9, 3, 4, { lumber: 1, steel: 2, horses: 1 }],
    ['heavyArtillery', 'heavyArtillery', 13, 2, 10, 2, 3, { lumber: 1, steel: 4 }],
    ['sharpshooters', 'lightInfantry', 5, 4, 7, 7, 7, { cloth: 2, steel: 2 }], ['rifleInfantry', 'lineInfantry', 9, 9, 6, 6, 4, { cloth: 1, steel: 3 }],
    ['guards', 'heavyInfantry', 12, 10, 6, 6, 4, { cloth: 2, steel: 3 }], ['scouts', 'lightCavalry', 5, 11, 5, 6, 11, { cloth: 1, steel: 1, horses: 1 }],
    ['carbineers', 'heavyCavalry', 7, 17, 5, 5, 9, { cloth: 1, steel: 2, horses: 1 }], ['fieldArtillery', 'lightArtillery', 10, 3, 11, 4, 5, { lumber: 1, steel: 3, horses: 1 }],
    ['siegeArtillery', 'heavyArtillery', 17, 2, 12, 3, 3, { lumber: 1, steel: 5 }],
  ];
  assert.deepEqual(Object.entries(REGIMENTS).filter(([kind]) => !isTribal(kind)).slice(7).map(([kind, r]) => [kind, r.arm, r.fire, r.melee, r.range, r.armor, r.speed, r.cost]), rows);
  // Ч15 — только о тяжёлой артиллерии: конная бьёт ополчение на 30 и в первом раунде поля, и во втором.
  const gun = { id: 'gun', kind: 'horseArtillery', losses: 0, points: 0 } as const;
  assert.deepEqual([battle([gun], [{ id: 'foe', kind: 'levies', losses: 0, points: 0 }], 0).won, battle([gun], [{ id: 'foe', kind: 'levies', losses: 0, points: 0 }], 0).rounds], [true, 2]);
});

test('У23: полк эпох 2–4 открывает своя наука', () => {
  assert.deepEqual(Object.fromEntries(TECH_IDS.filter((id) => TECHS[id].regiment).map((id) => [id, TECHS[id].regiment])), OPENS);
  for (const [tech, kind] of Object.entries(OPENS) as [TechId, RegimentKind][]) {
    assert.equal(why(camp(TECH_IDS.filter((id) => id !== tech)), enlist(kind)), 'нужна наука', kind);
    assert.equal(why(camp([tech]), enlist(kind)), null, kind);
  }
  const { game } = resolveTurn(camp(['horseArtillery']), [enlist('horseArtillery')]);
  assert.deepEqual(arm(game).map((r) => r.id), ['portugal-horseArtillery-1']);
  // Чужая наука не помогает.
  assert.equal(why(studying(duo(PLENTY), { known: ['horseArtillery'] }, 'spain'), enlist('horseArtillery')), 'нужна наука');
});

test('У24: с новым видом рода прежний не нанять; последний вид нанимается всегда', () => {
  const open = (known: readonly TechId[]): string[] => (Object.keys(REGIMENTS) as RegimentKind[]).filter((kind) => why(camp([...known]), enlist(kind)) === null);
  assert.deepEqual(open([]), ['levies', 'pikemen', 'arquebusiers', 'bowmen', 'squires', 'knights', 'culverin']);
  assert.equal(why(camp(['improvedIronWeapons']), enlist('pikemen')), 'вид устарел');
  assert.deepEqual(open(['improvedIronWeapons']), ['levies', 'arquebusiers', 'bowmen', 'squires', 'knights', 'culverin', 'halberdiers']);
  // Всё дерево: лучники и уланы остались последними в своём роде.
  assert.deepEqual(open(TECH_IDS), ['bowmen', 'lancers', 'sharpshooters', 'rifleInfantry', 'guards', 'scouts', 'carbineers', 'fieldArtillery', 'siegeArtillery']);
});

test('У25: пушки меняются сразу во всех фортах державы, бесплатно; у малых стран и ничьих областей — королевские', () => {
  assert.deepEqual([GUNS.heavy, GUNS.siege], [{ fire: 13, range: 11, armor: 2 }, { fire: 17, range: 13, armor: 3 }]);
  // Область 3 Испании с фортом уровня 1 и ничья область 8: каливермены с конной артиллерией берут королевскую пушку, тяжёлую — уже нет: она разбивает заслон раньше.
  const storm = (to: number, from: number, known: TechId[], wise = 'spain'): boolean => {
    const game = studying(front([['portugal', 'calivermen', from], ['portugal', 'horseArtillery', from]], { fort: 1 }), { known }, wise);
    return said(resolveTurn(game, [hit(to, 'portugal-calivermen-1', 'portugal-horseArtillery-1')]).events, 'army/battle')[0].won;
  };
  const HEAVY: TechId[] = ['heavyEmplacedArtillery'];
  assert.deepEqual([storm(3, 2, []), storm(3, 2, HEAVY), storm(3, 2, HEAVY, 'france')], [true, false, true]);
  assert.equal(storm(8, 7, HEAVY), true);
  const science = tec(studying(duo(), { known: [...HEAVY, 'emplacedSiegeGuns'] }));
  assert.deepEqual([gunsOf(science, P), gunsOf(science, 'spain'), gunsOf(science, 'alba'), gunsOf(science, null)], ['siege', 'royal', 'royal', 'royal']);
});

test('таблица раздела 12: сколько полков на какой форт', () => {
  const taken = (fort: number, guns: GunKind, army: Partial<Record<RegimentKind, number>>): boolean =>
    battle(Object.entries(army).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ id: `${kind}-${i}`, kind: kind as RegimentKind, losses: 0, points: 0 }))), [], fort, guns).won;
  const rows: [number, GunKind, Partial<Record<RegimentKind, number>>, boolean][] = [
    // Эпоха 1: пушка на уровень форта и по два пикинёра на пушку — на одного меньше уже мало.
    [1, 'royal', { pikemen: 2, culverin: 1 }, true], [1, 'royal', { pikemen: 1, culverin: 1 }, false], [2, 'royal', { pikemen: 4, culverin: 2 }, true], [2, 'royal', { pikemen: 3, culverin: 2 }, false],
    [3, 'royal', { pikemen: 6, culverin: 3 }, true], [3, 'royal', { pikemen: 5, culverin: 3 }, false],
    // Эпоха 2: алебардист держит королевскую пушку дольше.
    [2, 'royal', { halberdiers: 2, horseArtillery: 2 }, true], [2, 'royal', { halberdiers: 1, horseArtillery: 2 }, false], [3, 'royal', { halberdiers: 4, royalArtillery: 3 }, true],
    // Эпохи 3 и 4: пушки форта бьют раньше и сильнее; тяжёлая артиллерия встаёт на раунд позже лёгкой, и полков с ней нужно больше.
    [1, 'heavy', { regulars: 3, lightArtillery: 1 }, true], [2, 'heavy', { regulars: 5, lightArtillery: 2 }, true], [3, 'heavy', { regulars: 7, lightArtillery: 3 }, true], [3, 'heavy', { regulars: 6, lightArtillery: 3 }, false],
    [2, 'heavy', { regulars: 7, heavyArtillery: 2 }, true], [3, 'heavy', { regulars: 7, heavyArtillery: 3 }, false], // форт 3 тяжёлой нужно 13 полков, а в бою десять (Ч47)
    [1, 'siege', { rifleInfantry: 3, fieldArtillery: 1 }, true], [2, 'siege', { rifleInfantry: 5, fieldArtillery: 2 }, true], [3, 'siege', { rifleInfantry: 7, fieldArtillery: 3 }, true], [3, 'siege', { rifleInfantry: 6, fieldArtillery: 3 }, false],
    // Без заслона пушка разбивает орудия на подходе (Ч49): две конные артиллерии форт 1 не берут, три берут.
    [1, 'royal', { horseArtillery: 2 }, false], [1, 'royal', { horseArtillery: 3 }, true],
  ];
  for (const [fort, guns, army, won] of rows) assert.equal(taken(fort, guns, army), won, `${fort} ${guns} ${JSON.stringify(army)}`);
});

test('У26: динамит открывает рельсы в горах, безопасная лампа — уголь 4', () => {
  const known = (list: readonly TechId[]) => tec(camp([...list]));
  const without = (id: TechId): TechId[] => TECH_IDS.filter((t) => t !== id);
  assert.deepEqual([railTerrain(known(without('dynamite')), P).includes('M'), railTerrain(known(TECH_IDS), P).includes('M')], [false, true]);
  assert.deepEqual([levelCap(known(without('safetyLamp')), P, 'coal'), levelCap(known(TECH_IDS), P, 'coal')], [3, 4]);
});

test('Ш12: улучшение — до новейшего вида рода за цену без ткани и крестьянина; потери остаются, платят в фазе 0, вид меняется в production', () => {
  const upgrade = (...regiments: string[]): Order => ({ power: P, order: 'upgrade', regiments });
  const [pike, bow] = ['portugal-pikemen-1', 'portugal-bowmen-1'];
  const RIFLES: TechId[] = ['improvedIronWeapons', 'bayonet'];
  const stand = (known: TechId[], steel = 9): Game => stocked(studying(front([[P, 'pikemen', 1, 40], [P, 'bowmen', 1], [P, 'pikemen', 2]]), { known }), { [P]: { steel, cloth: 0 } });
  const { game, events } = resolveTurn(stand(RIFLES), [upgrade(pike)]);
  // Сразу через вид; сыт и отдохнул: 40 − 10. Имя прежнее.
  assert.deepEqual(arm(game)[0], { ...arm(stand(RIFLES))[0], kind: 'regulars', losses: 30 });
  assert.deepEqual(said(events, 'stock/spent')[0].cost, { steel: 2 });
  assert.deepEqual(said(events, 'army/upgraded'), [{ power: P, regiment: pike, kind: 'regulars' }]);
  assert.equal(ind(game).workers[P]!.peasant.total, ind(resolveTurn(stand(RIFLES), []).game).workers[P]!.peasant.total);
  assert.deepEqual([why(stand([]), upgrade(pike)), why(stand(RIFLES), upgrade(bow)), why(game, upgrade(pike))], Array(3).fill('новее вида нет'));
  assert.equal(why(stand(RIFLES), upgrade('portugal-knights-1')), 'нет такого полка');
  assert.equal(why(stand(RIFLES), upgrade(pike, pike)), 'полк повторяется');
  assert.equal(why(stand(RIFLES, 3), upgrade(pike, 'portugal-pikemen-2')), 'не хватает материалов');
  // Один приказ на полк: первый — переход, улучшение отпадает, денег за него не берут.
  const busy = resolveTurn(stand(RIFLES), [go(2, pike), upgrade(pike)]);
  assert.deepEqual([said(busy.events, 'army/orderDropped').map((d) => d.reason), said(busy.events, 'army/upgraded'), shelf(busy.game).steel], [['полку уже отдан приказ'], [], 9]);
  // Два приказа, а стали на один; полк погиб в бою этого хода — материалы пропали.
  const poor = resolveTurn(stand(RIFLES, 3), [upgrade(pike), upgrade('portugal-pikemen-2')]);
  assert.deepEqual([said(poor.events, 'army/orderDropped').map((d) => d.reason), arm(poor.game).map((r) => r.kind)], [['не хватило материалов'], ['regulars', 'bowmen', 'pikemen']]);
  // В области 8, одной среди чужих, бежать полку некуда (Ч19).
  const post = front([[P, 'pikemen', 8], ['spain', 'knights', 3], ['spain', 'knights', 3], ['spain', 'knights', 3]]);
  const raid = patch(patch(post, 'civilians', { ...civ(post), forts: {} }), 'politics', { ...pol(post), owners: { ...pol(post).owners, 8: P } });
  const lost = resolveTurn(stocked(studying(raid, { known: RIFLES }), { [P]: { steel: 9 } }), [upgrade(pike), hit(8, 'spain-knights-1', 'spain-knights-2', 'spain-knights-3')]);
  assert.deepEqual([said(lost.events, 'army/orderDropped').map((d) => d.reason), shelf(lost.game).steel], [['полк погиб'], 7]);
});

test('учёные боты учат прежние 43 науки: военных в их списке нет', () => {
  assert.equal(CIVIL.length, 43);
  assert.deepEqual(CIVIL.filter((id) => TECHS[id].regiment || TECHS[id].needs.some((need) => !CIVIL.includes(need))), []);
  assert.deepEqual(TECH_IDS.slice(43)[0], 'organisedRegiments');
});

test('Ш15: распущенный полк уходит в production — без возврата материалов и крестьянина, не ест; чужого не распустить', () => {
  const demob = (...regiments: string[]): Order => ({ power: P, order: 'demob', regiments });
  const [pike, bow] = ['portugal-pikemen-1', 'portugal-bowmen-1'];
  const game = front([[P, 'pikemen', 1], [P, 'bowmen', 1]]);
  const [gone, kept] = [resolveTurn(game, [demob(pike)]), resolveTurn(game, [])];
  assert.deepEqual(arm(gone.game).filter((r) => r.owner === P).map((r) => r.id), [bow]);
  assert.deepEqual(said(gone.events, 'army/disbanded'), [{ power: P, regiment: pike }]);
  assert.deepEqual([said(gone.events, 'army/died').length, said(gone.events, 'stock/spent').length], [0, said(kept.events, 'stock/spent').length]);
  assert.equal(ind(gone.game).workers[P]!.peasant.total, ind(kept.game).workers[P]!.peasant.total);
  const mouths = (events: typeof gone.events): number => Object.values(said(events, 'army/fed').find((d) => d.power === P)!.eaten as Bundle).reduce((n, x) => n + (x ?? 0), 0) + (said(events, 'army/fed').find((d) => d.power === P)!.hungry as number);
  assert.equal(mouths(kept.events) - mouths(gone.events), 1);
  assert.deepEqual([why(game, demob('spain-pikemen-1')), why(game, demob(pike, pike)), why(game, demob(pike))], ['нет такого полка', 'полк повторяется', null]);
  // Один приказ за ход: первый действует, второй отпадает.
  assert.equal(said(resolveTurn(game, [demob(pike), demob(pike, bow)]).events, 'army/orderDropped').length, 1);
});
