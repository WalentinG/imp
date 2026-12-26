// Полигон боя: лист диспозиции → бой → снова лист. От игры отдельно.
import { loadArt } from './view/art.ts';
import { startBattle } from './view/game.ts';
import { FIELD, STAGE } from './view/layout.ts';
import { showSetup } from './view/setup.ts';

const host = document.getElementById('battle')!;

/** Сцена 1440 × 900 вписывается в окно целиком. На телефоне набок поле берёт всю высоту, планка встаёт сбоку. */
function fit(): void {
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
  const phone = matchMedia('(pointer: coarse)').matches && h < 560 && w > h;
  const k = phone ? h / FIELD.h : Math.min(w / STAGE.w, h / STAGE.h);
  document.documentElement.style.setProperty('--k', String(k));
  document.documentElement.style.setProperty('--sw', `${w / k}px`);
  document.body.classList.toggle('phone', phone);
  document.body.classList.toggle('upright', h > w * 1.15 && w < 800);
}
// Страница не тянется, не увеличивается и не прыгает: поле стоит на месте.
for (const name of ['gesturestart', 'gesturechange', 'dblclick'] as const) document.addEventListener(name, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest('.st-sheet')) e.preventDefault(); }, { passive: false });
addEventListener('resize', fit);
fit();

const open = (): void => showSetup(host, (match) => startBattle(host, match, open));
void loadArt().then(open);
