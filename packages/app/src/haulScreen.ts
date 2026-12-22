// Вкладка «Перевозка»: что едет в столицу в этот ход, по суше и морем. Пока заготовка — пустой лист и кнопка к окну трюмов (`holdsWindow.ts`). Вид — haul.css.
import { button } from './dom.ts';
import type { Draft } from './draft.ts';
import type { Party } from './party.ts';
import { shell, type ShellExits } from './shell.ts';
import { emptyNote } from './shellParts.ts';

export interface HaulScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

export interface HaulActions {
  draft(next: Draft): void;
  /** Окно деления трюмов. */
  holds(): void;
}

export function haulScreen(actions: HaulActions, exits: ShellExits): HaulScreen {
  const view = shell('haul-screen', exits);
  return {
    root: view.root,
    show(party) {
      view.show(party, {
        title: 'Перевозка',
        page: emptyNote('ship:merchant', 'Что привезут в этот ход и кому достались трюмы', button('Открыть трюмы', actions.holds, 'sh-gold')),
        help: ['По суше грузы едут сами, морем — в трюмах кораблей, что стоят дома.', 'Свободные трюмы достаются рынку.'],
      });
    },
  };
}
