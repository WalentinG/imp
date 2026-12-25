// Экран «Наука»: слева цель и места проектов, справа свиток «Что изучать», на шнуре медали-отборы; окно науки — по лупе.
import { TECH_IDS, isNewWorldTech, type TechId } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import type { Study } from './autoStudy.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { isPc } from './fit.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { openTechs, researchPlanOf, science, studyCost, withResearch, yearOf } from './researchOrders.ts';
import { annals } from './scienceAnnals.ts';
import { scienceCard } from './scienceCard.ts';
import { branches, medals, scienceList, scroll, type Choice } from './scienceList.ts';
import { nameOf, type ScienceScene } from './scienceParts.ts';
import { goalCard, places, signed } from './sciencePlaces.ts';
import { projectOf, techPrice } from './scienceSum.ts';
import { shell, type ShellExits } from './shell.ts';
import { fact, named } from './shellParts.ts';
import { techPicture } from './techFace.ts';

export interface ScienceScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const HELP = ['Места слева — что изучаете сейчас: ‹ и › меняют деньги за ход.', 'Флажки — державы, которые науку уже знают. Чем их больше и чем дольше она известна, тем она дешевле вам.', 'Цель ⚑ ведёт к нужной науке, «Авто» заполняет места само.', 'Чем больше накоплено, тем вернее открытие.'];

export function scienceScreen(first: Party, actions: { draft(next: Draft): void; study(next: Study, draft?: Draft): void }, exits: ShellExits): ScienceScreen {
  const view = shell('science-screen sh-premium', exits);
  const page = el('div', { className: 'sci' });
  let party = first;
  let choice: Choice = { look: 'all', branch: null };
  let card: HTMLElement | null = null;
  let sheet: HTMLElement | null = null;

  const choose = (next: Choice): void => ((choice = next), show(party));
  const close = (): void => {
    card?.remove();
    card = null;
  };
  const fold = (): void => {
    sheet?.remove();
    sheet = null;
  };

  function sceneOf(now: Party): ScienceScene {
    const { me, draft, study: { goal, auto } } = now;
    const seen = seenOf(now);
    const { known, since } = science(seen, me);
    const plan = researchPlanOf(seen, draft, me);
    const open = new Set(openTechs(seen, draft, me));
    const scene: ScienceScene = {
      seen, me, draft, goal, auto, known,
      overseas: newWorld(seen.state.settings).size > 0,
      state: (id) => (known.includes(id) ? 'known' : id in plan ? 'going' : open.has(id) ? 'open' : 'shut'),
      year: (id) => (since?.[id] ? yearOf(seen, since[id]) : null),
      price: (id) => techPrice(seen, me, id),
      project: (id, money) => projectOf(seen, me, id, money),
      put(id, money) {
        const next = withResearch(seen, draft, me, id, money);
        // Ручная правка выключает «Авто».
        if (auto) actions.study({ goal, auto: false }, next);
        else actions.draft(next);
      },
      aim: (id) => actions.study({ goal: goal === id ? null : id, auto }),
      look(id) {
        close();
        card = view.root.firstElementChild!.appendChild(scienceCard(scene, id, close));
      },
      annals() {
        fold();
        sheet = view.root.firstElementChild!.appendChild(annals(scene, fold));
      },
    };
    return scene;
  }

  function autoSwitch({ goal, auto }: Study): HTMLElement {
    const b = named(button('', () => actions.study({ goal, auto: !auto }), 'sci-auto'), auto ? 'Авто: места заполняет компьютер' : 'Авто: места заполняете вы');
    b.role = 'switch';
    b.ariaChecked = String(auto);
    b.append(el('i'));
    return b;
  }

  /** Проект, который откроется вернее прочих. */
  function soon(scene: ScienceScene): (HTMLElement | null)[] | undefined {
    const [best] = (Object.entries(researchPlanOf(scene.seen, scene.draft, scene.me)) as [TechId, number][])
      .map(([id, money]) => ({ id, ...scene.project(id, money) }))
      .filter((p) => p.turns !== null).sort((a, b) => b.chance - a.chance);
    return best && [el('h3', { textContent: 'Скоро' }), el('span', { className: 'sci-soon' }, techPicture(best.id), nameOf(best.id)), el('b', { textContent: `${best.chance}%` })];
  }

  function show(now: Party): void {
    party = now;
    close();
    fold();
    const scene = sceneOf(now);
    const pc = isPc();
    const top = page.querySelector('.sci-list')?.scrollTop ?? 0;
    // Карточка цели на телефоне меняет высоту: список под пальцем стоять должен на месте.
    const at = page.querySelector<HTMLElement>('.sci-list')?.offsetTop ?? 0;
    const same = page.dataset.choice === JSON.stringify(choice);
    page.dataset.choice = JSON.stringify(choice);
    const side = page.querySelector('.sci-branches')?.scrollLeft ?? 0;
    const list = scienceList(scene, choice);
    const filter = branches(scene, choice, (branch) => choose({ look: choice.look === 'way' ? 'all' : choice.look, branch }));
    const looks = medals(choice, (look) => choose({ look, branch: look === 'way' ? null : choice.branch }));
    // На телефоне боковых чисел нет: летопись открывает кнопка в ряду.
    if (!pc) looks.append(named(button(`Изучено ${scene.known.length}`, () => scene.annals(), 'sci-medal'), 'Летопись изученных наук'));
    fill(page,
      el('div', { className: 'sci-left' }, pc && signed(el('i', { className: 'sci-mark', textContent: '⚑' }), 'Цель'), goalCard(scene), pc && signed(el('img', { src: 'art/shell/m_sci.svg', alt: '' }), 'Изучаются'), places(scene)),
      pc ? scroll(filter, list) : el('div', { className: 'sci-right' }, el('div', { className: 'sci-line' }, looks, el('span', { textContent: 'Авто' }), autoSwitch(now.study)), filter, list));
    const all = TECH_IDS.filter((id) => scene.overseas || !isNewWorldTech(id));
    const spent = studyCost(scene.seen, scene.draft, scene.me);
    const next = pc && soon(scene);
    /** Число слева — кнопка к своему списку. */
    const pick = (say: string, go: () => void, node: HTMLElement): HTMLElement => {
      const b = named(button('', go, 'sci-pick'), say);
      b.append(node);
      return b;
    };
    view.show(now, {
      title: 'Наука', page, help: HELP,
      left: [
        pick('Летопись изученных наук', () => scene.annals(), fact(icon('Наука'), scene.known.length, `изучено из ${all.length}`)),
        pick('Показать, что можно изучать', () => choose({ look: 'open', branch: null }), fact(null, all.filter((id) => scene.state(id) === 'open').length, 'можно изучать')),
        fact(icon('money'), spent, 'на науку в ход'),
      ],
      right: pc ? [looks] : [],
      top: pc && el('div', { className: 'sci-summary' },
        el('div', {}, el('h3', { textContent: 'Авто' }), autoSwitch(now.study), el('span', { textContent: now.study.auto ? 'места заполняет компьютер' : 'выбираете вы' })),
        next ? el('div', {}, ...next) : null),
    });
    filter.scrollLeft = side;
    if (same) list.scrollTop = top;
    if (same && !pc && page.parentElement!.scrollTop) page.parentElement!.scrollTop += list.offsetTop - at;
  }

  return { root: view.root, show };
}
