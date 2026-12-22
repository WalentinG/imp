// Деление трюмов (приказ `holds`): сколько кораблей дома, что ждёт в портах, сколько трюмов везёт каждый товар и сколько остаётся рынку.
// П9, П10, Ф1, Щ12–Щ14. Груз считает движок (`forecast` в haul.ts); здесь только черновик и сумма. DOM нет.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { GOODS, type Bundle, type Good } from '@imp/rules/content';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { TRANSPORT, type TransportState } from '@imp/rules/modules/transport';
import { check, type Draft } from './draft.ts';
import { forecast } from './haul.ts';

/** Товар, что ждёт трюмов в портах: сколько ждёт, сколько повезут и сколько трюмов ему дано делением игрока. */
export interface HoldRow {
  readonly good: Good;
  readonly waiting: number;
  readonly loaded: number;
  /** Сколько трюмов дал игрок; `null` — делит движок. Больше `loaded` — урезано (Щ14) или столько не ждёт. */
  readonly asked: number | null;
}

export interface HoldSplit {
  /** Корабли дома, которые в этот ход возят (без уходящих в море, Щ13), и их трюмы. */
  readonly ships: number;
  readonly holds: number;
  /** Корабли вне дома и те, кому велено выйти в море. */
  readonly away: number;
  readonly leaving: number;
  readonly rows: readonly HoldRow[];
  /** Трюмы, что займёт перевозка, и что останется рынку (Ф1). */
  readonly used: number;
  readonly market: number;
  /** Делит игрок, а не движок поровну. */
  readonly own: boolean;
  /** Роздано больше, чем трюмов дома, — деление урезано с конца порядка товаров (Щ14). */
  readonly cut: boolean;
}

const navy = (seen: Game): NavyState => seen.state.modules[NAVY] as NavyState;
const given = (draft: Draft, me: PowerId): Order | undefined => draft.find((o) => o.power === me && o.order === 'holds');

/** Деление на этот ход: из черновика, а без приказа — то, что помнит движок; `null` — поровну. */
export function splitOf(seen: Game, draft: Draft, me: PowerId): Bundle | null {
  const order = given(draft, me);
  if (order) return (order.split as Bundle | null) ?? null;
  return ((seen.state.modules[TRANSPORT] as TransportState).split[me] as Bundle | null | undefined) ?? null;
}

/** Щ13: свои корабли дома, которым в черновике велено выйти в море. */
function leavingOf(seen: Game, draft: Draft, me: PowerId): Set<string> {
  const home = new Set(navy(seen).ships.filter((s) => s.owner === me && s.at === undefined).map((s) => s.id));
  return new Set(draft.filter((o) => o.power === me && o.order === 'sail' && o.to !== 'home').flatMap((o) => o.ships as string[]).filter((id) => home.has(id)));
}

/** Деление и трюмы хода по черновику — для `haulOf`. */
export function haulPlan(seen: Game, draft: Draft, me: PowerId): { split: Bundle | null; holds: number } {
  return { split: splitOf(seen, draft, me), holds: holdsOf(navy(seen), me, leavingOf(seen, draft, me)) };
}

const sum = (bundle: Bundle): number => Object.values(bundle).reduce((all, n) => all + (n ?? 0), 0);
const known = new WeakMap<Game, WeakMap<Draft, Map<PowerId, HoldSplit>>>();

/** Трюмы этого хода глазами игрока: тот же расчёт, что в фазе 0, с приказами черновика. */
export function holdSplitOf(seen: Game, draft: Draft, me: PowerId): HoldSplit {
  const byDraft = known.get(seen) ?? known.set(seen, new WeakMap()).get(seen)!;
  const byPower = byDraft.get(draft) ?? byDraft.set(draft, new Map()).get(draft)!;
  const had = byPower.get(me);
  if (had) return had;
  const leaving = leavingOf(seen, draft, me);
  const mine = navy(seen).ships.filter((s) => s.owner === me);
  const home = mine.filter((s) => s.at === undefined && !leaving.has(s.id));
  const holds = holdsOf(navy(seen), me, leaving);
  const split = splitOf(seen, draft, me);
  // Всё, что ждёт в портах: трюмов хватило бы на всё.
  const waiting = forecast(seen, me, null, Number.MAX_SAFE_INTEGER).shipment.byWater;
  const loaded = forecast(seen, me, split, holds).shipment.byWater;
  const rows = GOODS.filter((good) => (waiting[good] ?? 0) > 0 || (split?.[good] ?? 0) > 0)
    .map((good) => ({ good, waiting: waiting[good] ?? 0, loaded: loaded[good] ?? 0, asked: split ? split[good] ?? 0 : null }));
  const used = sum(loaded);
  const result: HoldSplit = {
    ships: home.length, holds, away: mine.length - home.length, leaving: leaving.size, rows, used, market: Math.max(0, holds - used),
    own: split !== null, cut: split !== null && sum(split) > holds,
  };
  byPower.set(me, result);
  return result;
}

/** Приказ с `n` трюмами у товара; прочие — как сейчас везут. Нулей в делении нет. */
function holdsWith(seen: Game, draft: Draft, me: PowerId, good: Good, n: number): Order {
  const now = holdSplitOf(seen, draft, me);
  const split: Record<string, number> = {};
  for (const row of now.rows) if (row.loaded > 0) split[row.good] = row.loaded;
  split[good] = n;
  return { power: me, order: 'holds', split: Object.fromEntries(Object.entries(split).filter(([, k]) => k > 0)) };
}

const same = (a: Bundle | null, b: Bundle | null): boolean =>
  a === null || b === null ? a === b : GOODS.every((good) => (a[good] ?? 0) === (b[good] ?? 0));

/** Черновик с приказом: прежний `holds` уходит; деление, равное тому, что помнит движок, приказа не требует. */
function withOrder(seen: Game, draft: Draft, me: PowerId, order: Order): Draft {
  const rest = draft.filter((o) => !(o.power === me && o.order === 'holds'));
  const kept = ((seen.state.modules[TRANSPORT] as TransportState).split[me] as Bundle | null | undefined) ?? null;
  return same(order.split as Bundle | null, kept) ? rest : [...rest, order];
}

export const withHold = (seen: Game, draft: Draft, me: PowerId, good: Good, n: number): Draft =>
  withOrder(seen, draft, me, holdsWith(seen, draft, me, good, n));

/** Вернуть деление движку: поровну между товарами портов. */
export const evenHolds = (seen: Game, draft: Draft, me: PowerId): Draft =>
  withOrder(seen, draft, me, { power: me, order: 'holds', split: null });

/** Можно ли дать товару `n` трюмов: убавить можно всегда; прибавить — пока есть свободный трюм дома и товар в порту; решает `check` движка. */
export function checkHold(seen: Game, draft: Draft, me: PowerId, good: Good, n: number): Verdict {
  const now = holdSplitOf(seen, draft, me);
  const row = now.rows.find((r) => r.good === good);
  const was = row?.loaded ?? 0;
  if (n < 0) return { ok: false, reason: 'меньше нуля нельзя' };
  if (n <= was) return check(seen, holdsWith(seen, draft, me, good, n));
  if (now.holds === 0) return { ok: false, reason: now.away ? 'корабли в море — трюмов дома нет' : 'кораблей нет — трюмов нет' };
  if (n - was > now.market) return { ok: false, reason: 'все трюмы дома уже везут' };
  if (n > (row?.waiting ?? 0)) return { ok: false, reason: 'больше в портах не ждёт' };
  return check(seen, holdsWith(seen, draft, me, good, n));
}

/** «2 корабля»: число и слово в нужном падеже. */
export function ships(n: number): string {
  const [ten, one] = [n % 100, n % 10];
  const form = ten >= 11 && ten <= 14 ? 'кораблей' : one === 1 ? 'корабль' : one >= 2 && one <= 4 ? 'корабля' : 'кораблей';
  return `${n} ${form}`;
}

/** Подпись у значка трюмов: чем они заняты, или почему их нет. */
export function holdsCaption(split: HoldSplit): string {
  if (split.holds === 0) return split.away ? 'корабли в море — трюмов дома нет' : 'кораблей нет — трюмов нет';
  return `${split.used} из ${split.holds} — заняты перевозкой`;
}
