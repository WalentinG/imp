// Приёмка части 9д свода «Новый Свет»: колонизатор против воина. Замер на 24 партиях — npm run balance:newworld, сюда не входит.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadGame, saveGame } from '@imp/rules';
import { HASH, SHOWN, journal, sha, story } from '../tournament/journalNewWorld.ts';
import { GAMES, balanced, colonists } from '../tournament/newWorld.ts';
import { SIX } from '../tournament/maps.ts';

const stories = SHOWN.map((n) => story(n));

test('9д: 24 партии трое на трое, на каждом номере карты роли меняются местами', () => {
  for (let n = 1; n <= GAMES; n += 2) assert.deepEqual([...colonists(n), ...colonists(n + 1)].sort(), [...SIX]);
  for (const power of SIX) assert.equal(Array.from({ length: GAMES }, (_, i) => colonists(i + 1)).filter((own) => own.includes(power)).length, GAMES / 2);
});

test('9д: условие — победитель хотя бы в половине партий и колонизатору из побед 35–65%', () => {
  const duels = (c: number, w: number, none: number) => [...Array(c).fill('colonist'), ...Array(w).fill('warrior'), ...Array(none).fill(null)].map((won) => ({ won }));
  assert.deepEqual([duels(6, 6, 12), duels(11, 9, 4), duels(6, 5, 13), duels(8, 4, 12), duels(4, 8, 12)].map(balanced), [true, true, false, false, false]);
});

test('9д: в партиях есть победы обеих сторон, колония, купленная земля, богатства и область племени, взятая с моря', () => {
  const duels = stories.map((s) => s.duel);
  for (const who of ['colonist', 'warrior'] as const) assert.ok(duels.some((d) => d.won === who), who);
  for (const what of ['colonies', 'bought', 'riches', 'raided'] as const) assert.ok(duels.some((d) => d[what] > 0), what);
});

test('9д: журнал партий прежний', () => {
  assert.equal(sha(journal(stories)), readFileSync(HASH, 'utf8').trim(), 'журнал изменился: если так и задумано, npm run journal:newworld -w @imp/bots -- --update');
});

test('9д: партия через сохранение совпадает точь-в-точь', () => {
  const [, straight] = stories;
  const saved = story(straight!.duel.n, (game) => (game.state.turn % 5 === 0 ? loadGame(saveGame(game)) : game));
  assert.equal(saved.text, straight!.text);
  assert.equal(saveGame(saved.end), saveGame(straight!.end));
});
