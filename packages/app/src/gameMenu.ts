// Меню партии: вернуться, звук, сообщить об ошибке (лист с описанием прямо здесь), скачать журнал, выйти к началу, сдаться. Партия пишется после каждой правки, поэтому «сохранить» отдельно не нужно.
import { sendBug } from './bugReport.ts';
import { button, el, fill } from './dom.ts';
import { endingOf } from './ending.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { setSoundOn, soundOn } from './soundPlayer.ts';

export interface MenuActions {
  toStart(): void;
  /** Скачать журнал всех хранимых партий (`journal.ts`). */
  journal(): Promise<void>;
  /** Сдаться: партия кончается, открывается итог с концом. */
  resign(): void;
}

export interface GameMenu {
  readonly root: HTMLElement;
  open(party: Party): void;
  close(): void;
}

export function gameMenu(actions: MenuActions): GameMenu {
  const sheet = el('div', { className: 'sheet sh-win', role: 'dialog', ariaModal: 'true', ariaLabel: 'Меню партии' });
  const root = el('section', { className: 'menu', hidden: true }, sheet);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  const act = (text: string, go: () => void, className = ''): HTMLButtonElement => button(text, go, `sh-label ${className}`.trim());

  /** Лист «Что случилось?»: поле, «Отправить», «Назад»; набранное не пропадает, пока не ушло. */
  let draft = '';
  const report = (party: Party, back: () => void): void => {
    const field = el('textarea', { className: 'say', rows: 6, maxLength: 5000, value: draft, placeholder: 'Что случилось и что вы ожидали' });
    const note = el('p', { className: 'kept', textContent: 'Запись партии уйдёт вместе с текстом' });
    const send = act('Отправить', () => {
      if (!field.value.trim()) return (note.textContent = 'Опишите, что случилось', field.focus());
      send.disabled = true;
      note.textContent = 'Отправляю…';
      sendBug(party, field.value).then(
        (number) => {
          draft = '';
          fill(sheet, el('p', { className: 'sent', textContent: `Спасибо! Ошибка №${number} записана` }), act('Вернуться к игре', close));
        },
        (error: Error) => ((send.disabled = false), (note.textContent = error.message)),
      );
    });
    field.oninput = () => void (draft = field.value);
    fill(sheet, el('b', { className: 'ask', textContent: 'Что случилось?' }), field, note, send, act('Назад', back));
    field.focus();
  };

  const menu: GameMenu = {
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
      const back = act('Вернуться к игре', close);
      // Ошибку описывают прямо здесь; запись партии уходит вместе с текстом, GitHub игрок не видит.
      const bug = act('Сообщить об ошибке', () => report(party, () => menu.open(party)), 'bug');
      // Звук приказов — одной кнопкой; выбор помнит браузер.
      const sound = act(soundOn() ? 'Звук: включён' : 'Звук: выключен', () => {
        setSoundOn(!soundOn());
        sound.textContent = soundOn() ? 'Звук: включён' : 'Звук: выключен';
      }, 'sound');
      const journal = act('Скачать журнал', () => {
        journal.disabled = true;
        journal.textContent = 'Собираю…';
        actions.journal().then(() => 'Журнал скачан', () => 'Не вышло — ещё раз').then((said) => ((journal.disabled = false), (journal.textContent = said)));
      }, 'journal');
      fill(sheet,
        el('div', { className: 'lord' }, el('img', { className: 'flag', src: `art/flags/${party.me}.svg`, alt: '' }), el('div', {}, el('b', { textContent: powerName(party.me) }), el('span', { textContent: `${year} год · ход ${turn}` }))),
        el('p', { className: 'kept', textContent: over ? 'Партия окончена' : 'Партия сохраняется сама' }),
        back,
        sound,
        bug,
        journal,
        act('Выйти к началу', () => (close(), actions.toStart())),
        !over && quit);
      root.hidden = false;
      back.focus();
    },
  };
  return menu;
}
