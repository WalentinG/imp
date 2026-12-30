// «Хозяйство», найм: Казарма, Верфь, Рабочие, Отряды. Слева портрет выбранного (hirePortrait.ts), справа доска родов (hireBoard.ts), внизу сделка (hireDeal.ts). Вид — hire.css.
import { el } from './dom.ts';
import type { EconomyFrame, PageParts } from './economyFrame.ts';
import { leftOf } from './economyLimits.ts';
import { figure } from './economyParts.ts';
import { isPc } from './fit.ts';
import { board } from './hireBoard.ts';
import { costOf, deal, type Remedy } from './hireDeal.ts';
import { portrait } from './hirePortrait.ts';
import { roster, type HireSection } from './hireRoster.ts';
import type { Party } from './party.ts';
import { heading } from './shellParts.ts';

export type { HireSection } from './hireRoster.ts';

export interface HirePage {
  /** `title` — имя раздела для игрока; `again` — перерисовать экран: выбрали другого. */
  parts(party: Party, section: HireSection, title: string, frame: EconomyFrame, again: () => void, remedy: Remedy): PageParts;
}

const HELP: Readonly<Record<HireSection, string>> = {
  Армия: 'Силён и слаб — равным числом, в полках одной эпохи. Приёмы боя — в «Летописи».',
  Флот: 'Справится или нет — по морскому бою равных чисел одной эпохи.',
  Рабочие: 'Ученик в этот ход не работает.',
  Отряды: 'Отряд встанет у столицы к следующему ходу.',
};

export function hirePage(): HirePage {
  /** Кого смотрят в каждом разделе: род, а не вид — новый вид его не сбивает. */
  const chosen: Partial<Record<HireSection, string>> = {};
  return {
    parts(party, section, title, frame, again, remedy) {
      const scene = frame.scene(party);
      const all = roster(section, scene.seen, scene.me);
      // Коснулись рабочего на свитке — там известен вид, а не род.
      const asked = frame.asked(section);
      const met = all.find(({ id, of }) => id === asked || of === asked);
      if (met) chosen[section] = met.id;
      const now = all.find(({ id }) => id === chosen[section]) ?? all.find(({ tech }) => !tech) ?? all[0]!;
      const pick = (id: string): void => ((chosen[section] = id), again());
      const { root, compare } = portrait(now, all, pick);
      const tiles = board(scene, section, all, now, pick, compare);
      const sale = deal(scene, now, remedy);
      if (isPc()) root.querySelector('.hr-head')!.after(sale);
      const free = Math.max(0, leftOf(scene.seen, scene.draft, scene.me, 'peasant'));
      const around = frame.around(scene, party, root, { price: now.tech ? {} : costOf(now.line), shelf: section === 'Рабочие' ? 'staff' : 'made', man: section === 'Рабочие' ? now.id : undefined });
      return {
        ...around,
        page: isPc() ? el('div', { className: 'hr' }, root, el('section', { className: 'hr-all' }, heading(title), tiles)) : el('div', { className: 'hr' }, root, sale, tiles),
        hot: '', brief: isPc() ? el('span') : el('span', { className: 'hr-free', title: `Свободных крестьян: ${free}` }, figure('workers', 'peasant'), String(free)),
        help: ['Коснитесь картинки — увидите, чем он хорош.', '«+» наймёт в этот ход, «−» отменит.', HELP[section], 'Бледное откроет наука — её имя рядом.'],
      };
    },
  };
}
