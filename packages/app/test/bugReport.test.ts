// «Сообщить об ошибке»: запись партии доходит до Issue и читается обратно той же партией.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { clipText, issueUrl, MARK, packSave, unpackSave } from '../src/bugReport.ts';
import { seenOf } from '../src/draft.ts';
import { sail, sailReach } from '../src/forceOrders.ts';
import { begin, endTurn, findWorld, loadParty, saveParty } from '../src/party.ts';

test('Запись партии в Issue: сжата, влезает в описание и читается той же партией с черновиком', async () => {
  let party = begin(findWorld(1), 'spain');
  const ships = (seenOf(party).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === 'spain').map((s) => s.id);
  party = endTurn(party, [sail('spain', ships, sailReach(seenOf(party), 'spain', []).open[0] ?? { x: 0, y: 0 })]);
  party = { ...party, draft: [sail('spain', ships, 'home')] };
  const packed = await packSave(party);
  const clip = clipText(packed);
  assert.ok(clip.length < 65536, `описание Issue не больше 65536 знаков, а тут ${clip.length}`);
  assert.equal(saveParty(loadParty(await unpackSave(new RegExp(`${MARK}(\\S+)`).exec(clip)![1]!))), saveParty(party));
  // Адрес формы короткий: GitHub не открывает слишком длинные.
  assert.ok(issueUrl(party, '1400×900').length < 4000);
});
