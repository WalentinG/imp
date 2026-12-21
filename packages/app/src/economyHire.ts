// «Хозяйство», наём: крупная фигура, под ней имя, польза, цена и «−», число, «+». Закрытое наукой — оттиском на бумаге, с именем науки.
import { WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { TECHNOLOGY, trainingOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { check } from './draft.ts';
import type { ArtGroup } from './economyArt.ts';
import { GROUPS, type GroupName } from './economyKinds.ts';
import { fits, leftOf, priceOf, pupilOf } from './economyLimits.ts';
import { countOf, industry, orderWith, withCount, type Line } from './economyOrders.ts';
import { figure, price, science, titled, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { stepper } from './stepper.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

interface Card {
  readonly art: ArtGroup;
  readonly of: string;
  readonly line: Line;
  readonly name: string;
  /** Что делают «−» и «+», для подсказки. */
  readonly deed: string;
  readonly tech: string | null;
  readonly use: HTMLElement;
  readonly spare?: string;
  /** Чего нет сверх цены. */
  readonly lack?: Readonly<Record<string, number>>;
  /** Есть ли такие сейчас; без поля вопрос не стоит. */
  readonly have?: number;
}

function card(scene: Scene, { art, of, line, name, deed, tech, use, spare, lack, have }: Card): HTMLElement {
  const { seen, me, draft } = scene;
  const n = countOf(seen, draft, me, line);
  const cost = { ...priceOf(line), ...lack };
  // Товаров хватает, а «+» закрыт — причину цена не покажет, её говорит `check`.
  const verdict = check(seen, orderWith(seen, draft, me, line, n + 1));
  const why = !tech && !verdict.ok && Object.entries(cost).every(([code, need]) => leftOf(seen, draft, me, code) >= need) && verdict.reason;
  return el('article', { className: ['man', tech && 'shut', n && 'on', have === 0 && 'none'].filter(Boolean).join(' ') },
    figure(art, of, spare),
    el('h3', { textContent: titled(name) }),
    use,
    price(scene, cost, !tech),
    tech ? science(tech) : stepper(n, (to) => fits(seen, draft, me, line, to), (to) => scene.set(withCount(seen, draft, me, line, to)), { name: deed }),
    why && el('p', { className: 'bad', textContent: why }));
}

/** Рабочие: сколько их и труд каждого; крестьян принимают, остальных учат. */
export function workers(scene: Scene): HTMLElement {
  const { seen, me, draft } = scene;
  return row('workers', WORKER_LEVELS.map((level, i) => {
    const { total, sick } = industry(seen).workers[me]![level];
    const open = !i || trainingOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, level);
    const name = word('worker', level);
    const said = `есть ${total}, труд каждого ${WORKERS[level].labor}${sick ? `, больных ${sick}` : ''}`;
    return card(scene, {
      art: 'workers', of: level, name, have: total,
      line: i ? { order: 'train', of: level } : { order: 'recruit', of: '' },
      deed: `${i ? 'обучить' : 'принять'}: ${name}`,
      tech: open ? null : techThat((t) => t.training === level) ?? 'наука',
      // Учить некого — в цене красным тот, кого не хватает.
      lack: i && open && leftOf(seen, draft, me, pupilOf(level)) < 1 ? { [pupilOf(level)]: 1 } : {},
      use: el('div', { className: 'has', role: 'img', title: said, ariaLabel: said },
        el('b', { textContent: String(total) }), sick > 0 && el('small', {}, figure('workers', 'sick'), String(sick)), el('span', {}, icon('work'), String(WORKERS[level].labor))),
    });
  }));
}

/** Ряд карточек: на широком экране до семи в одну строку, больше — в две. */
function row(art: string, cards: HTMLElement[]): HTMLElement {
  const node = el('div', { className: `men ${art}` }, ...cards);
  node.style.setProperty('--in-row', String(cards.length > 7 ? Math.ceil(cards.length / 2) : cards.length));
  return node;
}

/** Отряды, полки или корабли. */
export function recruits(scene: Scene, group: GroupName): HTMLElement {
  const { art, order, words, kinds } = GROUPS[group];
  return row(art, kinds(scene.seen, scene.me).map(({ of, tech, use, spare }) => card(scene, {
    art, of, tech, spare, line: { order, of }, name: word(words, of), deed: `нанять: ${word(words, of)}`,
    use: typeof use === 'string' ? el('p', { textContent: use }) : el('div', { className: 'three' }, ...use.map(([value, name]) => el('span', {}, el('b', { textContent: String(value) }), name))),
  })));
}
