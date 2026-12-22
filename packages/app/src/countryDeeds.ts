// «Страны»: действия со страной картинками — цена или условие словами под картинкой; недоступное бледное, касание говорит причину.
import { ALLY_STANDING, JOIN_RELATION, MISSION_COST, PACT_RELATION } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf } from '@imp/rules/modules/diplomacy';
import { aidDeed } from './countryAid.ts';
import { GIFT_STEPS, checkAid, countryOrder, joinGaps, ordered, toggled, type CountryOrder } from './countryOrders.ts';
import { deed, type Deed, type Scene, type Sign } from './countryParts.ts';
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

/** Картинка приказа. */
export const signOf = (order: CountryOrder): Sign => (order === 'leave' || order === 'defend' ? 'ally' : order === 'absorb' || order === 'yield' ? 'join' : order);

/** Действия со страной `id`; `tribe` — племя Нового Света: ему не объявляют войны (Й16). */
export function deeds(scene: Scene, id: string, asking: Asking, tribe: boolean): HTMLElement[] {
  const { seen, me, draft, state } = scene;

  /** Действие-приказ: стоит в черновике, можно или почему нельзя. */
  function act(order: CountryOrder, more: Pick<Deed, 'label' | 'sub' | 'done'> & { sign?: Deed['sign']; why?: string }): HTMLButtonElement {
    const on = ordered(draft, me, order, id);
    const verdict = check(seen, countryOrder(me, order, id));
    const science = order === 'absorb' ? (t: { unions?: true }) => !!t.unions : (t: { embassies?: true }) => !!t.embassies;
    const why = verdict.ok ? null : more.why || withTech(plain(verdict.reason), science);
    return deed(scene, { ...more, ...(on && { sub: 'в приказе' }), sign: more.sign ?? signOf(order), on, why, go: () => scene.set(toggled(draft, me, order, id)) });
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
    return [
      ...(atWar(state, me, id)
        ? [act('peace', { label: 'Мир', sub: asks(state.offers) || 'нужны оба' })]
        : [alliedWith(state, me, id) ? act('leave', { label: 'Выйти из союза', sub: 'сейчас союз' }) : act('ally', { label: 'Союз', sub: asks(state.proposals) || `с отношений ${ALLY_STANDING}` }),
          sure('war', 'Война', caller ? `зовёт ${powerName(caller.victim)}` : '')]),
      act('absorb', { label: 'В империю', sub: 'втрое больше земель и полков' }),
      ...(invited ? [sure('yield', 'Уйти в империю', 'зовёт вас')] : []),
    ];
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
      act('consulate', { label: 'Консульство', sub: mission ? 'есть' : String(MISSION_COST.consulate.money), done: !!mission }),
      act('embassy', { label: 'Посольство', sub: mission === 'embassy' ? 'есть' : !embassy.ok && /нужна наука$/.test(embassy.reason) ? 'нужна наука' : mission ? String(MISSION_COST.embassy.money) : 'сперва консульство', done: mission === 'embassy' }),
      mission === 'embassy' ? aidDeed(scene, id) : deed(scene, { sign: 'aid', label: 'Помощь', sub: 'нужно посольство', why: aid.ok ? 'нет посольства' : plain(aid.reason), go() {} }),
      ...(tribe ? [] : [act('pact', { label: 'Пакт', sub: pact ? 'есть' : mission === 'embassy' ? `+${PACT_RELATION} отношений` : 'нужно посольство', done: pact })]),
      // Заступиться можно, только когда страна просит (Ы23): без просьбы кнопки нет.
      ...(plea && !tribe ? [act('defend', { label: 'Заступиться', sub: `напал ${powerName(plea[1])}` })] : []),
      act('join', { sign: tribe ? 'colony' : 'join', label: tribe ? 'Колония' : 'В империю', sub: !gaps.length ? 'можно' : close ? 'есть соперник' : `нужно ${JOIN_RELATION}`, why: gaps.join(' · ') }),
      ...(tribe ? [] : [fights ? act('peace', { label: 'Мир', sub: 'сейчас война' }) : sure('war', 'Война', '')]),
    ];
  }

  return id === me ? [] : seen.state.settings.powers.includes(id) ? withPower() : withMinor(tribe);
}
