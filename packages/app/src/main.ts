// Вход страницы: какой экран показан и когда партия записывается.
import { loadAtlas } from './atlas.ts';
import { gameScreen } from './gameScreen.ts';
import { studied } from './autoStudy.ts';
import { begin, endTurn, resign, type Party } from './party.ts';
import { startScreen } from './startScreen.ts';
import { keep, recall } from './storage.ts';
import { seenOf } from './draft.ts';
import { play as sound } from './soundPlayer.ts';
import { draftSound } from './sounds.ts';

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
      endTurn() {
        now = endTurn(now);
        keep(shelf, now);
        // Ход закончен — колокол; открыли новые земли — следом труба.
        sound('bell');
        if (now.events.some((e) => e.type === 'civilians/discovered' && (e.data as { power?: string }).power === now.me)) sound('fanfare', 1.2);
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
