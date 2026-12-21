// Поля «Хозяйства», как в книге: слева рабочие, больные, умершие от голода и труд, справа еда, роскошь и перевозка — касание открывает окна «Еда» и «Перевозка». Числа — из партии, решает всё равно движок.
import type { GameEvent } from '@imp/rules';
import { FOODS, LUXURIES, WORKERS, WORKER_LEVELS } from '@imp/rules/content';
import { foodBudget } from './foodBudget.ts';
import { headline } from './haul.ts';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { labor, shelfOf } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import { figure, type Scene } from './economyParts.ts';
import { haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { icon } from './icons.ts';
import { arrived } from './supply.ts';
import { word } from './words.ts';

/** Строка поля: картинка и число; имя — в подсказке. */
function line(pic: HTMLElement | null, n: number | string, said: string, mood = '', came: number | null = null): HTMLElement {
  const quiet = n === 0 && !came ? ' zero' : '';
  return el('div', { className: `sl${quiet}${mood && ` ${mood}`}`, role: 'img', title: said, ariaLabel: said }, pic, el('b', {}, String(n), came ? el('small', { className: 'came', textContent: ` +${came}` }) : null));
}

/** Слева: рабочие по уровням, больные, умершие от голода в прошлый ход, труд. Труд считается с черновиком, поэтому его отдают отдельно — пока тянут ползунок. */
export function workforce(): { root: HTMLElement; show(scene: Scene, draft: Draft): void; dead(events: readonly GameEvent[], me: string): void } {
  const crew = el('div', { className: 'sg' });
  let died = 0;
  const done = el('i');
  const text = el('b');
  const work = el('div', { className: 'sw', role: 'img' }, icon('work'), text, el('span', {}, done));
  const root = el('aside', { className: 'eside left' }, el('h4', { textContent: 'Работники' }), crew, work);
  return {
    root,
    show({ seen, me }, draft) {
      const workers = industry(seen).workers[me]!;
      const sick = WORKER_LEVELS.reduce((n, level) => n + workers[level].sick, 0);
      crew.replaceChildren(
        ...WORKER_LEVELS.map((level) => line(figure('workers', level), workers[level].total, `${word('worker', level)}: ${workers[level].total}, труд каждого ${WORKERS[level].labor}`)),
        line(figure('workers', 'sick'), sick, `больны и не работают: ${sick}`, sick ? 'bad' : ''),
        line(el('span', { className: 'cross', textContent: '†' }), died, `умерло от голода в прошлый ход: ${died}`, died ? 'bad' : ''));
      const { asked, have } = labor(seen, draft, me);
      work.classList.toggle('bad', asked > have);
      work.title = work.ariaLabel = `труд: занято ${asked}, есть ${have}`;
      done.style.width = `${Math.min(100, have ? (asked * 100) / have : 0)}%`;
      text.textContent = `${asked}/${have}`;
    },
    dead(events, me) {
      const fed = events.find((e) => e.type === 'industry/fed' && (e.data as { power: string }).power === me);
      died = (fed?.data as { died?: number } | undefined)?.died ?? 0;
    },
  };
}

/** Справа: еда на складе («+n» — сколько привезли с клеток за прошлый ход; не привезли — числа нет) и куда идёт запас в этот ход, роскошь для обученных, перевозка этого хода. Еда и перевозка — кнопки: открывают свои окна. */
export function provisions({ seen, me, draft }: Scene, events: readonly GameEvent[], open: { food(): void; haul(): void }): HTMLElement {
  const came = arrived(events, me);
  const workers = industry(seen).workers[me]!;
  const shelf = shelfOf(seen, me);
  const picky = WORKER_LEVELS.reduce((n, level) => n + (WORKERS[level].luxury ? workers[level].total : 0), 0);
  const { net, lasts } = foodBudget(seen, draft, me);
  const trend = net > 0 ? `+${net}` : net < 0 ? `−${-net}` : '0';
  const trendSaid = net >= 0 ? `за ход запас ${net > 0 ? `растёт на ${net}` : 'не меняется'}` : `за ход запас тает на ${-net}${lasts !== null ? `, хватит на ${lasts}` : ''}`;
  const food = el('button', { type: 'button', className: 'sidebtn', title: `Еда: ${trendSaid}. Коснитесь — расход еды`, ariaLabel: `Еда: ${trendSaid}. Открыть расход еды` },
    el('h4', { textContent: 'Еда' }),
    el('span', { className: 'sg' },
      ...FOODS.map((good) => line(figure('goods', good), shelf[good], `${word('good', good)}: на складе ${shelf[good]}, привезли за ход ${came[good] ?? 0}`, '', came[good] ?? 0))),
    el('span', { className: `trend ${net >= 0 ? 'good' : 'bad'}` }, el('small', { textContent: 'за ход' }), el('b', { textContent: trend })),
    el('small', { className: 'more', textContent: 'Подробно ›' }));
  food.dataset.good = 'food'; // сюда ведёт крестьянин из карточки клетки
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const full = haul.holds > 0 && haul.used >= haul.holds && haul.lost > 0;
  const holdsSaid = `трюмы: перевозка займёт ${haul.used} из ${haul.holds}${full ? ', не хватает' : ''}`;
  const top = headline(haul, 4);
  const carry = el('button', { type: 'button', className: 'sidebtn haul', title: `Перевозка: ${holdsSaid}. Коснитесь — что везут`, ariaLabel: `Перевозка: ${holdsSaid}; пропадёт ${haul.lost}. Открыть перевозку` },
    el('h4', { className: 'haul-h', textContent: 'Перевозка' }),
    el('span', { className: `hh${full ? ' bad' : ''}` }, icon('ship:merchant'), el('b', { textContent: `${haul.used}/${haul.holds}` })),
    top.length > 0 && el('span', { className: 'hg' }, ...top.map((f) => el('span', { className: 'hi' }, figure('goods', f.good), el('b', { textContent: `+${f.land + f.water}` })))),
    !top.length && !haul.lost && el('small', { className: 'hnone', textContent: 'в этот ход пусто' }),
    haul.lost > 0 && el('span', { className: 'hl bad' }, el('b', { textContent: `−${haul.lost}` })));
  food.onclick = open.food;
  carry.onclick = open.haul;
  return el('aside', { className: 'eside right' },
    food,
    picky > 0 && el('div', { className: 'sg' },
      ...LUXURIES.map((good) => line(figure('goods', good), shelf[good], `${word('good', good)}: ${shelf[good]}`)),
      line(el('small', { textContent: 'нужно' }), picky, `роскошь обученным: ${picky}; кому не хватит, заболеет`)),
    carry);
}
