// «Страны»: знаки у стран на карте и строка под ней — кто с кем воюет и в союзе.
import { aidPlanOf, type CountryOrder } from './countryOrders.ts';
import { signOf } from './countryDeeds.ts';
import { flag, sign, type Scene } from './countryParts.ts';
import { badgeOf, linkedWith } from './countryTies.ts';
import { el } from './dom.ts';
import { powerName } from './words.ts';
import { named } from './shellParts.ts';

/** Знак у флага и на карте: приказ этого хода золотой, нет его — что между страной и игроком сейчас. */
export function badge({ state, me, draft }: Scene, id: string): HTMLElement | null {
  const order = id === me ? undefined : [...draft].reverse().find((o) => o.power === me && o.order in ORDERS && (o.to ?? o.minor) === id);
  if (order) return Object.assign(sign(signOf(order.order as CountryOrder)), { className: 'sign plan', title: `В приказе: ${ORDERS[order.order as CountryOrder]}` });
  const name = badgeOf(state, me, id);
  return name && sign(name);
}

/** «Отношения»: война, союз или пакт страны с открытой. */
export function linkBadge({ state, ties }: Scene, picked: string, id: string): HTMLElement | null {
  const kind = (['war', 'ally', 'pact'] as const).find((k) => linkedWith(state, ties, picked, k).includes(id));
  return kind ? sign(kind) : null;
}

/** «Подкуп»: мешок и сумма у тех, кому платим. */
export function paidBadge({ seen, draft, me }: Scene, id: string): HTMLElement | null {
  const sum = aidPlanOf(seen, draft, me)[id] ?? 0;
  return sum > 0 ? el('span', { className: 'c-sum' }, sign('aid'), String(sum)) : null;
}

const SAID = { war: 'война', plan: 'объявите войну', ally: 'союз' } as const;

/** Кто с кем воюет и в союзе по всему свету: пары флагов, между ними знак. Касание флага открывает страну; пары открытой страны выделены. */
export function worldTies(scene: Scene, picked: string): HTMLElement {
  const face = (id: string, said: string): HTMLElement => named(el('button', { type: 'button', className: 'sh-bare c-small', onclick: () => scene.go(id) }, flag(scene, id)), said);
  const pairs = (['war', 'plan', 'ally'] as const).flatMap((kind) => scene.ties.filter((t) => t.kind === kind)).map(({ a, b, kind }) => {
    const said = `${powerName(a)} и ${powerName(b)}: ${SAID[kind]}`;
    return el('span', { className: `c-pair ${kind}${a === picked || b === picked ? ' on' : ''}` }, face(a, said), sign(kind === 'ally' ? 'ally' : 'war'), face(b, said));
  });
  return el('div', { className: 'c-ties' }, ...(pairs.length ? pairs : [el('span', { className: 'soft', textContent: 'Никто не воюет, союзов нет' })]));
}

const ORDERS: Readonly<Record<CountryOrder, string>> = {
  consulate: 'консульство', embassy: 'посольство', join: 'присоединить', pact: 'пакт', defend: 'заступиться', war: 'война',
  peace: 'мир', ally: 'союз', leave: 'выйти из союза', absorb: 'позвать в империю', yield: 'уйти в её империю',
};
