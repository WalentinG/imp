// Меню партии: вернуться, звук, сообщить об ошибке, выйти к началу, сдаться. Партия пишется после каждой правки, поэтому «сохранить» отдельно не нужно.
import { reportBug } from './bugReport.ts';
import { button, el, fill } from './dom.ts';
import { endingOf } from './ending.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { setSoundOn, soundOn } from './soundPlayer.ts';

export interface MenuActions {
  toStart(): void;
  /** Сдаться: партия кончается, открывается итог с концом. */
  resign(): void;
}

export interface GameMenu {
  readonly root: HTMLElement;
  open(party: Party): void;
  close(): void;
}

export function gameMenu(actions: MenuActions): GameMenu {
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Меню партии' });
  const root = el('section', { className: 'menu', hidden: true }, sheet);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const act = (text: string, go: () => void, className = ''): HTMLButtonElement => button(text, go, `begin ${className}`.trim());

  return {
    root,
    close,
    open(party) {
      const { year, turn } = party.game.state;
      const over = endingOf(party) !== null;
      // «Сдаться» спрашивает «Точно?» самой кнопкой: второе касание сдаёт.
      const quit = act('Сдаться', () => {
        if (!quit.classList.contains('danger')) return (quit.classList.add('danger'), (quit.textContent = 'Точно сдаться?'));
        close();
        actions.resign();
      });
      const back = act('Вернуться к игре', close, 'main');
      // Форма Issue открывается в новой вкладке, запись партии — в буфере; кнопка говорит, что делать дальше.
      const bug = act('Сообщить об ошибке', () => {
        reportBug(party);
        bug.textContent = 'Запись скопирована — вставьте её в описание';
      }, 'bug');
      // Звук приказов — одной кнопкой; выбор помнит браузер.
      const sound = act(soundOn() ? 'Звук: включён' : 'Звук: выключен', () => {
        setSoundOn(!soundOn());
        sound.textContent = soundOn() ? 'Звук: включён' : 'Звук: выключен';
      }, 'sound');
      fill(sheet,
        el('div', { className: 'lord' }, el('img', { className: 'flag', src: `art/flags/${party.me}.svg`, alt: '' }), el('div', {}, el('b', { textContent: powerName(party.me) }), el('span', { textContent: `${year} год · ход ${turn}` }))),
        el('p', { className: 'kept', textContent: over ? 'Партия окончена' : 'Партия сохраняется сама' }),
        back,
        sound,
        bug,
        act('Выйти к началу', () => (close(), actions.toStart())),
        !over && quit);
      root.hidden = false;
      back.focus();
    },
  };
}
