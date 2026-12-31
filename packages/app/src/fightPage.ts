// Лист «Бои» итога хода, как в Imperialism II: сверху красное полотно с двумя сторонами, под ним карта с мечами; касание мечей или стрелка — другой бой. Вид — report.css.
import type { AtlasView } from './atlasView.ts';
import { button, el } from './dom.ts';
import { seenOf } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { scoreOf, type Camp, type Crew, type Fight } from './fights.ts';
import { isPc } from './fit.ts';
import { many } from './countryFacts.ts';
import type { Fate } from './battleView.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import type { ShellParts } from './shell.ts';
import { flagImg } from './signView.ts';
import { standing } from './standing.ts';
import { landColor } from './standingView.ts';
import { named } from './shellParts.ts';
import { powerName, word } from './words.ts';

const FATE: Readonly<Record<Crew['group'], Readonly<Record<Fate, string>>>> = {
  regiments: { dead: 'погибли', entered: 'вошли', fled: 'отступили', held: 'устояли', spare: 'в запасе' },
  ships: { dead: 'на дне', entered: 'в строю', fled: 'отход', held: 'в строю', spare: 'в строю' },
};

function crew({ group, kind, n, before, after, fate, medal }: Crew): HTMLElement {
  const [was, now] = [el('i', { className: 'was' }), el('i', { className: 'now' })];
  [was.style.width, now.style.width] = [`${before}%`, `${after}%`];
  const name = titled(word(group === 'ships' ? 'ship' : 'regiment', kind));
  const said = FATE[group][fate];
  return named(el('div', { className: `rp-crew ${fate}` },
    el('div', { className: 'rp-fig' }, figure(group, kind), n > 1 && el('b', { textContent: `×${n}` }), medal && el('em', { textContent: '★' })),
    el('div', { className: 'rp-fate' }, el('b', { textContent: name }), el('span', { className: 'rp-hp' }, was, now), el('span', { textContent: fate === 'dead' ? said : `${after}% · ${said}` }))),
  `${name}: сила ${before}% → ${after}%, ${said}${medal ? ', медаль' : ''}`);
}

const camp = ({ who, name, role, toll, crews }: Camp): HTMLElement => el('div', { className: 'rp-camp' },
  el('div', { className: 'rp-who' }, who ? flagImg(who) : null, el('b', { textContent: titled(name) }), el('span', { textContent: role }), el('em', { textContent: toll })),
  el('div', { className: 'rp-crews' }, ...crews.map(crew)));

export interface FightTurn {
  readonly fights: readonly Fight[];
  readonly at: number;
  go(at: number): void;
}

/** Части каркаса: полотно боя, карта с мечами, на ПК по бокам — счёт областей и потери. */
export function fightPage(party: Party, atlas: AtlasView, { fights, at, go }: FightTurn): Pick<ShellParts, 'top' | 'page' | 'left' | 'right'> {
  const seen = seenOf(party);
  const fight = fights[at]!;
  const turn = (step: number, text: string, name: string): HTMLElement | null => {
    if (fights.length < 2) return el('i');
    const b = button(text, () => go((at + step + fights.length) % fights.length), 'rp-turn');
    b.ariaLabel = name;
    return b;
  };
  const top = el('div', { className: 'rp-cloth' },
    el('div', { className: 'rp-title' }, turn(-1, '‹', 'Прошлый бой'),
      el('div', {}, el('h3', { textContent: fight.place }), el('p', { className: fight.tone }, fight.verdict, fights.length > 1 && el('small', { textContent: ` · бой ${at + 1} из ${fights.length}` }))),
      turn(1, '›', 'Следующий бой')),
    !!fight.goods && el('div', { className: 'rp-loot' }, ...Object.entries(fight.goods).map(([good, n]) => named(el('span', { className: 'rp-chip' }, figure('goods', good), el('b', { textContent: String(n) })), `${titled(word('good', good))}: ${n}`)), el('small', { textContent: fight.note ?? '' })),
    el('div', { className: 'rp-camps' }, ...fight.camps.map(camp)));

  const { taken, gone, mine, theirs } = scoreOf(fights);
  const { needed, powers } = standing(party);
  const fact = (pic: HTMLElement | null, n: string, say: string, tone: string): HTMLElement => el('div', { className: 'rp-fact' }, pic, el('b', { className: tone, textContent: n }), el('small', { textContent: say }));
  // Дрались только чужие — своих потерь не было и считать нечего.
  const score = fights.every((f) => f.tone === 'far') ? [] : [
    taken > 0 && fact(icon('capital'), `+${taken}`, 'взяли', 'gain'),
    gone > 0 && fact(icon('capital'), `−${gone}`, 'потеряли', 'loss'),
    fact(icon('arm:lineInfantry'), String(mine), 'погибло у нас', mine ? 'loss' : ''),
    fact(icon('arm:heavyInfantry'), String(theirs), 'погибло у врага', theirs ? 'gain' : ''),
  ];
  const race = [...powers].sort((a, b) => b.held - a.held).map(({ id, held }) => named(el('div', { className: `rp-power${id === party.me ? ' me' : ''}` }, flagImg(id), el('b', { textContent: String(held) })), `${powerName(id)}: ${many(held, ['область', 'области', 'областей'])} из ${needed}`));

  atlas.show({
    seen, me: party.me, world: fight.overseas ? 'new' : 'old', picked: party.me, color: landColor(seen), ...(fight.cell ? { near: fight.cell } : {}),
    marks: fights.flatMap((f, i) => {
      if (!f.cell || f.overseas !== fight.overseas) return [];
      const b = button('', () => go(i), `rp-swords ${f.tone}${i === at ? ' on' : ''}`);
      b.append(el('img', { src: 'art/countries/war.webp', alt: '' }));
      return [{ ...f.cell, node: named(b, `${f.place}: ${f.verdict.toLowerCase()}`) }];
    }),
  });
  return {
    top, left: [el('small', { className: 'rp-goal', textContent: `Областей до победы — ${needed}` }), ...race], right: score,
    page: el('div', { className: 'rp-field' }, el('div', { className: 'c-map rp-map' }, atlas.root), !isPc() && score.length > 0 && el('div', { className: 'rp-score' }, ...score)),
  };
}
