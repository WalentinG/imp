// Отдельный мир: правило Ы22 свода «Договоры». Карта — league.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/index.ts';
import { alliedWith, standingOf } from '../src/modules/diplomacy/api.ts';
import { allied, dip, foe, said, step, warring } from './lands.ts';
import { league } from './league.ts';

const peace = (to: string, power: string) => foe(to, 'peace', power);
/** Португалия и Испания в союзе и обе воюют с Францией. */
const duo = (): Game => allied(warring(league(), ['portugal', 'france'], ['spain', 'france']), ['portugal', 'spain']);
const friends = (game: Game): boolean => alliedWith(dip(game), 'portugal', 'spain');

test('Ы22: союзники воевали с одним врагом, один заключил мир, другой нет — союз кончается без штрафа; мир обоих союз не трогает', () => {
  const one = step(duo(), [peace('france', 'portugal'), peace('portugal', 'france')]);
  assert.deepEqual(said(one.events, 'diplomacy/allianceEnded'), [{ power: 'portugal', with: 'spain', reason: 'peace' }]);
  assert.deepEqual([friends(one.game), said(one.events, 'diplomacy/breach'), standingOf(dip(one.game), 'portugal', 'spain')], [false, [], 0]);
  // Помирились оба в один ход — союз цел.
  const both = step(duo(), [peace('france', 'portugal'), peace('portugal', 'france'), peace('france', 'spain'), peace('spain', 'france')]);
  assert.deepEqual([friends(both.game), dip(both.game).wars], [true, []]);
  // Предложили мир, а ответа нет — мира нет и союз цел; чужая война союзнику безразлична.
  assert.equal(friends(step(duo(), [peace('france', 'portugal')]).game), true);
  const other = step(warring(duo(), ['portugal', 'france'], ['spain', 'france'], ['portugal', 'holland']), [peace('holland', 'portugal'), peace('portugal', 'holland')]);
  assert.equal(friends(other.game), true);
  // Враг — малая страна: мир с ней сразу.
  const minor = step(allied(warring(league(), ['portugal', 'alba'], ['spain', 'alba']), ['portugal', 'spain']), [peace('alba', 'portugal')]);
  assert.deepEqual([friends(minor.game), said(minor.events, 'diplomacy/allianceEnded').length], [false, 1]);
});
