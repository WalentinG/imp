// Науки договоров: правила У27–У29 свода «Договоры», по одному тесту на правило. Карта — league.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TECHS, TECH_IDS, type TechId } from '../src/content/index.ts';
import type { Game } from '../src/index.ts';
import { standingOf } from '../src/modules/diplomacy/api.ts';
import { mildWars, unionsOpen } from '../src/modules/technology/api.ts';
import { patch, stocked, studying, tec } from './helpers.ts';
import { allied, dip, foe, standings, step, ties } from './lands.ts';
import { league } from './league.ts';

const wise = (game: Game, ...known: TechId[]): Game => studying(game, { known: ['diplomaticExpertise', ...known] });
const toward = (game: Game, power: string): number => standingOf(dip(game), 'portugal', power);

/** Всё, что нужно знать до науки, вместе с ней. */
function pathTo(id: TechId, seen = new Set<TechId>()): Set<TechId> {
  for (const need of TECHS[id].needs) pathTo(need, seen);
  return seen.add(id);
}

test('У27: «пропаганда» вдвое уменьшает Ы6 и Ы11 за объявление войны; отказ союзнику и штраф за области прежние', () => {
  // Друг Испании — Франция: у них 60.
  const friends = standings(league(), { 'france|spain': 60 });
  const after = (game: Game): number[] => ['france', 'spain', 'holland'].map((p) => toward(step(game, [foe('spain')]).game, p));
  assert.deepEqual(after(friends), [-10, -20, 0]);
  assert.deepEqual(after(wise(friends, 'propaganda')), [-5, -20, 0]); // Ы5 прежнее
  // Пакт с Альбой нарушен: со всеми −15 вместо −30.
  const pacted = patch(league(), 'diplomacy', { ...dip(league()), pacts: [['portugal', 'alba']] });
  assert.deepEqual([pacted, wise(pacted, 'propaganda')].map((g) => toward(step(g, [foe('alba')]).game, 'holland')), [-30, -15]);
  // Война союзнику — тоже объявление войны: −15 со всеми и −20 с жертвой.
  const sworn = allied(wise(league(), 'propaganda'), ['portugal', 'spain']);
  assert.deepEqual(['spain', 'holland'].map((p) => toward(step(sworn, [foe('spain')]).game, p)), [-35, -15]);
  // Малая страна — друг жертвы: −5 вместо −10.
  const alba = ties(wise(league(), 'propaganda'), { relations: { spain: { alba: 50 }, portugal: { alba: 30 } } });
  assert.equal(dip(step(alba, [foe('spain')]).game).relations.portugal!.alba, 25);
  // Отказ на вызов: прежние −30.
  const called = step(sworn, [foe('spain', 'war', 'holland')]).game;
  assert.equal(toward(step(called).game, 'france'), -30);
  // Наука, открытая в тот же ход, войну ещё не удешевляет.
  const eve = studying(stocked(friends, { portugal: { money: 20_000 } }), { known: ['nationalBureaucracy', 'university'], plan: { propaganda: 160 }, saved: { propaganda: 2 * TECHS.propaganda.price - 160 } });
  const late = step(eve, [foe('spain')]).game;
  assert.deepEqual([mildWars(tec(late), 'portugal'), toward(late, 'france')], [true, -10]);
});

test('У28: «национализм» поднимает предел полков в бою (Ч47) и ведёт к «строительству империи»', () => {
  assert.deepEqual(TECHS.nationalism, { needs: ['propaganda', 'masterArtisans', 'modernForts'], tier: 5, price: 1000, boost: 0, slots: 0, levels: {}, credit: 0, discount: 0, battleLimit: 12 });
  assert.deepEqual(TECH_IDS.filter((id) => (TECHS[id].needs as readonly string[]).includes('nationalism')), ['empireBuilding']);
  assert.equal(unionsOpen(tec(wise(league(), 'nationalism')), 'portugal'), false);
});

test('У29: «строительство империи» разрешает звать державы; путь к нему — 23 науки на $11 600', () => {
  assert.deepEqual([unionsOpen(tec(league()), 'portugal'), unionsOpen(tec(wise(league(), 'empireBuilding')), 'portugal')], [false, true]);
  const path = [...pathTo('empireBuilding')];
  assert.deepEqual([path.length, path.reduce((sum, id) => sum + TECHS[id].price, 0)], [23, 11_600]);
});
