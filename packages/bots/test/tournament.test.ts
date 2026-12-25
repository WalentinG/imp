// Турнир версий: свод «Соперники», Ъ32–Ъ39. Сам турнир — npm run tournament, здесь — его правила.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import type { Game, PowerId } from '@imp/rules';
import { bot, byCountry, first, previous, type Bot } from '../src/index.ts';
import { DEALS, ROUND } from '../tournament/deal.ts';
import { MAPS, MAP_NAMES, SIX, seated } from '../tournament/maps.ts';
import { match, seats, type Match } from '../tournament/match.ts';
import { play } from '../tournament/play.ts';
import { accepted, beats, row, shareIn } from '../tournament/score.ts';

/** Итоги номеров одной карты: пары «победы нового, победы прежнего», остальные из 20 — без победы. */
const results = (map: Match['map'], ...pairs: [number, number][]): Match[] => pairs.map(([won, lost], i) => ({ map, seed: i + 1, won, lost, none: 20 - won - lost }));
const everywhere = (...pairs: [number, number][]): Match[] => MAP_NAMES.flatMap((map) => results(map, ...pairs));
const idle: Bot = () => [];

test('Ъ32: все 20 раздач три на три, каждая держава у нового бота ровно в половине', () => {
  assert.equal(DEALS.length, 20);
  assert.equal(new Set(DEALS.map((d) => [...d].sort().join())).size, 20);
  assert.ok(DEALS.every((d) => new Set(d).size === 3));
  for (const power of SIX) assert.equal(DEALS.filter((d) => d.includes(power)).length, 10);
  // В партии номера играют именно так: за ход каждой версии достаётся по три державы в каждой из 20 партий.
  const asked: [string, PowerId][] = [];
  const spy = (name: string): Bot => (_, power) => (asked.push([name, power]), []);
  match('border', 1, spy('новый'), spy('прежний'), 1);
  assert.equal(asked.length, 120);
  for (const power of SIX) for (const name of ['новый', 'прежний']) assert.equal(asked.filter(([n, p]) => n === name && p === power).length, 10);
});

test('Ъ33: партия у обеих сторон одна и та же: карта без форы и событий, характеры «по стране»', () => {
  const games: Game[] = [];
  const look: Bot = (game, power, character) => (games.push(game), assert.deepEqual(character, byCountry(SIX)[power]), []);
  match('neighbours', 3, look, look, 1);
  const { settings } = MAPS.neighbours(3).state;
  assert.ok(games.every((g) => g.state.settings === games[0]!.state.settings || JSON.stringify(g.state.settings) === JSON.stringify(settings)));
  // Различить стороны по партии нельзя: стартовые склады, науки и полки у всех держав равны.
  const { stock, technology } = seated('neighbours', 3).state.modules as Record<string, Record<PowerId, unknown>>;
  for (const part of [stock!, technology!]) for (const p of SIX) assert.deepEqual(part[p], part[SIX[0]]);
});

test('Ъ34: доля считается среди партий с победой, партии без победы — отдельно', () => {
  assert.equal(shareIn(results('border', [6, 2], [3, 1])).share, 0.75);
  assert.ok(Number.isNaN(shareIn(results('border', [0, 0])).share));
  // Партия на один ход победителя не даёт: все 20 в графе «без победы».
  assert.deepEqual(match('border', 1, idle, idle, 1), { map: 'border', seed: 1, won: 0, lost: 0, none: 20 });
});

test('Ъ35: 55% побед и нижняя граница выше 50%; разброс — по номерам партий', () => {
  const pairs = (n: number, ...some: [number, number][]): [number, number][] => Array.from({ length: n }, (_, i) => some[i % some.length]!);
  assert.equal(beats(everywhere(...pairs(24, [12, 8], [11, 9])), MAP_NAMES), true); // 57,5%, номера похожи
  assert.equal(beats(everywhere(...pairs(24, [11, 9], [10, 9])), MAP_NAMES), false); // граница выше 50%, но доля меньше 55%
  // Доля те же 57,5%, но номера разошлись: то 20 : 0, то 3 : 17, — и граница ниже 50%.
  const wild = everywhere(...pairs(8, [20, 0], [3, 17]));
  assert.equal(shareIn(wild).share, 0.575);
  assert.ok(shareIn(wild).low < 0.5);
  assert.equal(beats(wild, MAP_NAMES), false);
  // Против независимых партий: 25 номеров по 20 одинаковых исходов — это 25 наблюдений, а не 500.
  const { low, high } = shareIn(results('border', ...pairs(25, [20, 0], [0, 20])));
  assert.ok(high - low > 0.38 && high - low < 0.45, `${low}–${high}`);
});

test('Ъ36: три карты; в сумме обыграл, но на одной меньше 45% — не принят', () => {
  assert.deepEqual(MAP_NAMES, ['border', 'islands', 'neighbours']);
  const steady: [number, number][] = Array.from({ length: 10 }, () => [14, 6]);
  const good = everywhere(...steady);
  assert.equal(beats(good, MAP_NAMES), true);
  const weak = (won: number): Match[] => [...good.filter((m) => m.map !== 'islands'), ...results('islands', ...steady.map((): [number, number] => [won, 20 - won]))];
  assert.equal(beats(weak(9), MAP_NAMES), true); // ровно 45%
  assert.equal(beats(weak(8), MAP_NAMES), false);
  assert.equal(beats(good.filter((m) => m.map !== 'islands'), MAP_NAMES), false); // карту не играли
});

test('Ъ37: принят, только если обыграл и прежнюю версию, и первую', () => {
  const win = everywhere([14, 6], [14, 6], [13, 7], [14, 6]);
  const even = everywhere([10, 10], [10, 10]);
  assert.equal(accepted({ previous: win, first: win }, MAP_NAMES), true);
  assert.equal(accepted({ previous: win, first: even }, MAP_NAMES), false);
  assert.equal(accepted({ previous: even, first: win }, MAP_NAMES), false);
});

test('Ъ38: previous и first лежат в пакете и живут сами: нового бота не зовут', () => {
  for (const folder of ['first', 'previous', 'bot']) {
    const dir = new URL(`../src/${folder}/`, import.meta.url);
    for (const file of readdirSync(dir)) {
      const specs = [...readFileSync(new URL(file, dir), 'utf8').matchAll(/from\s+'([^']+)'/g)].map(([, spec]) => spec!);
      // Своя папка, правила и общий тип; previous, пока она та же версия, берёт first целиком.
      const own = folder === 'previous' ? /^(\.\/[a-z]+\.ts|\.\.\/(type|first\/index)\.ts|@imp\/rules.*)$/ : /^(\.\/[a-z]+\.ts|\.\.\/(type|character)\.ts|@imp\/rules.*)$/;
      assert.deepEqual(specs.filter((s) => !own.test(s)), [], `${folder}/${file}`);
    }
  }
  const game = MAPS.border(1);
  for (const version of [first, previous]) assert.ok(version(game, SIX[0]).length > 0);
});

test('Ъ39: строка таблицы заметок — версия, что изменено, доли по картам и по сумме', () => {
  const matches = [...results('border', [12, 8]), ...results('islands', [5, 5]), ...results('neighbours', [3, 1])];
  assert.equal(row('2', 'берег и форты', matches, MAP_NAMES), '| 2 | берег и форты | 60,0% | 50,0% | 75,0% | 58,8% |');
});

test('баланс стран: шесть расстановок по кругу — каждая держава по разу на каждом месте', () => {
  assert.equal(ROUND.length, 6);
  for (const power of SIX) assert.deepEqual(ROUND.map((seatsRow) => seatsRow.indexOf(power)).sort(), [0, 1, 2, 3, 4, 5]);
  // Место — это области, а не имя: у кого третье место, у того области третьей копии; порядок списка держав прежний.
  const owners = (game: Game): Record<string, PowerId> => (game.state.modules.politics as { owners: Record<string, PowerId> }).owners;
  for (const map of MAP_NAMES) {
    const usual = owners(seated(map, 1));
    const turned = seated(map, 1, ROUND[2]);
    assert.deepEqual(turned.state.settings.powers, SIX);
    for (const [province, owner] of Object.entries(usual)) {
      const place = SIX.findIndex((p) => p === owner);
      assert.equal(owners(turned)[province], place < 0 ? owner : ROUND[2]![place], `${map}, ${province}`);
    }
  }
  assert.deepEqual(seats('border', 1, idle, 1), { map: 'border', seed: 1, places: [0, 0, 0, 0, 0, 0], powers: [0, 0, 0, 0, 0, 0], none: 6 });
});

test('приёмка 10а: против себя самой версия 1 берёт ровно половину побед', () => {
  // Одинаковые боты играют 20 раз одну партию, и победитель ровно в 10 раздачах у «нового». Раздачи по одной на сторону: остальные — та же партия.
  // Карта `neighbours` 3: с У5 в десятую часть (26.12.2026) первая версия на `border` до одиннадцатой не побеждает, а здесь — раньше всего, на 110-м ходу.
  const { winner } = play(seated('neighbours', 3), () => first);
  assert.ok(winner);
  const copy: Bot = (game, power) => first(game, power);
  const half = [DEALS.find((d) => d.includes(winner))!, DEALS.find((d) => !d.includes(winner))!];
  for (const mine of half) assert.equal(play(seated('neighbours', 3), (p) => (mine.includes(p) ? first : copy)).winner, winner);
  assert.equal(DEALS.filter((d) => d.includes(winner)).length, DEALS.length / 2);
});
