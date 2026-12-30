import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unhurried } from '../src/unhurried.ts';

test('Конец хода: сперва показан отклик, потом счёт, ответ не раньше срока; ошибка счёта не теряется', async () => {
  const steps: string[] = [];
  const painted = async (): Promise<void> => void steps.push('кадр');
  const start = performance.now();
  assert.equal(await unhurried(() => (steps.push('счёт'), 7), 60, painted), 7);
  assert.ok(performance.now() - start >= 58);
  assert.deepEqual(steps, ['кадр', 'счёт']);
  await assert.rejects(unhurried(() => { throw new Error('ход'); }, 60, painted), /ход/);
});
