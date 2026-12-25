// Карта похода в окне «Угроза»: город области со стенами по форту, перед ним свои полки, напротив враг под знаменем — у границы или на кораблях — и красная стрела к городу.
// Рисунки — art/threat (scripts/threat-map.py), вид — threat.css.
import type { RegimentKind } from '@imp/rules/content';
import { regimentsWord } from './battleView.ts';
import { many } from './countryFacts.ts';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import type { Point } from './forceOrders.ts';
import { flagImg } from './signView.ts';
import { fateWord, type Arrival, type City, type Threat } from './threats.ts';
import { powerName } from './words.ts';

export interface Stage {
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  readonly guard: readonly RegimentKind[];
  readonly foes: readonly { readonly foe: string; readonly army: readonly RegimentKind[]; readonly landing: Threat['landing'] }[];
  /** Слово на печати; войны нет — `calm`. */
  readonly fate: string;
  readonly tone: 'doom' | 'risk' | 'safe' | 'calm';
}

/** По сцене на область, в порядке угроз: ответ — по самому опасному врагу, он первый. Потом — кто подошёл без войны. */
export function stagesOf(danger: readonly Threat[], came: readonly Arrival[]): Stage[] {
  const group = <T extends Threat | Arrival>(list: readonly T[]): T[][] => [...new Set(list.map((t) => t.province))].map((p) => list.filter((t) => t.province === p));
  return [
    ...group(danger).map((all): Stage => {
      const t = all[0]!;
      const fate = fateWord(t);
      return { name: t.name, town: t.town, city: t.city, guard: t.guard, foes: all, fate, tone: !t.falls ? 'safe' : fate === 'Не устоит' ? 'doom' : 'risk' };
    }),
    ...group(came).map((all): Stage => ({ name: all[0]!.name, town: all[0]!.town, city: all[0]!.city, guard: all[0]!.guard, foes: all.map((t) => ({ ...t, landing: null })), fate: 'Войны нет', tone: 'calm' })),
  ];
}

const SHOWN = 5;
const rank = (kinds: readonly RegimentKind[], most = SHOWN): HTMLElement => el('div', { className: 'th-rank' }, ...kinds.slice(0, most).map((kind) => figure('regiments', kind)));
const layer = (name: string, className = ''): HTMLElement => el('img', { src: `art/threat/${name}.webp`, alt: '', className });

function camp({ foe, army, landing }: Stage['foes'][number], most: number): HTMLElement {
  const words = [army.length > 0 && `${regimentsWord(army.length)} у границы`, landing && `${many(landing.ships, ['корабль', 'корабля', 'кораблей'])}, до ${landing.room} полков`].filter(Boolean).join(' · ');
  return el('div', { className: `th-camp${landing && !army.length ? ' sea' : ''}` },
    el('div', { className: 'th-host' }, el('span', { className: 'th-pole' }, flagImg(foe)), army.length > 0 && rank(army, most),
      landing && el('div', { className: 'th-rank' }, ...Array.from({ length: Math.min(landing.ships, army.length ? 1 : 2) }, () => figure('ships', landing.kind)))),
    el('div', { className: 'th-tag' }, el('b', { textContent: powerName(foe) }), el('small', { textContent: words })));
}

/** Стрела кистью: сужается к хвосту, остриё — у города. */
const ARROW = '<svg viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true"><path d="M296 30C220 6 130 14 66 54L56 34L4 84L74 98L68 78C134 46 214 34 296 44Z" fill="#a92317" stroke="#5e0f08" stroke-width="2.500" stroke-linejoin="round"/></svg>';

export function threatScene({ name, city, guard, foes, fate, tone }: Stage): HTMLElement {
  const sea = foes.some((f) => f.landing);
  const { kind, fort } = city;
  const walls = (part: string): HTMLElement | null => (fort ? layer(`${part}-f${fort}`, kind.startsWith('capital') ? '' : 'small') : null);
  const arrow = el('div', { className: 'th-arrow' });
  arrow.innerHTML = ARROW;
  return el('div', { className: `th-map ${tone}${sea ? ' shore' : ''}` },
    el('h2', { className: 'th-name', textContent: name }),
    el('div', { className: 'th-foes' }, ...foes.slice(0, 3).map((f) => camp(f, foes.length > 1 ? 3 : SHOWN))),
    arrow,
    el('div', { className: 'th-home' },
      el('div', { className: 'th-city' }, walls('back'), layer(kind), walls('front'), walls('guns')),
      guard.length > 0 && rank(guard, 4),
      el('div', { className: 'th-tag' }, el('b', { textContent: guard.length ? `Ваших ${regimentsWord(guard.length)}` : 'Полков нет' }), fort > 0 && el('small', { textContent: `форт ${fort}` }))),
    el('div', { className: 'th-seal' }, el('span', { textContent: fate })));
}
