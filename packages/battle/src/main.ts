// Полигон боя: лист диспозиции → бой → снова лист. От игры отдельно.
import { loadArt } from './view/art.ts';
import { startBattle } from './view/game.ts';
import { STAGE } from './view/layout.ts';
import { showSetup } from './view/setup.ts';

const host = document.getElementById('battle')!;

/** Сцена 1440 × 900 вписывается в окно целиком. */
function fit(): void {
  const k = Math.min(innerWidth / STAGE.w, innerHeight / STAGE.h);
  document.documentElement.style.setProperty('--k', String(k));
  document.body.classList.toggle('upright', innerHeight > innerWidth * 1.15 && innerWidth < 800);
}
addEventListener('resize', fit);
fit();

const open = (): void => showSetup(host, (match) => startBattle(host, match, open));
void loadArt().then(open);
