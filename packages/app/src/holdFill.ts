// Начало хода: деление трюмов, что игрок задал раньше, движок помнит (П9), а груз в портах с тех пор другой. Трюмы, не занятые ни грузом, ни сделками рынка,
// добирают ждущий груз — по одному на товар по кругу. Приказ ложится в черновик: на «Перевозке» его видно и можно изменить. Делит движок поровну — добирать нечего, только сделкам, что держатся с прошлых ходов, остаются их трюмы. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { Draft } from './draft.ts';
import { holdSplitOf } from './holdSplit.ts';
import { emptyHolds, evenHolds } from './holdLimits.ts';

export function filled(seen: Game, draft: Draft, me: PowerId): Draft {
  const { own, rows } = holdSplitOf(seen, draft, me);
  if (!own) return evenHolds(seen, draft, me);
  let empty = emptyHolds(seen, draft, me);
  const load = new Map(rows.map((r) => [r.good, r.loaded]));
  const short = (): typeof rows => rows.filter((r) => load.get(r.good)! < r.waiting);
  if (empty <= 0 || !short().length) return draft;
  while (empty > 0 && short().length) for (const { good } of short().slice(0, empty)) load.set(good, load.get(good)! + 1), empty--;
  const split = Object.fromEntries([...load].filter(([, n]) => n > 0));
  return [...draft.filter((o) => !(o.power === me && o.order === 'holds')), { power: me, order: 'holds', split }];
}
