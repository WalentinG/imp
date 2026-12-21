// Знак строки итога для отказа: по приказу — фигура отряда, род войск, раздел. Как знак рисуется — `reportScreen.ts`. DOM нет.
import type { Game, Order } from '@imp/rules';
import { civilians } from './cellInfo.ts';

/** Приказ → знак; деловые приказы — значок своей вкладки. */
const BY_ORDER: Readonly<Record<string, string>> = {
  produce: 'Хозяйство', recruit: 'fig:workers/peasant', train: 'fig:workers/apprentice', enlist: 'arm:lineInfantry', build: 'ship:battle',
  trade: 'Рынок', research: 'Наука', aid: 'deed:aid',
  consulate: 'deed:consulate', embassy: 'deed:embassy', join: 'deed:join', war: 'deed:war', peace: 'deed:peace', ally: 'deed:ally', leave: 'deed:ally', pact: 'deed:pact',
  march: 'arm:lineInfantry', attack: 'arm:lineInfantry', sail: 'ship:battle', mission: 'ship:battle',
};

export function orderSign(seen: Game, order: Order): string | undefined {
  if (order.order === 'hire') return `fig:units/${String(order.kind)}`;
  if (typeof order.unit === 'string') {
    const unit = civilians(seen).units.find((u) => u.id === order.unit);
    return unit ? `fig:units/${unit.kind}` : 'work';
  }
  return BY_ORDER[order.order];
}

/** Строка о союзе: по её первому слову. */
export const allianceSign = (text: string): string => (/^Пакт/.test(text) ? 'deed:pact' : /зовёт на войну/.test(text) ? 'deed:war' : /империю/.test(text) ? 'deed:join' : 'deed:ally');

export type SignKind = 'flag' | 'deed' | 'tech' | 'fig' | 'icon';
/** Разбор знака: `fig:units/engineer` → вид, раздел и имя; без приставки — иконка с листа. */
export function readSign(sign: string): { kind: SignKind; name: string; group?: string } {
  const at = sign.indexOf(':');
  const kind = sign.slice(0, at);
  if (!['flag', 'deed', 'tech', 'fig'].includes(kind)) return { kind: 'icon', name: sign };
  const rest = sign.slice(at + 1);
  if (kind !== 'fig') return { kind: kind as SignKind, name: rest };
  const [group = '', name = ''] = rest.split('/');
  return { kind, group, name };
}
