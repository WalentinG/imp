// «Хозяйство», раздел «Завод»: что из чего делаем. Вид — plant.css.
import { el } from './dom.ts';
import type { EconomyFrame, PageParts } from './economyFrame.ts';
import { workshops } from './economyWorkshops.ts';
import type { Party } from './party.ts';

export function plantPage(party: Party, frame: EconomyFrame): PageParts {
  const scene = frame.scene(party);
  return {
    ...frame.around(scene, party, el('div', { className: 'ebody make' }, workshops(scene))),
    help: ['Слева сырьё, справа изделие: «+» прибавит, «−» убавит.', 'Бледное откроет наука — её имя рядом.', 'Сырьё и труд списываются сразу, вернуть можно до конца хода.'],
  };
}
