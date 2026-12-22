// «Хозяйство», найм: Казарма, Верфь, Рабочие, Отряды. Вид — hire.css.
import { el } from './dom.ts';
import type { EconomyFrame, PageParts } from './economyFrame.ts';
import { workers } from './economyHire.ts';
import type { GroupName } from './economyKinds.ts';
import { hall, type Chosen } from './economyStage.ts';
import type { Party } from './party.ts';

export type HireSection = 'Рабочие' | GroupName;

export interface HirePage {
  /** `again` — перерисовать экран: выбрали другой вид. */
  parts(party: Party, section: HireSection, frame: EconomyFrame, again: () => void): PageParts;
}

export function hirePage(): HirePage {
  /** Кого смотрят в каждом разделе. */
  const chosen: Chosen = {};
  return {
    parts(party, section, frame, again) {
      const scene = frame.scene(party);
      const body = section === 'Рабочие' ? el('div', { className: 'ebody' }, workers(scene)) : el('div', { className: 'ebody halls' }, hall(scene, section, chosen, again));
      return {
        ...frame.around(scene, party, body),
        help: ['Коснитесь картинки — увидите цену и силу.', '«+» наймёт в этот ход, «−» отменит.', 'Бледное откроет наука — её имя рядом.'],
      };
    },
  };
}
