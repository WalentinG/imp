// Приёмка части 7д: бот-дипломат с пактами («Свод правил — договоры», раздел 11). Журнал — npm run journal:diplomat.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIPLOMAT, SEEDS, playDiplomat } from './journalDiplomat.ts';
import { said } from './lands.ts';
import { twelve } from './twelve.ts';

/** Ходы победы дипломата без пактов, а с ними — по разделу 12 свода: 84, 88 и 81. */
const BEFORE = [98, 92, 88];

SEEDS.forEach((seed, i) =>
  test(`приёмка 7д: партия ${seed} — дипломат с пактами побеждает не позже прежнего ${BEFORE[i]}-го хода`, () => {
    const { events, won } = playDiplomat(twelve(seed));
    assert.ok(won && won <= BEFORE[i]!, `ход победы: ${won}`);
    const pacts = said(events, 'diplomacy/pact');
    assert.ok(pacts.length >= 4 && pacts.every((p) => p.power === DIPLOMAT), `пактов: ${pacts.length}`);
    assert.deepEqual(said(events, 'diplomacy/breach'), []);
  }));
