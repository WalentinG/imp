// «Хозяйство», наём отрядов, полков и кораблей: сверху сцена выбранного вида — крупная картинка, род, свойства полосками, цена и «−», число, «+»; снизу ряд всех видов раздела, касание выбирает. Закрытое наукой — оттиском, с именем науки.
import { button, el } from './dom.ts';
import { deal } from './economyHire.ts';
import { GROUPS, type GroupName, type Kind, type Stat } from './economyKinds.ts';
import { countOf } from './economyOrders.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { word } from './words.ts';

/** Кого смотрят в каждом разделе; помнит экран, пока открыта партия. */
export type Chosen = Partial<Record<GroupName, string>>;

/** Полоска свойства: имя, мерная рейка до наибольшего у всех видов, число. */
const bar = ([n, name, max]: Stat): HTMLElement =>
  el('div', { className: 'hbar', role: 'img', title: `${name}: ${n}`, ariaLabel: `${name}: ${n}` },
    el('span', { textContent: name }), el('span', { className: 'hrail' }, Object.assign(el('i'), { style: `width:${Math.round((n * 100) / max)}%` })), el('b', { textContent: String(n) }));

export function hall(scene: Scene, group: GroupName, chosen: Chosen, again: () => void): HTMLElement {
  const { art, order, words, kinds } = GROUPS[group];
  const all = kinds(scene.seen, scene.me);
  // Прежний выбор пропал (вид сменился новым) — первый открытый.
  const now = all.find(({ of }) => of === chosen[group]) ?? all.find(({ tech }) => !tech) ?? all[0]!;
  const count = ({ of }: Kind): number => countOf(scene.seen, scene.draft, scene.me, { order, of });

  const { of, tech, role, stats, spare } = now;
  const name = titled(word(words, of));
  const stage = el('div', { className: tech ? 'stage shut' : 'stage' },
    el('div', { className: 'pic' }, figure(art, of, spare)),
    el('div', { className: 'habout' },
      el('h3', { textContent: name }),
      el('p', { className: 'role', textContent: role }),
      stats.length > 0 && el('div', { className: 'hbars' }, ...stats.map(bar)),
      el('div', { className: 'hdeal' }, ...deal(scene, { order, of }, `нанять: ${word(words, of)}`, tech))));

  const pick = el('div', { className: 'hpick' }, ...all.map((kind) => {
    const n = count(kind);
    const b = button('', () => {
      chosen[group] = kind.of;
      again();
    }, ['opt', kind === now && 'on', kind.tech && 'shut'].filter(Boolean).join(' '));
    b.ariaPressed = String(kind === now);
    b.title = titled(word(words, kind.of)) + (kind.tech ? `, откроет наука «${kind.tech}»` : '');
    b.append(figure(art, kind.of, kind.spare), el('span', { textContent: titled(word(words, kind.of)) }));
    if (kind.tech) b.append(el('i', { className: 'lock' }, icon('Наука')));
    else if (n) b.append(el('b', { className: 'cnt', textContent: `+${n}` }));
    return b;
  }));
  pick.style.setProperty('--in-row', String(all.length));
  return el('div', { className: `hall ${art}` }, stage, pick);
}
