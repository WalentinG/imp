// Бот-воин: бот-хозяин, который ещё и воюет («Стратегии для ботов», раздел 2). Бой без случайности (Ч17),
// чужие полки видны, поэтому исход атаки бот считает заранее той же функцией, что и движок.
import { borders, type ProvinceId } from '../src/board/index.ts';
import { MAX_BIDS, REGIMENTS, TECHS, type Good, type RegimentKind } from '../src/content/index.ts';
import { validate, type Game, type Order, type PowerId } from '../src/index.ts';
import { isBroken, type Regiment } from '../src/modules/army/api.ts';
import { battle } from '../src/modules/army/battle.ts';
import { fortOf } from '../src/modules/civilians/api.ts';
import type { DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { capitalOf, minorsLeft, playing } from '../src/modules/politics/api.ts';
import { gunsOf, regimentOpen } from '../src/modules/technology/api.ts';
import { holdsOf } from '../src/modules/navy/api.ts';
import type { Lots } from '../src/modules/trade/api.ts';
import { arm, civ, ind, nav, patch, pol, shelf, stocked, tec } from './helpers.ts';
import { CHEAPEST, RESERVE, study } from './scholar.ts';
import { foodIncome, shipsOf, steward, workersOf } from './steward.ts';

/** Крестьян, которых бот в полки не отдаёт. */
const HANDS = 4;
/** С такой армией бот объявляет войну; меньше `WEAK` — просит мира. */
const ARMY = 7;
export const WEAK = 3;
/** Раз в столько ходов держава решает, начинать ли войну; у каждой свой ход. */
export const COUNCIL = 6;
/** Науки воина: тот же порядок, от дешёвых к дорогим, но с конной артиллерией и алебардистами; при равной цене военные раньше. */
export const WISH = [...(['organisedRegiments', 'horseArtillery', 'improvedIronWeapons'] as const), ...CHEAPEST].sort((a, b) => TECHS[a].price - TECHS[b].price);

export const fit = (r: Regiment): boolean => !isBroken(r);
export const provinceOf = (game: Game, power: PowerId): ProvinceId => game.board.cells[capitalOf(pol(game), power)]!.province;

const fortIn = (game: Game, province: ProvinceId): number => {
  const { town } = game.board.provinces.get(province)!;
  return town === null ? 0 : fortOf(civ(game), town);
};
export const wins = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => battle(attackers, defenders, fortIn(game, to), gunsOf(tec(game), pol(game).owners[to] ?? null)).won;

const lineKind = (game: Game, power: PowerId): RegimentKind => (regimentOpen(tec(game), power, 'halberdiers') ? 'halberdiers' : 'pikemen');
const affords = (game: Game, power: PowerId, kind: RegimentKind): boolean => Object.entries(REGIMENTS[kind].cost).every(([good, n]) => shelf(game, power)[good as Good] >= n);

/** Пушка воина: конная артиллерия, пока её нет — кулеврина. Без пушек стену не взять (Ч9). */
const gunKind = (game: Game, power: PowerId): RegimentKind => (regimentOpen(tec(game), power, 'horseArtillery') ? 'horseArtillery' : 'culverin');

/** Кого нанять: на двух стрелков — пушку, если её есть из чего сделать, или лучника — один пикинёр или алебардист; на что хватает склада и людей и что прокормит земля. */
function muster(game: Game, power: PowerId): RegimentKind | null {
  const own = arm(game).filter((r) => r.owner === power);
  const eaters = workersOf(game, power) + own.length + shipsOf(game, power);
  if (ind(game).workers[power]!.peasant.total <= HANDS || eaters > foodIncome(game, power) || own.length >= workersOf(game, power)) return null;
  const foot = own.filter((r) => REGIMENTS[r.kind].arm === 'lineInfantry').length;
  const kind = own.length - foot > 2 * foot ? lineKind(game, power) : affords(game, power, gunKind(game, power)) ? gunKind(game, power) : 'bowmen';
  return affords(game, power, kind) ? kind : null;
}

/** Партия, какой её увидит хозяйство: без материалов и крестьянина, ушедших в полк. */
function after(game: Game, power: PowerId, kind: RegimentKind): Game {
  const own = shelf(game, power);
  const left = Object.fromEntries(Object.entries(REGIMENTS[kind].cost).map(([good, n]) => [good, own[good as Good] - n]));
  const { workers } = ind(game);
  const { peasant } = workers[power]!;
  return patch(stocked(game, { [power]: left }), 'industry', { ...ind(game), workers: { ...workers, [power]: { ...workers[power]!, peasant: { ...peasant, total: peasant.total - 1 } } } });
}

/** Сколько полков оставить в столице, чтобы её не взял самый сильный из врагов, который до неё достаёт. */
function guard(game: Game, power: PowerId, enemies: readonly PowerId[], army: readonly Regiment[]): number {
  const home = provinceOf(game, power);
  const near = enemies.filter((e) => Object.entries(pol(game).owners).some(([p, owner]) => owner === e && borders(game.board, Number(p), home)));
  const threats = near.map((e) => arm(game).filter((r) => r.owner === e && fit(r)));
  let n = 0;
  while (n < army.length && threats.some((threat) => wins(game, threat, army.slice(0, n), home))) n++;
  return n;
}

/** Стоит ли брать: столица врага кончает войну (Э6), ничью никто не отбивает; за остальное бот берётся, если полков не меньше, чем у врага, или если отобьётся на следующий ход от всех сразу. */
function keeps(game: Game, army: readonly Regiment[], to: ProvinceId): boolean {
  const owner = pol(game).owners[to];
  if (owner === undefined || provinceOf(game, owner) === to) return true;
  const enemy = arm(game).filter((r) => r.owner === owner && fit(r));
  if (army.length >= enemy.length) return true;
  const { losses, silenced } = battle(army, arm(game).filter((r) => r.province === to), fortIn(game, to));
  const tired = army.map((r) => ({ ...r, losses: losses.find((l) => l.regiment === r.id)!.to }));
  return !battle(enemy.filter((r) => r.province !== to), tired, fortIn(game, to) - (silenced ? 1 : 0)).won;
}

interface Target {
  readonly to: ProvinceId;
  readonly from: ProvinceId;
}

/** Куда ударить: сперва столица врага, потом область, из которой видно больше целей; откуда — из своей соседней. */
function aim(game: Game, power: PowerId, foes: readonly (PowerId | undefined)[], army: readonly Regiment[]): Target | null {
  const { owners } = pol(game);
  const all = [...game.board.provinces.keys()];
  const mine = all.filter((p) => owners[p] === power);
  const capitals = foes.flatMap((f) => (f ? [provinceOf(game, f)] : []));
  const worth = (to: ProvinceId): number => (capitals.includes(to) ? 100 : 0) + all.filter((p) => owners[p] !== power && borders(game.board, to, p)).length;
  return (
    all
      .filter((to) => owners[to] !== power && foes.includes(owners[to]) && wins(game, army, arm(game).filter((r) => r.province === to), to) && keeps(game, army, to))
      .flatMap((to) => {
        // Где полков уже больше, оттуда и бить: меньше идти.
        const from = mine.filter((p) => borders(game.board, p, to)).sort((a, b) => army.filter((r) => r.province === b).length - army.filter((r) => r.province === a).length)[0];
        return from === undefined ? [] : [{ to, from }];
      })
      .sort((a, b) => worth(b.to) - worth(a.to))[0] ?? null
  );
}

/** Заявки на пушку: кулеврине — бронза; конной артиллерии — сперва лошадь, с ней бронза. */
function gunBids(game: Game, power: PowerId): Lots {
  const { horses, bronze, money } = shelf(game, power);
  if (money < RESERVE || !holdsOf(nav(game), power)) return {}; // без трюмов заявок нет
  return gunKind(game, power) === 'horseArtillery' && horses < 1 ? { horses: 1 } : bronze < 2 ? { bronze: 2 - bronze } : {};
}

/** Заявки на пушку — после материалов хозяйства, но раньше сырья на продажу. */
function withGun(bids: Lots, gun: Lots): Lots {
  const all = Object.entries(bids);
  const kept = ([good]: [string, number | undefined]): boolean => ['lumber', 'castIron', 'cloth'].includes(good);
  return Object.fromEntries([...all.filter(kept), ...Object.entries(gun), ...all.filter((bid) => !kept(bid) && !(bid[0] in gun))].slice(0, MAX_BIDS));
}

/** Что договоры меняют в поведении воина (pledge.ts); без них он нападает на любого и мирится, когда хочет. */
export interface Vow {
  /** Начинает ли войны сам. */
  readonly attacks: boolean;
  /** На кого не нападает. */
  readonly spares: readonly PowerId[];
  /** Ждёт ли с миром союзника. */
  readonly waits: (enemy: string) => boolean;
}
const FREE: Vow = { attacks: true, spares: [], waits: () => false };

/** Брать нечего даже всей армией или армии почти нет — война ни к чему. */
const tired = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[]): boolean => army.length < WEAK || !aim(game, power, [enemy], army);
export const wantsPeace = (game: Game, power: PowerId, enemy: string): boolean => tired(game, power, enemy, arm(game).filter((r) => r.owner === power && fit(r)));

/** Война и мир, улучшение, переходы и атаки. */
function wage(game: Game, power: PowerId, vow: Vow): Order[] {
  const { wars } = game.state.modules.diplomacy as DiplomacyState;
  const powers = playing(game.board, game.state.settings, pol(game));
  const others = [...powers, ...minorsLeft(game.state.settings, pol(game))].filter((p) => p !== power);
  const enemies = others.filter((p) => wars.some((w) => w.includes(p) && w.includes(power)));
  // В мирное время по полку за ход — в алебардисты.
  const better = enemies.length || shelf(game, power).castIron < 3 ? undefined : arm(game).find((r) => r.owner === power && REGIMENTS[r.kind].arm === 'lineInfantry' && r.kind !== lineKind(game, power));
  const army = arm(game).filter((r) => r.owner === power && fit(r) && r !== better);
  const orders: Order[] = better ? [{ power, order: 'upgrade', regiments: [better.id] }] : [];

  const n = guard(game, power, enemies.filter((e) => powers.includes(e)), army);
  const [stay, strike] = [army.slice(0, n), army.slice(n)];
  const send = (regiments: readonly Regiment[], to: ProvinceId): void => {
    const going = regiments.filter((r) => r.province !== to).map((r) => r.id);
    if (going.length) orders.push({ power, order: 'march', regiments: going, to });
  };
  send(stay, provinceOf(game, power));

  // undefined — ничьи области: их берут без войны (Э9).
  const target = aim(game, power, [undefined, ...enemies], strike);
  if (target) {
    const ready = strike.filter((r) => borders(game.board, r.province, target.to));
    const attack: Order = { power, order: 'attack', regiments: ready.map((r) => r.id), to: target.to };
    // Ч29: казны на поход нет — стоит у границы.
    if (wins(game, ready, arm(game).filter((r) => r.province === target.to), target.to) && validate(game, attack).ok) orders.push(attack);
    else send(strike, target.from);
  }
  for (const enemy of enemies) if (tired(game, power, enemy, army) && !vow.waits(enemy)) orders.push({ power, order: 'peace', to: enemy });

  // Одна война за раз, и только с тем, у кого есть что взять.
  const row = game.state.settings.powers;
  if (vow.attacks && !enemies.length && !target && army.length >= ARMY && game.state.turn % COUNCIL === row.indexOf(power)) {
    const size = (p: PowerId): number => arm(game).filter((r) => r.owner === p).length;
    const prey = others.filter((p) => !vow.spares.includes(p) && aim(game, power, [p], army)).sort((a, b) => size(a) - size(b))[0];
    if (prey) orders.push({ power, order: 'war', to: prey });
  }
  return orders;
}

export function warrior(game: Game, power: PowerId, vow = FREE): Order[] {
  const kind = muster(game, power);
  const regiments = arm(game).filter((r) => r.owner === power).length + (kind ? 1 : 0);
  return [
    ...(kind ? [{ power, order: 'enlist', kind, count: 1 }] : []),
    ...steward(kind ? after(game, power, kind) : game, power, regiments).flatMap((order) => {
      if (order.order === 'research') return [];
      if (order.order !== 'trade') return [order];
      const gun = gunBids(game, power);
      // Что нужно на пушку, не продаёт.
      const offers = Object.fromEntries(Object.entries(order.offers as Lots).filter(([good]) => !(good in gun)));
      return [{ ...order, bids: withGun(order.bids as Lots, gun), offers }];
    }),
    ...study(game, power, shelf(game, power).money > RESERVE, WISH),
    ...wage(game, power, vow),
  ];
}
