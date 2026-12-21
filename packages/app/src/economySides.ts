// Поля «Хозяйства», как в книге: слева рабочие и труд, справа еда, роскошь и потери прошлого хода. Числа — из партии, решает всё равно движок.
import type { GameEvent } from '@imp/rules';
import { FOODS, LUXURIES, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { labor, shelfOf } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import { figure, type Scene } from './economyParts.ts';
import { haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { haulView } from './haulView.ts';
import { icon } from './icons.ts';
import { arrived } from './supply.ts';
import { word } from './words.ts';

/** Строка поля: картинка и число; имя — в подсказке. */
function line(pic: HTMLElement | null, n: number | string, said: string, mood = '', came: number | null = null): HTMLElement {
  const quiet = n === 0 && !came ? ' zero' : '';
  return el('div', { className: `sl${quiet}${mood && ` ${mood}`}`, role: 'img', title: said, ariaLabel: said }, pic, el('b', {}, String(n), came !== null && el('small', { className: came ? 'came' : 'came none', textContent: ` +${came}` })));
}

/** Слева: рабочие по уровням, больные, труд. Труд считается с черновиком, поэтому его отдают отдельно — пока тянут ползунок. */
export function workforce(): { root: HTMLElement; show(scene: Scene, draft: Draft): void } {
  const crew = el('div', { className: 'sg' });
  const done = el('i');
  const text = el('b');
  const work = el('div', { className: 'sw', role: 'img' }, icon('work'), text, el('span', {}, done));
  const root = el('aside', { className: 'side left' }, el('h4', { textContent: 'Работники' }), crew, work);
  return {
    root,
    show({ seen, me }, draft) {
      const workers = industry(seen).workers[me]!;
      const sick = WORKER_LEVELS.reduce((n, level) => n + workers[level].sick, 0);
      crew.replaceChildren(
        ...WORKER_LEVELS.map((level) => line(figure('workers', level), workers[level].total, `${word('worker', level)}: ${workers[level].total}, труд каждого ${WORKERS[level].labor}`)),
        line(figure('workers', 'sick'), sick, `больны и не работают: ${sick}`, sick ? 'bad' : ''));
      const { asked, have } = labor(seen, draft, me);
      work.classList.toggle('bad', asked > have);
      work.title = work.ariaLabel = `труд: занято ${asked}, есть ${have}`;
      done.style.height = `${Math.min(100, have ? (asked * 100) / have : 0)}%`;
      text.textContent = `${asked}/${have}`;
    },
  };
}

/** Справа: еда на складе и сколько ртов, роскошь для обученных, умершие от голода в прошлый ход. «+n» у еды — сколько привезли с клеток за прошлый ход: её съели, на складе остаток. Внизу — перевозка этого хода. */
export function provisions({ seen, me, draft }: Scene, events: readonly GameEvent[]): HTMLElement {
  const came = arrived(events, me);
  const workers = industry(seen).workers[me]!;
  const shelf = shelfOf(seen, me);
  const mouths = WORKER_LEVELS.reduce((n, level) => n + workers[level].total, 0);
  const food = FOODS.reduce((n, good) => n + shelf[good], 0);
  const picky = WORKER_LEVELS.reduce((n, level) => n + (WORKERS[level].luxury ? workers[level].total : 0), 0);
  const fed = events.find((e) => e.type === 'industry/fed' && (e.data as { power: string }).power === me);
  const died = (fed?.data as { died?: number } | undefined)?.died ?? 0;
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  return el('aside', { className: 'side right' },
    el('h4', { textContent: 'Еда' }),
    el('div', { className: 'sg' },
      ...FOODS.map((good) => line(figure('goods', good), shelf[good], `${word('good', good)}: на складе ${shelf[good]}, привезли за ход ${came[good] ?? 0}`, '', came[good] ?? 0)),
      line(el('small', { textContent: 'едят' }), mouths, `едят за ход: ${mouths}, еды на складе ${food}; кому не хватит, умрёт`, food < mouths ? 'bad' : '')),
    picky > 0 && el('div', { className: 'sg' },
      ...LUXURIES.map((good) => line(figure('goods', good), shelf[good], `${word('good', good)}: ${shelf[good]}`)),
      line(el('small', { textContent: 'нужно' }), picky, `роскошь обученным: ${picky}; кому не хватит, заболеет`)),
    line(el('span', { className: 'cross', textContent: '✝' }), died, `умерло от голода в прошлый ход: ${died}`, died ? 'bad' : ''),
    el('h4', { className: 'haul-h', textContent: 'Перевозка' }),
    haulView(haul, 4));
}
