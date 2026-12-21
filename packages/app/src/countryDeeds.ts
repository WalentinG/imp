// «Страны»: действия со страной картинками — цена или условие словами под картинкой; недоступное бледное, касание говорит причину.
import { ALLY_STANDING, GIFTS, JOIN_RELATION, MISSION_COST, PACT_RELATION } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf } from '@imp/rules/modules/diplomacy';
import { aidRow } from './countryAid.ts';
import { GIFT_STEPS, checkAid, countryOrder, joinGaps, ordered, toggled, type CountryOrder } from './countryOrders.ts';
import { deed, type Deed, type Scene } from './countryParts.ts';
import { el } from './dom.ts';
import { check } from './draft.ts';
import { plain } from './orderWords.ts';
import { withTech } from './techText.ts';
import { powerName } from './words.ts';

/** Вопрос «Точно?» перед войной и перед уходом в чужую империю: ключ `war:страна` или `yield:страна`. */
export interface Asking {
  readonly who: string | null;
  ask(key: string): void;
}

/** «100–3000 → +1…+7»: суммы подарка за ход и сколько отношений они дают (А8). */
const AID_WORDS = `${GIFT_STEPS[1]}–${GIFT_STEPS.at(-1)} → +${GIFTS.get(GIFT_STEPS[1]!)}…+${GIFTS.get(GIFT_STEPS.at(-1)!)}`;

/** Действия со страной `id`; `tribe` — племя Нового Света: ему не объявляют войны (Й16). */
export function deeds(scene: Scene, id: string, asking: Asking, tribe: boolean): HTMLElement[] {
  const { seen, me, draft, state } = scene;

  /** Действие-приказ: стоит в черновике, можно или почему нельзя. */
  function act(order: CountryOrder, more: Pick<Deed, 'label' | 'sub' | 'done'> & { sign?: Deed['sign']; why?: string }): HTMLButtonElement {
    const on = ordered(draft, me, order, id);
    const verdict = check(seen, countryOrder(me, order, id));
    const science = order === 'absorb' ? (t: { unions?: true }) => !!t.unions : (t: { embassies?: true }) => !!t.embassies;
    const why = verdict.ok ? null : more.why || withTech(plain(verdict.reason), science);
    const sign = more.sign ?? (order === 'leave' || order === 'defend' ? 'ally' : order === 'absorb' || order === 'yield' ? 'join' : order);
    return deed(scene, { ...more, sign, on, why, go: () => scene.set(toggled(draft, me, order, id)) });
  }
  /** Приказ, перед которым кнопка спрашивает «Точно?». */
  function sure(order: 'war' | 'yield', label: string, sub: string): HTMLButtonElement {
    if (ordered(draft, me, order, id) || !check(seen, countryOrder(me, order, id)).ok) return act(order, { label, sub });
    const key = `${order}:${id}`;
    const asked = asking.who === key;
    return deed(scene, { sign: order === 'war' ? 'war' : 'join', label: asked ? 'Точно?' : label, sub, danger: asked, go: () => (asked ? scene.set(toggled(draft, me, order, id)) : asking.ask(key)) });
  }

  function withPower(): HTMLElement[] {
    const asks = (list: readonly (readonly [string, string])[]): string => (list.some(([a, b]) => a === id && b === me) ? 'предлагают' : list.some(([a, b]) => a === me && b === id) ? 'предложен' : '');
    const caller = state.calls.find((c) => c.ally === me && c.attacker === id);
    const invited = state.unions.some(([empire, weak]) => empire === id && weak === me);
    return [el('div', { className: 'deeds' },
      ...(atWar(state, me, id)
        ? [act('peace', { label: 'Мир', sub: asks(state.offers) || 'нужно согласие обоих' })]
        : [alliedWith(state, me, id) ? act('leave', { label: 'Выйти из союза', sub: '' }) : act('ally', { label: 'Союз', sub: asks(state.proposals) || `с отношений ${ALLY_STANDING}` }),
          sure('war', 'Война', caller ? `зовёт ${powerName(caller.victim)}` : '')]),
      act('absorb', { label: 'Позвать в империю', sub: 'если втрое больше земель и полков' }),
      invited && sure('yield', 'Уйти в империю', 'зовёт вас'),
    )];
  }

  function withMinor(tribe: boolean): HTMLElement[] {
    const mission = missionOf(state, me, id);
    const embassy = check(seen, countryOrder(me, 'embassy', id));
    const gaps = joinGaps(seen, me, id).map(plain);
    const close = mission === 'embassy' && relationOf(state, me, id) >= JOIN_RELATION;
    const aid = checkAid(seen, draft, me, id, GIFT_STEPS[1]!);
    const plea = state.pleas.find(([m]) => m === id);
    const fights = atWar(state, me, id);
    const pact = hasPact(state, me, id);
    return [
      el('div', { className: 'deeds' },
        act('consulate', { label: 'Консульство', sub: mission ? 'есть' : String(MISSION_COST.consulate.money), done: !!mission }),
        act('embassy', { label: 'Посольство', sub: mission === 'embassy' ? 'есть' : !embassy.ok && /нужна наука$/.test(embassy.reason) ? 'нужна наука' : `${MISSION_COST.embassy.money}${mission ? '' : ' · сперва консульство'}`, done: mission === 'embassy' }),
        mission !== 'embassy' && deed(scene, { sign: 'aid', label: 'Помощь', sub: AID_WORDS, why: aid.ok ? 'нет посольства' : plain(aid.reason), go() {} }),
        !tribe && act('pact', { label: pact ? 'Пакт есть' : 'Пакт', sub: pact ? 'не нападать' : `+${PACT_RELATION} отношений`, done: pact }),
        !tribe && act('defend', { label: 'Заступиться', sub: plea ? `просит: напал ${powerName(plea[1])}` : 'если попросит' }),
        act('join', { sign: tribe ? 'colony' : 'join', label: tribe ? 'Колония' : 'В империю', sub: !gaps.length ? 'можно' : close ? 'есть соперник' : `при отношениях ${JOIN_RELATION}`, why: gaps.join('\n') }),
        !tribe && (fights ? act('peace', { label: 'Мир' }) : sure('war', 'Война', '')),
      ),
      ...(mission === 'embassy' ? [aidRow(scene, id)] : []),
    ];
  }

  return id === me ? [] : seen.state.settings.powers.includes(id) ? withPower() : withMinor(tribe);
}
