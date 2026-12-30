// Вход страницы: какой экран показан и когда партия записывается.
import { loadAtlas } from './atlas.ts';
import { gameScreen } from './gameScreen.ts';
import { studied } from './autoStudy.ts';
import { begin, endTurn, resign, rivalOrders, type Party } from './party.ts';
import { startScreen } from './startScreen.ts';
import { keep, recall } from './storage.ts';
import { seenOf } from './draft.ts';
import { play as sound } from './soundPlayer.ts';
import { draftSound, turnSounds } from './sounds.ts';

const app = document.querySelector<HTMLElement>('#app')!;
const shelf = localStorage;

function toStart(): void {
  app.replaceChildren(startScreen({ saved: recall(shelf), resume: play, start: (found, me) => play(begin(found, me), true) }));
}

function play(party: Party, fresh = false): void {
  if (fresh) keep(shelf, party);
  let now = party;
  app.replaceChildren(
    gameScreen(party, {
      rivals: () => rivalOrders(now),
      endTurn(told, rivals) {
        now = endTurn({ ...now, told }, now.draft, rivals);
        keep(shelf, now);
        for (const [name, delay] of turnSounds(now)) sound(name, delay);
        return now;
      },
      setDraft(draft) {
        sound(draftSound(seenOf(now), now.draft, draft));
        now = { ...now, draft };
        keep(shelf, now);
        return now;
      },
      setStudy(study, draft = now.draft) {
        now = studied({ ...now, draft }, study);
        keep(shelf, now);
        return now;
      },
      resign() {
        now = resign(now);
        keep(shelf, now);
        return now;
      },
      setResting(resting) {
        now = { ...now, resting };
        keep(shelf, now);
        return now;
      },
      setAsleep(asleep) {
        sound(asleep.length > now.asleep.length ? 'sleep' : asleep.length < now.asleep.length ? 'wake' : null);
        now = { ...now, asleep };
        keep(shelf, now);
        return now;
      },
      toStart,
    }),
  );
}

// Карта грузится, пока игрок на «Начале»; не вышло — скажет и повторит вкладка «Карта».
loadAtlas().catch(() => {});
toStart();
