// «Страны»: всё о выбранной стране — области, отношения, действия картинками, её войны и союзы.
import { JOIN_RELATION, MISSION_COST } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf, standingOf } from '@imp/rules/modules/diplomacy';
import { aidRow } from './countryAid.ts';
import { countryOrder, joinGaps, ordered, toggled, type CountryOrder } from './countryOrders.ts';
import { deed, flag, lands, row, type Deed, type Scene } from './countryParts.ts';
import { tiedWith } from './countryTies.ts';
import { el } from './dom.ts';
import { check } from './draft.ts';
import { plain } from './orderWords.ts';
import { withTech } from './techText.ts';
import type { Realms } from './tribes.ts';
import { powerName } from './words.ts';

/** Вопрос «Точно?» перед войной: кому её собрались объявить. */
export interface Asking {
  readonly who: string | null;
  ask(who: string): void;
}

const part = (style: Partial<Record<'left' | 'width' | 'background', string>>, className = ''): HTMLElement => {
  const node = el('i', { className });
  Object.assign(node.style, style);
  return node;
};

/** Полоса отношений держав: ноль посередине, от −100 до 100. */
function standing(n: number): HTMLElement {
  const half = Math.min(Math.abs(n), 100) / 2;
  return el('div', { className: `ties${n < 0 ? ' bad' : ''}`, role: 'img', ariaLabel: `отношения: ${n}` },
    el('span', {}, part({ left: `${n < 0 ? 50 - half : 50}%`, width: `${half}%` }), part({}, 'zero')), el('b', { textContent: n > 0 ? `+${n}` : String(n) }));
}

/** Полоса отношений с малой страной; точка — лучшая из других держав. */
function relation(scene: Scene, id: string): HTMLElement {
  const { seen, state, me } = scene;
  const mine = relationOf(state, me, id);
  const [best, theirs] = seen.state.settings.powers.filter((p) => p !== me).map((p) => [p, relationOf(state, p, id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  const rival = theirs > 0 && part({ left: `${Math.min(theirs, 100)}%`, background: scene.color(best) }, 'rival');
  const words = `отношения: ${mine}${theirs > 0 ? `; лучший соперник — ${powerName(best)}, ${theirs}` : ''}`;
  return el('div', { className: 'ties', role: 'img', title: words, ariaLabel: words }, el('span', {}, part({ left: '0', width: `${Math.min(mine, 100)}%` }), rival), el('b', { textContent: String(mine) }));
}

export function countryPanel(scene: Scene, id: string, realms: Realms, asking: Asking): HTMLElement[] {
  const { seen, me, draft, state, ties } = scene;
  const { powers } = seen.state.settings;

  /** Действие-приказ: стоит в черновике, можно или почему нельзя. */
  function act(order: CountryOrder, more: Pick<Deed, 'label' | 'sub' | 'done'> & { sign?: Deed['sign']; why?: string }): HTMLButtonElement {
    const on = ordered(draft, me, order, id);
    const verdict = check(seen, countryOrder(me, order, id));
    const why = verdict.ok ? null : more.why || withTech(plain(verdict.reason), (t) => !!t.embassies);
    return deed(scene, { sign: order === 'leave' ? 'ally' : order, ...more, on, why, go: () => scene.set(toggled(draft, me, order, id)) });
  }
  function war(sub?: string): HTMLButtonElement {
    const on = ordered(draft, me, 'war', id);
    if (on || !check(seen, countryOrder(me, 'war', id)).ok) return act('war', { label: 'Война', sub });
    const sure = asking.who === id;
    return deed(scene, { sign: 'war', label: sure ? 'Точно?' : 'Война', sub, danger: sure, go: () => (sure ? scene.set(toggled(draft, me, 'war', id)) : asking.ask(id)) });
  }

  function withPower(): HTMLElement[] {
    const asks = (list: readonly (readonly [string, string])[]): string => (list.some(([a, b]) => a === id && b === me) ? 'предлагают' : list.some(([a, b]) => a === me && b === id) ? 'предложен' : '');
    const caller = state.calls.find((c) => c.ally === me && c.attacker === id);
    const deeds = atWar(state, me, id)
      ? [act('peace', { label: 'Мир', sub: asks(state.offers) })]
      : [alliedWith(state, me, id) ? act('leave', { label: 'Выйти из союза', sub: '' }) : act('ally', { label: 'Союз', sub: asks(state.proposals) }), war(caller ? `зовёт ${powerName(caller.victim)}` : '')];
    return [standing(standingOf(state, me, id)), el('div', { className: 'deeds' }, ...deeds)];
  }

  function withMinor(tribe: boolean): HTMLElement[] {
    const mission = missionOf(state, me, id);
    const embassy = check(seen, countryOrder(me, 'embassy', id));
    const gaps = joinGaps(seen, me, id).map(plain);
    const close = mission === 'embassy' && relationOf(state, me, id) >= JOIN_RELATION;
    const path = [
      act('consulate', { label: 'Консульство', sub: mission ? 'есть' : String(MISSION_COST.consulate.money), done: !!mission }),
      act('embassy', { label: 'Посольство', sub: mission === 'embassy' ? 'есть' : !embassy.ok && /нужна наука$/.test(embassy.reason) ? 'нужна наука' : String(MISSION_COST.embassy.money), done: mission === 'embassy' }),
      act('join', { sign: tribe ? 'colony' : 'join', label: tribe ? 'Колония' : 'В империю', sub: !gaps.length ? 'можно' : close ? 'есть соперник' : `со ${JOIN_RELATION}`, why: gaps.join('; ') }),
    ];
    const fights = atWar(state, me, id);
    const pact = hasPact(state, me, id);
    return [
      relation(scene, id),
      el('div', { className: 'deeds path' }, ...path),
      ...(mission === 'embassy' ? [aidRow(scene, id)] : []),
      ...(tribe ? [] : [el('div', { className: 'deeds small' }, ...(fights ? [act('peace', { label: 'Мир' })] : [mission === 'embassy' && act('pact', { label: pact ? 'Пакт есть' : 'Пакт', done: pact }), war()]))]),
    ];
  }

  const host = realms.colonies.find((c) => c.tribe === id)?.host;
  const overseas = !!host || realms.tribes.includes(id) || realms.distant.includes(id);
  const about = (): HTMLElement[] => {
    if (id === me) return [];
    if (host) return [row(scene, 'colony', 'колония, хозяин', [host])!];
    if (realms.distant.includes(id)) return [el('p', { className: 'soft', textContent: 'Столица не открыта' })];
    return powers.includes(id) ? withPower() : withMinor(realms.tribes.includes(id));
  };
  return [
    el('h2', {}, flag(scene, id), powerName(id)),
    // Области Нового Света в счёт победы не идут.
    ...(overseas ? [] : [lands(scene, id)]),
    ...about(),
    row(scene, 'war', 'воюет с', tiedWith(ties, id, 'war')),
    row(scene, 'ally', 'в союзе с', tiedWith(ties, id, 'ally')),
  ].filter((node): node is HTMLElement => !!node);
}
