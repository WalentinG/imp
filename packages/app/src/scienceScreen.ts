// Вкладка «Наука»: что изучается и сколько накоплено, что доступно и что оно даёт, что известно.
import type { Game } from '@imp/rules';
import { TECHS, type TechId } from '@imp/rules/content';
import { placesOf } from '@imp/rules/modules/technology';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';
import { checkResearch, mostOf, openTechs, researchPlanOf, science, startOf, stepOf, withResearch } from './researchOrders.ts';
import { gives } from './techText.ts';
import { word } from './words.ts';

export interface ScienceScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

/** Причина отказа без кодов наук. */
const plain = (reason: string): string => reason.replace(/[a-z][A-Za-z]*/g, (code) => word('tech', code)).replace('проектов больше, чем мест', 'все места заняты: снимите проект');
const title = (text: string): HTMLElement => el('h3', { textContent: text });
const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });

export function scienceScreen(first: Party, actions: { draft(next: Draft): void }): ScienceScreen {
  const root = el('section', { className: 'pane' });

  function show(party: Party): void {
    const { me, draft } = party;
    const seen: Game = seenOf(party);
    const own = science(seen, me);
    const plan = researchPlanOf(seen, draft, me) as Partial<Record<TechId, number>>;
    const projects = Object.keys(plan) as TechId[];
    const set = (tech: TechId, money: number | null): void => actions.draft(withResearch(seen, draft, me, tech, money));
    const about = (tech: TechId): HTMLElement => el('span', {}, el('b', { textContent: word('tech', tech) }), ` · цена ${TECHS[tech].price} · ${gives(tech)}`);

    /** Проект плана: накоплено, вклад за ход с «−» и «+», «Снять». */
    function project(tech: TechId): HTMLElement {
      const pay = plan[tech] ?? 0;
      const up = checkResearch(seen, draft, me, tech, pay + stepOf(tech));
      const [less, add] = [button('−', () => set(tech, pay - stepOf(tech))), button('+', () => set(tech, pay + stepOf(tech)))];
      less.disabled = pay === 0;
      add.disabled = !up.ok;
      return el('div', { className: 'row' },
        el('span', {}, about(tech), el('br'), `накоплено ${own.saved[tech] ?? 0} · вклад за ход ${pay} из ${mostOf(tech)}`, !up.ok && pay < mostOf(tech) && el('small', { className: 'warn', textContent: ` — ${plain(up.reason)}` })),
        el('span', { className: 'acts' }, less, add, button('Снять', () => set(tech, null))));
    }

    /** Доступная наука: «Изучать» или причина, почему нельзя добавить её в план. */
    function offer(tech: TechId): HTMLElement {
      const start = startOf(seen, draft, me, tech);
      const go = button('Изучать', () => 'money' in start && set(tech, start.money));
      go.disabled = !('money' in start);
      return el('div', { className: 'row' }, el('span', {}, about(tech), 'reason' in start && el('small', { className: 'warn', textContent: ` — ${plain(start.reason)}` })), el('span', { className: 'acts' }, go));
    }

    fill(root,
      line(`Проектов ${projects.length} из ${placesOf(own.known)} · вклад за ход ${projects.reduce((sum, tech) => sum + (plan[tech] ?? 0), 0)}`),
      line('План держится, пока его не сменить. Открытие — дело случая: чем больше накоплено, тем оно вероятнее.', 'note'),

      title('Изучается'),
      ...projects.map(project),
      projects.length === 0 && line('Ничего не изучается.', 'note'),

      title('Доступно'),
      ...openTechs(seen, draft, me).map(offer),

      title('Известно'),
      line(own.known.map((tech) => word('tech', tech)).join(' · ') || 'Пока ничего.'),
    );
  }

  show(first);
  return { root, show };
}
