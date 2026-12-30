// Кто кого и чем может ударить и сколько это снимет. Состояние не меняет.
import { COVER, LUCK } from '@imp/rules/content';
import { col, distance, neighbors } from './hex.ts';
import { roll } from './rng.ts';
import { green, isArtillery, isCavalry, isLoose, isPike, specOf, type Battle, type Unit } from './types.ts';
import { unitAt } from './moves.ts';

/** Во сколько раз удар на поле мягче удара свода (Ч11): там раунд — весь бой, здесь — один выстрел из многих. */
export const SOFT = 2;
/** Лес укрывает от огня; холм даёт стрелку клетку дальности. Этого в оригинале не было. */
export const WOODS_COVER = 30;
/** Разгон конницы: прошла две клетки и больше — бьёт сильнее. По линейной пехоте и в лес разгона нет; она же отвечает коннице сильнее. */
export const CHARGE = { run: 2, plain: 30, pikes: 50 };
/** Умения родов войск, в процентах и клетках. У каждого рода своё дело — лист «Роли полков в бою». */
export const SKILL = {
  /** Рассыпной строй: огонь по лёгкой пехоте слабее. */
  loose: 33,
  /** Выстрелил и отошёл: клеток после выстрела. */
  withdraw: 2,
  /** Залп с места: тяжёлая пехота, не шедшая в этот ход. */
  volley: 25,
  /** Картечь: лёгкая артиллерия по цели не дальше `near` клеток. */
  canister: 50,
  near: 2,
  /** Пролом: тяжёлая артиллерия по пушкам форта и по стене. */
  breach: 100,
  /** Прислуга под саблями: конница по орудию. */
  crew: 100,
  /** Таран: копейная конница с разгона от `ramRun` клеток; цель не отвечает. */
  ram: 100,
  ramRun: 3,
  /** Рубка бегущих: лёгкая конница по разбитому. */
  chase: 100,
  /** На скаку: встречный огонь по лёгкой коннице слабее. */
  gallop: 50,
  /** Кираса: тяжёлая конница в рукопашной теряет меньше. */
  cuirass: 25,
  /** Толпа: дубинщики за каждый свой полк рядом, не больше `mobMost`. */
  mob: 10,
  mobMost: 3,
  /** На глазах у генерала: соседи теряют меньше духа; генерал пал — всё войско теряет `fall`. */
  eye: 25,
  fall: 15,
};
const STORM = new Set(['grenadiers', 'guards']);

/** С какой стороны стены клетка: −1 — снаружи, 1 — во дворе, 0 — на самой стене или стены нет. */
export const sideOfWall = (b: Battle, cell: number): number => (b.wall < 0 ? 0 : Math.sign(col(b.w, cell) - b.wall));
/** Стоит у стены: её видно и по ней можно стрелять из ружей. */
export const posted = (b: Battle, cell: number): boolean => neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'wall' || b.ground[n] === 'breach');
const behindWall = (b: Battle, cell: number): boolean => neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'wall') && !neighbors(b.w, b.h, cell).some((n) => b.ground[n] === 'breach');

export const reach = (b: Battle, u: Unit, from: number): number => specOf(b, u).range + (b.ground[from] === 'hill' ? 1 : 0);

/** Достаёт ли огнём с клетки `from` до клетки `to`: дальность и стена. Заряжено ли ружьё, не смотрит. */
export function sees(b: Battle, u: Unit, target: Unit, from = u.at, to = target.at): boolean {
  const s = specOf(b, u);
  if (s.fire <= 0 || s.range < 2 || distance(b.w, from, to) > reach(b, u, from)) return false;
  const a = sideOfWall(b, from), t = sideOfWall(b, to);
  // Артиллерия бьёт через стену по всем; лучники — навесом, тоже по всем.
  if (a * t >= 0 || isArtillery(s) || s.arm === 'archers') return true;
  // Ружья через стену бьют только по тем, кто стоит на ней или у неё, и только стоя у неё сами.
  return (target.gun || posted(b, to)) && (a < 0 || posted(b, from));
}

/** Может ли выстрелить с клетки `from`; `chance` — выстрел в чужой ход, сбережённым огнём. */
export function canFire(b: Battle, u: Unit, target: Unit, from = u.at, chance = false): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || target.side === u.side || (target.fate !== 'ok' && target.fate !== 'broken')) return false;
  if (chance ? u.reserved <= 0 : u.acted) return false;
  // Тяжёлая артиллерия в ход, когда её катили, не стреляет (Ч15).
  if (!chance && s.arm === 'heavyArtillery' && !u.gun && (u.moved > 0 || from !== u.at)) return false;
  return sees(b, u, target, from);
}

export function canMelee(b: Battle, u: Unit, target: Unit, from = u.at): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || u.acted || u.gun || target.gun || s.melee <= 0 || s.arm === 'general') return false;
  if (target.side === u.side || (target.fate !== 'ok' && target.fate !== 'broken')) return false;
  return neighbors(b.w, b.h, from).includes(target.at);
}

/** Чем полк ударит цель с этой клетки: вплотную выбирает сильнейшее, выстрел — без ответа. */
export function attackKind(b: Battle, u: Unit, target: Unit, from = u.at): 'fire' | 'melee' | null {
  const s = specOf(b, u);
  const fire = canFire(b, u, target, from), melee = canMelee(b, u, target, from);
  if (fire && melee) return s.fire >= s.melee ? 'fire' : 'melee';
  return fire ? 'fire' : melee ? 'melee' : null;
}

/** Укрытие цели от огня, в процентах. Гренадеры и гвардия бьют стоящих у стены без укрытия, тяжёлая артиллерия — пушки в стене. */
function cover(b: Battle, u: Unit, target: Unit, from: number): number {
  if (b.fort && sideOfWall(b, from) < 0) {
    if (target.gun) return specOf(b, u).arm === 'heavyArtillery' ? 0 : COVER[b.fort] ?? 0;
    if (sideOfWall(b, target.at) > 0 && behindWall(b, target.at)) return STORM.has(u.kind) ? 0 : COVER[b.fort] ?? 0;
  }
  return b.ground[target.at] === 'woods' ? WOODS_COVER : 0;
}

/** Сколько клеток разгона нужно этой коннице. */
const runUp = (b: Battle, u: Unit): number => (specOf(b, u).arm === 'lanceCavalry' ? SKILL.ramRun : CHARGE.run);
/** Разгон: конница прошла достаточно и бьёт не по линейной пехоте и не в лес. */
export const charges = (b: Battle, u: Unit, target: Unit, run: number): boolean =>
  isCavalry(specOf(b, u)) && run >= runUp(b, u) && !isPike(specOf(b, target)) && b.ground[target.at] !== 'woods';

/** Средние потери цели от одного удара (Ч11, делённое на SOFT) с умениями рода войск. `run` — клеток пройдено в этот ход; `chance` — встречный выстрел. */
export function blow(b: Battle, u: Unit, target: Unit, how: 'fire' | 'melee', from = u.at, run = u.moved, chance = false): number {
  const s = specOf(b, u), t = specOf(b, target);
  let hit = (green(u) * (how === 'fire' ? s.fire : s.melee) * (10 + u.medals) * (9 - t.armor)) / (1000 * SOFT);
  const more = (percent: number): void => { hit *= (100 + percent) / 100; };
  if (how === 'fire') {
    more(-cover(b, u, target, from));
    if (isLoose(t)) more(-SKILL.loose);
    if (s.arm === 'heavyInfantry' && run === 0) more(SKILL.volley);
    if (s.arm === 'lightArtillery' && distance(b.w, from, target.at) <= SKILL.near) more(SKILL.canister);
    if (s.arm === 'heavyArtillery' && !u.gun && target.gun) more(SKILL.breach);
    if (chance && t.arm === 'lightCavalry') more(-SKILL.gallop);
  } else {
    if (charges(b, u, target, run)) more(s.arm === 'lanceCavalry' ? SKILL.ram : CHARGE.plain);
    if (isCavalry(s) && isArtillery(t)) more(SKILL.crew);
    if (s.arm === 'lightCavalry' && target.fate === 'broken') more(SKILL.chase);
    if (t.arm === 'heavyCavalry') more(-SKILL.cuirass);
    if (u.kind === 'clubmen') more(SKILL.mob * Math.min(SKILL.mobMost, neighbors(b.w, b.h, from).filter((n) => { const x = unitAt(b, n); return x && x !== u && x.side === u.side && x.kind === 'clubmen' && x.fate === 'ok'; }).length));
  }
  return hit;
}

/** Ответ в рукопашной: цель бьёт силой до удара (Ч14); линейная пехота встречает конницу сильнее. Разбитые, орудия и те, кого снёс таран, не отвечают. */
export function riposte(b: Battle, u: Unit, target: Unit, run = u.moved): number {
  const t = specOf(b, target);
  if (target.fate !== 'ok' || target.gun || isArtillery(t)) return 0;
  if (specOf(b, u).arm === 'lanceCavalry' && charges(b, u, target, run)) return 0;
  const hit = blow(b, target, u, 'melee', target.at, 0);
  return isPike(t) && isCavalry(specOf(b, u)) ? (hit * (100 + CHARGE.pikes)) / 100 : hit;
}

/** Залп перед рукопашной: тяжёлая конница, подъехав вплотную, сперва стреляет. */
export const pistols = (b: Battle, u: Unit, target: Unit, from = u.at): number =>
  specOf(b, u).arm === 'heavyCavalry' && specOf(b, u).fire > 0 ? blow(b, u, target, 'fire', from, 1) : 0;

/** Может ли полк после удара ещё отойти: лёгкая пехота — на две клетки после выстрела, лёгкая конница — на остаток хода. */
export function slips(b: Battle, u: Unit, how: 'fire' | 'melee'): number {
  const s = specOf(b, u);
  if (s.arm === 'lightCavalry') return u.mp;
  return isLoose(s) && how === 'fire' ? SKILL.withdraw : 0;
}

/** Ч17: удар гуляет вокруг среднего; −1 — слабый, 1 — меткий. */
export function dice(b: Battle, hit: number): { hit: number; luck: -1 | 0 | 1 } {
  if (hit <= 0) return { hit: 0, luck: 0 };
  const chance = roll(b, LUCK.odds);
  const force = chance === 0 ? LUCK.weak : chance === 1 ? LUCK.strong : 100 - LUCK.spread + roll(b, 2 * LUCK.spread + 1);
  return { hit: Math.max(1, Math.round((hit * force) / 100)), luck: chance === 0 ? -1 : chance === 1 ? 1 : 0 };
}

/** От и до, что покажет подсказка перед ударом. */
export const spread = (hit: number): [number, number] => (hit <= 0 ? [0, 0] : [Math.max(1, Math.round((hit * (100 - LUCK.spread)) / 100)), Math.max(1, Math.round((hit * (100 + LUCK.spread)) / 100))]);

/** Сколько снимет со стены выстрел артиллерии. */
export const shellHit = (b: Battle, u: Unit): number => Math.max(1, Math.round((green(u) * specOf(b, u).fire * 1.3 * (specOf(b, u).arm === 'heavyArtillery' ? 100 + SKILL.breach : 100)) / 10000));
export function canShell(b: Battle, u: Unit, cell: number): boolean {
  const s = specOf(b, u);
  if (u.fate !== 'ok' || u.acted || !isArtillery(s) || u.gun || b.ground[cell] !== 'wall') return false;
  if (s.arm === 'heavyArtillery' && u.moved > 0) return false;
  return !b.units.some((x) => x.gun && x.at === cell && x.fate === 'ok') && distance(b.w, u.at, cell) <= reach(b, u, u.at);
}
