// Роспуск полков (`demob`, Ш15) и кораблей (`scrap`, Щ52): приказ в черновике и кнопка «Распустить», которая спрашивает «Точно?» сама. До конца хода приказ можно отменить.
import type { Order, PowerId } from '@imp/rules';
import { button } from './dom.ts';
import type { Draft } from './draft.ts';
import { dropForce, forceOrderOf, putForce, type Key } from './forceOrders.ts';

/** Уже распускаемые остаются в том же приказе: в черновике он один. */
export function disbandForce(draft: Draft, me: PowerId, key: Key, names: readonly string[]): Draft {
  const order = key === 'ships' ? 'scrap' : 'demob';
  const going = draft.filter((o) => o.order === order).flatMap((o) => o[key] as string[]);
  return putForce(draft, { power: me, order, [key]: [...new Set([...going, ...names])] } as Order);
}

/** Приказ без одного имени: прочие в нём остаются. */
export function without(draft: Draft, key: Key, id: string): Draft {
  const order = forceOrderOf(draft, key, id)!;
  const left = (order[key] as string[]).filter((name) => name !== id);
  return left.length ? putForce(dropForce(draft, order), { ...order, [key]: left }) : dropForce(draft, order);
}

/** Первое касание спрашивает, второе распускает; ушёл фокус — вопрос снят. */
export function disbandButton(go: () => void, className = 'bk-act'): HTMLButtonElement {
  const b = button('Распустить', () => {
    if (b.classList.contains('danger')) return go();
    b.classList.add('danger');
    b.textContent = 'Точно?';
  }, className);
  b.title = 'Распустить: материалы не вернутся, еду он больше не ест';
  b.onblur = () => (b.classList.remove('danger'), (b.textContent = 'Распустить'));
  return b;
}
