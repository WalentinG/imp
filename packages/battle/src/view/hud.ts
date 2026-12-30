// Шапка и нижняя планка боя: кнопки, сведения о полке, строка подсказки. Порядок кнопок — как в оригинале.
import { green, specOf, type Battle, type Unit } from '../core/index.ts';
import { ARM, FATE, KIND, skills } from './names.ts';

const ICON: Readonly<Record<string, string>> = {
  next: '<path d="M5 16H26M18 8L26 16L18 24"/>',
  done: '<path d="M6 17L13 24L26 8"/>',
  retreat: '<path d="M9 28V5M9 6H24L20 11L24 16H9"/>',
  auto: '<path d="M16 4L19.5 12.5L28 13L21.5 18.5L23.5 27L16 22.5L8.5 27L10.5 18.5L4 13L12.5 12.5Z"/>',
  lock: '<path d="M9 15H23V27H9ZM12 15V10A4 4 0 0 1 20 10V15"/>',
  help: '<path d="M11 12A5 5 0 1 1 18 16.500C16.500 17.500 16 18.500 16 20M16 25V25.500"/>',
  sound: '<path d="M5 13H10L16 8V24L10 19H5ZM21 12A6 6 0 0 1 21 20M24 8A11 11 0 0 1 24 24"/>',
  exit: '<path d="M13 6H6V26H13M12 16H27M21 10L27 16L21 22"/>',
};
const TITLE: Readonly<Record<string, string>> = {
  next: 'Следующий полк (пробел)', done: 'Полк готов: больше не ходит в этот ход', retreat: 'Отступить всем войском', auto: 'Этот полк ведёт компьютер',
  lock: 'Весь бой ведёт компьютер; нажмите ещё раз, чтобы вернуть себе', help: 'Как вести бой', sound: 'Звук', exit: 'К диспозиции', speed: 'Скорость', end: 'Закончить ход',
};
const svg = (name: string): string => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
const button = (name: string, extra = ''): string => `<button class="bt-btn ${extra}" data-do="${name}" title="${TITLE[name]}" aria-label="${TITLE[name]}">${ICON[name] ? svg(name) : ''}</button>`;

export interface Hud {
  readonly root: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly sheet: HTMLElement;
  title(text: string): void;
  turn(text: string): void;
  crest(power: string): void;
  unit(b: Battle, u: Unit | null): void;
  hot(text: string): void;
  /** Сдвиг поля вбок в пикселях экрана; без числа — прочитать. Дальше краёв не идёт. */
  pan(to?: number): number;
  set(name: string, state: { off?: boolean; lit?: boolean; text?: string }): void;
}

/** Имя полка: вид и номер среди таких же на своей стороне. */
export function unitName(b: Battle, u: Unit): string {
  if (u.gun) return KIND.gun!;
  const same = b.units.filter((x) => x.side === u.side && x.kind === u.kind);
  return u.kind === 'general' || same.length < 2 ? KIND[u.kind]! : `${KIND[u.kind]} · ${same.indexOf(u) + 1}-й полк`;
}

export function makeHud(host: HTMLElement): Hud {
  host.innerHTML = `<div class="bt-stage">
    <header class="bt-head"><b class="bt-title"></b><b class="bt-turn"></b></header>
    <div class="bt-view"><canvas class="bt-field"></canvas></div>
    <footer class="bt-foot">
      <i class="bt-crest"></i>${button('next')}${button('done')}
      <div class="bt-info"><b></b><span></span><p></p><i class="bt-bar"><i></i><i></i><i></i></i></div>
      ${button('retreat')}<span class="bt-pair">${button('auto')}${button('lock')}</span>
      <div class="bt-hot"></div>
      <button class="bt-end" data-do="end" title="${TITLE.end}">Конец хода</button>
      <span class="bt-small"><button class="bt-btn" data-do="speed" title="${TITLE.speed}">×1</button>${button('sound')}${button('help')}${button('exit')}</span>
    </footer>
    <div class="bt-sheet" hidden></div>
  </div>`;
  const q = <T extends HTMLElement>(sel: string): T => host.querySelector<T>(sel)!;
  const info = q('.bt-info');
  let pan = 0;
  return {
    root: q('.bt-stage'), canvas: q<HTMLCanvasElement>('.bt-field'), sheet: q('.bt-sheet'),
    title: (text) => { q('.bt-title').textContent = text; },
    turn: (text) => { q('.bt-turn').textContent = text; },
    crest: (power) => { q('.bt-crest').style.backgroundImage = power === 'tribe' ? '' : `url(art/flags/${power}.svg)`; q('.bt-crest').classList.toggle('tribe', power === 'tribe'); },
    hot: (text) => { q('.bt-hot').textContent = text; },
    pan(to) {
      if (to === undefined) return pan;
      const spare = q('.bt-view').getBoundingClientRect().width - q('.bt-field').getBoundingClientRect().width;
      pan = spare >= 0 ? 0 : Math.min(0, Math.max(spare, to));
      q('.bt-field').style.translate = `${pan / (Number(getComputedStyle(document.documentElement).getPropertyValue('--k')) || 1)}px 0`;
      return pan;
    },
    unit(b, u) {
      info.classList.toggle('empty', !u);
      if (!u) return;
      const s = specOf(b, u);
      info.children[0]!.textContent = unitName(b, u);
      info.children[1]!.textContent = u.fate !== 'ok' ? `${ARM[s.arm]} · ${FATE[u.fate]}` : u.gun ? 'стоит в стене · два встречных выстрела' : skills(u.kind, s.arm, s.fire) || ARM[s.arm]!;
      info.children[2]!.innerHTML = `Огонь <b>${s.fire}</b> Удар <b>${s.melee}</b> Дальн. <b>${s.fire ? s.range : '–'}</b> Броня <b>${s.armor}</b> Ход <b>${s.speed}</b>`;
      const bar = info.children[3]!.children as HTMLCollectionOf<HTMLElement>;
      bar[0]!.style.width = `${green(u)}%`; bar[1]!.style.width = `${u.gray}%`; bar[2]!.style.width = `${u.red}%`;
    },
    set(name, { off, lit, text }) {
      const el = q<HTMLButtonElement>(`[data-do="${name}"]`);
      if (off !== undefined) el.disabled = off;
      if (lit !== undefined) el.classList.toggle('lit', lit);
      if (text !== undefined) el.textContent = text;
    },
  };
}
