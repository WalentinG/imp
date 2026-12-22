// «Хозяйство», раздел «Завод»: что из чего делаем. Вид — plant.css.
import { el } from './dom.ts';
import type { EconomyFrame, PageParts } from './economyFrame.ts';
import { workshops } from './economyWorkshops.ts';
import type { Party } from './party.ts';
import { heading } from './shellParts.ts';

export function plantPage(party: Party, frame: EconomyFrame): PageParts {
  const scene = frame.scene(party);
  const title = heading('Завод');
  title.classList.add('sh-pc');
  return {
    ...frame.around(scene, party, el('div', { className: 'plant' }, title, workshops(scene)), { shelf: 'raw' }),
    help: ['Слева сырьё, справа изделие: «+» прибавит, «−» убавит. По полосе можно вести.', 'Штрихованное держит труд или сырьё, занятое другим.', 'Бледное откроет наука — её имя рядом.', 'Сырьё и труд списываются сразу, вернуть можно до конца хода.'],
  };
}
