// Итог хода: события, которые игрок вправе видеть, строками по-русски; сперва важное. DOM нет.
import type { GameEvent, Order } from '@imp/rules';
import type { Battle } from '@imp/rules/modules/army';
import type { Discovered } from '@imp/rules/modules/civilians';
import type { Colonized } from '@imp/rules/modules/politics';
import { foeOf } from './against.ts';
import { allianceLine } from './allianceReport.ts';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { seenOf } from './draft.ts';
import { endingOf, type Ending } from './ending.ts';
import { visibleEvents } from './events.ts';
import { bundleText, orderText, plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { claimText, REPEATED } from './refusals.ts';
import { allianceSign, orderSign } from './reportSigns.ts';
import { NEW_WORLD, colonyLine, discoveries } from './newWorldReport.ts';
import { briefOf, type Brief } from './newsWords.ts';
import { emptyBlockades } from './raids.ts';
import { moneyOf, total, type Coin } from './turnMoney.ts';
import { purseOf, type Purse } from './purse.ts';
import { knowledge } from './unknown.ts';
import { orderCell } from './unitOrders.ts';
import { eventPart, orderPart, type Section } from './turnParts.ts';
import { shippedFreight, type Freight } from './freight.ts';
import { shippedRiches, type RichesSum } from './riches.ts';
import { foodPast, type FoodPast } from './foodBudget.ts';
import { craftsOf, ledgerOf, type Ledger } from './turnLedger.ts';
import { powerName, word } from './words.ts';

export interface Line {
  /** Порядок: 0 — важное, 1 — построено и нанято, 2 — открыто, 3 — привезено, 4 — рынок. */
  readonly rank: number;
  readonly text: string;
  /** Короткая подпись новости для листа «Торговля» (`newsWords.ts`); у строк с `goods` её нет. */
  readonly brief?: Brief;
  /** Отказ или потеря: строка выделяется. */
  readonly bad?: true;
  /** Куда ведёт строка: на клетку или на вкладку. */
  readonly cell?: { readonly x: number; readonly y: number };
  readonly tab?: string;
  /** Знак строки: имя с листа иконок, `flag:страна`, `deed:действие` (`art/countries`), `tech:наука` или `fig:раздел/вид` (`art/economy`). */
  readonly sign?: string;
  /** Товары строки числом: экран рисует их картинками вместо слов. */
  readonly goods?: Readonly<Record<string, number>>;
  /** Что ушло на `goods`: «6 древесины → 3 доски». */
  readonly from?: Readonly<Record<string, number>>;
  /** Деньги строки: выручка — больше нуля, трата — меньше. */
  readonly coin?: number;
  /** Сделки хода по товару: итог рисует их строкой с флагами. */
  readonly deal?: { readonly good: string; readonly sold: boolean; readonly price: number; readonly count: number; readonly with: readonly string[] };
  /** Бой за область: он — на листе «Бои» (`fights.ts`). */
  readonly battle?: Battle;
  /** Кто сделал это против игрока: на карте его знаки ставит `against.ts`. */
  readonly foe?: string;
  /** Раздел строки (`turnParts.ts`); `report` ставит её каждой. */
  readonly part?: Section;
}

export interface Report {
  readonly ending: Ending | null;
  readonly lines: readonly Line[];
  /** Деньги хода по статьям и что в казне теперь. */
  readonly money: {
    readonly spent: readonly Coin[];
    readonly got: readonly Coin[];
    readonly now: number;
    /** Казна до хода: что в ней теперь, плюс траты, минус приход. */
    readonly before: number;
    /** Что покажет верх экрана на новый ход и почему (`purse.ts`). */
    readonly map: Purse;
  };
  /** Перевозка хода по портам; её не было — null. */
  readonly freight: Freight | null;
  /** Богатства хода: что приехало, сколько денег дало и что пропало; не было — null. */
  readonly riches: RichesSum | null;
  /** Склад товар за товаром: было, откуда пришло, куда ушло, стало. */
  readonly ledger: Ledger;
  /** Кто сколько съел. */
  readonly food: FoodPast;
}

type Data = Record<string, any>; // данные события описаны в api модуля-источника; здесь читаются только названные поля
/** Область: имя и клетка её города. */
type Land = (province: unknown) => { name: string; cell?: Line['cell'] };
export type Writer = (d: Data, at: (cell: unknown) => Line['cell'], land: Land) => Omit<Line, 'rank'> | null;

const titled = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const name = (id: unknown): string => (id ? powerName(String(id)) : 'никто');
/** Вид полка или корабля из его имени: `england-arquebusiers-1`. Погибшего в состоянии уже нет. */
const kindOf = (id: unknown): string => String(id).split('-').at(-2) ?? String(id);
const CUT: Readonly<Record<string, string>> = { stock: 'нет товара на складе', holds: 'не хватило трюмов', money: 'не хватило денег', market: 'не нашлось встречной заявки' };

const captured: Writer = (d, _, land) => ({ sign: `flag:${d.power}`, cell: land(d.province).cell, text: `Область ${land(d.province).name} взята: ${name(d.power)}${d.from ? `; прежний владелец — ${name(d.from)}` : ''}` });

/** События, которые видят все. */
const PUBLIC: Readonly<Record<string, Writer>> = {
  'diplomacy/war': (d) => ({ sign: 'deed:war', text: `Война: ${name(d.power)} объявляет войну, противник — ${name(d.to)}`, tab: 'Страны' }),
  'diplomacy/peace': (d) => ({ sign: 'deed:peace', text: `Мир: ${name(d.power)} — ${name(d.to)}`, tab: 'Страны' }),
  'army/battle': (d, _, land) => ({ sign: 'arm:lineInfantry', battle: d as Battle, cell: land(d.province).cell, text: `Бой за область ${land(d.province).name}: нападает ${name(d.attacker)}, защищается ${name(d.defender)} — ${d.withdrew === 'attacker' ? 'враг слишком силён, нападавшие отошли без боя' : d.withdrew === 'defender' ? 'защитники отошли без боя' : d.won ? 'нападение удалось' : 'нападение отбито'}` }),
  'navy/battle': (d) => ({ sign: 'ship:battle', text: `Морской бой: ${name(d.seeker)} — ${name(d.found)}, победитель — ${name(d.winner)}` }),
  'army/captured': captured,
  'politics/captured': captured,
  'politics/fallen': (d) => ({ sign: `flag:${d.country}`, text: `Пала страна: ${name(d.country)}; столицу взяла ${name(d.power)}`, tab: 'Страны' }),
  'politics/won': (d) => ({ sign: `flag:${d.power}`, text: `Победа: ${name(d.power)}, областей ${d.provinces} из ${d.needed} нужных` }),
  'politics/freed': (d) => ({ sign: 'deed:colony', text: `Племя ${name(d.tribe)} больше не колония: хозяин пал`, tab: 'Страны' }),
};

/** Свои события: писатель зовётся, только если `power` события — игрок (у сделки — продавец или покупатель). */
const OWN: Readonly<Record<string, readonly [rank: number, write: Writer]>> = {
  ...NEW_WORLD,
  'diplomacy/peaceOffered': [0, (d) => ({ sign: 'deed:peace', text: `Мир предложен: ${name(d.to)}`, tab: 'Страны' })],
  'politics/annexed': [0, (d) => ({ sign: 'deed:join', text: `Присоединена страна: ${name(d.minor)}`, tab: 'Страны' })],
  'army/died': [0, (d) => ({ sign: `fig:regiments/${kindOf(d.regiment)}`, text: `Полк погиб: ${word('regiment', kindOf(d.regiment))} — ${d.reason}`, bad: true })],
  'army/disbanded': [1, (d) => ({ sign: `fig:regiments/${kindOf(d.regiment)}`, text: `Полк распущен: ${word('regiment', kindOf(d.regiment))}` })],
  'navy/disbanded': [1, (d) => ({ sign: `fig:ships/${kindOf(d.ship)}`, text: `Корабль распущен: ${word('ship', kindOf(d.ship))}` })],
  'navy/lost': [0, (d) => ({ sign: `fig:ships/${kindOf(d.ship)}`, text: `Корабль потерян: ${word('ship', kindOf(d.ship))} — ${d.reason}`, bad: true })],
  'civilians/died': [0, (d, at) => ({ sign: 'work', text: 'Отряд погиб', bad: true, cell: at(d.cell) })],
  'credit/warning': [0, (d) => ({ sign: 'money', text: `Долг ${d.debt} больше предела ${d.limit}`, bad: true, tab: 'Хозяйство' })],
  'credit/bankrupt': [0, (d) => ({ sign: 'money', text: `Банкротство: долг ${d.debt}`, bad: true, tab: 'Хозяйство' })],
  'industry/cut': [0, (d) => ({ sign: 'Хозяйство', text: `Производство урезано: ${word('recipe', d.recipe)} — ${d.count} из ${d.planned}`, bad: true, tab: 'Хозяйство' })],
  'trade/cut': [4, (d) => ({ sign: d.good, text: `${d.side === 'bid' ? 'Покупка' : 'Продажа'} урезана: ${word('good', d.good)} — ${d.count} из ${d.planned}, ${CUT[d.reason] ?? d.reason}`, bad: true, tab: 'Рынок' })],
  'industry/fed': [0, (d) => (d.died ? { sign: 'fig:workers/sick', text: `Рабочие умерли от голода: ${d.died}`, bad: true, tab: 'Хозяйство' } : null)],
  'army/fed': [0, (d) => (d.hungry ? { sign: 'arm:lineInfantry', text: `Полки голодают: ${d.hungry}`, bad: true, tab: 'Хозяйство' } : null)],
  'navy/fed': [0, (d) => (d.hungry ? { sign: 'ship:battle', text: `Корабли без еды: ${d.hungry}`, bad: true, tab: 'Хозяйство' } : null)],
  'civilians/improved': [1, (d, at) => ({ sign: 'fig:units/builder', text: `Клетка улучшена до уровня ${d.level}`, cell: at(d.cell) })],
  'civilians/roadBuilt': [1, (d, at) => ({ sign: 'fig:units/engineer', text: 'Дорога построена', cell: at(d.from) })],
  'civilians/railBuilt': [1, (d, at) => ({ sign: 'fig:units/railBuilder', text: 'Рельсы проложены', cell: at(d.from) })],
  'civilians/townUpgraded': [1, (d, at) => ({ sign: 'town', text: 'Город улучшен', cell: at(d.cell) })],
  'civilians/disbanded': [1, (d) => ({ sign: `fig:units/${kindOf(d.unit)}`, text: `Отряд распущен: ${word('unit', kindOf(d.unit))}` })],
  'civilians/portBuilt': [1, (d, at) => ({ sign: 'port', text: 'Порт построен', cell: at(d.cell) })],
  'civilians/fortBuilt': [1, (d, at) => ({ sign: 'fort', text: `Форт построен, уровень ${d.level}`, cell: at(d.cell) })],
  'civilians/surveyed': [1, (d, at) => ({ sign: d.found || 'terrain:M', text: `Разведка: ${d.found ? `найдено месторождение — ${word('good', d.found)}` : 'месторождения нет'}`, cell: at(d.cell) })],
  'civilians/hired': [1, (d, at) => ({ sign: `fig:units/${d.kind}`, text: `Нанят отряд: ${word('unit', d.kind)}`, cell: at(d.cell) })],
  'army/enlisted': [1, (d) => ({ sign: `fig:regiments/${d.kind}`, text: `Нанят полк: ${word('regiment', d.kind)}` })],
  'navy/built': [1, (d) => ({ sign: `fig:ships/${d.kind}`, text: `Построен корабль: ${word('ship', d.kind)}` })],
  'industry/recruited': [1, (d) => ({ sign: 'fig:workers/peasant', text: `Принято рабочих: ${d.count}`, tab: 'Хозяйство' })],
  'industry/trained': [1, (d) => ({ sign: `fig:workers/${d.level}`, text: `Обучено: ${word('worker', d.level)} × ${d.count}`, tab: 'Хозяйство' })],
  'industry/produced': [1, (d) => ({ sign: 'Хозяйство', goods: d.goods, text: `Произведено: ${bundleText(d.goods)}`, tab: 'Хозяйство' })],
  'technology/learned': [2, (d) => ({ sign: `tech:${d.tech}`, text: `Открыта наука: ${word('tech', d.tech)}`, tab: 'Наука' })],
  'diplomacy/opened': [2, (d) => ({ sign: `deed:${d.mission}`, text: `Открыто ${word('mission', d.mission)}: ${name(d.minor)}`, tab: 'Страны' })],
  'navy/caught': [3, (d, at) => ({ ...placed(at(d.port)), sign: 'ship:battle', bad: true, goods: d.goods, text: `Груз перехвачен: ${bundleText(d.goods)} — ${name(d.hunter)}` })],
  'transport/shipped': [3, (d) => {
    const [came, lost] = [bundleText({ ...d.byLand, ...sum(d.byLand, d.byWater) }), bundleText(d.lost)];
    const goods = { ...d.byLand, ...sum(d.byLand, d.byWater) };
    return came || lost ? { sign: 'ship:merchant', ...(lost ? {} : { goods }), text: [came && `Привезено: ${came}`, lost && `не вывезено: ${lost}`].filter(Boolean).join('; '), tab: 'Хозяйство' } : null;
  }],
};

/** Поле `cell`, только если клетка есть. */
const placed = (cell: Line['cell']): Pick<Line, 'cell'> => (cell ? { cell } : {});

const sum = (a: Record<string, number> = {}, b: Record<string, number> = {}): Record<string, number> =>
  Object.fromEntries(Object.entries(b).map(([good, n]) => [good, n + (a[good] ?? 0)]));

/** Итог последнего хода партии для игрока. */
export function report(party: Party): Report {
  const { me, game } = party;
  const seen = seenOf(party);
  const at = (cell: unknown): Line['cell'] => {
    const found = game.board.cells[Number(cell)];
    return found && { x: found.x, y: found.y };
  };
  const known = knowledge(party);
  const events = visibleEvents(party.events, me).filter((event) => !known.secret(event));
  const land: Land = (province) => ({ name: provinceName(seen, me, Number(province)), cell: provinceCell(seen, me, Number(province)) });
  /** С кем мир уже заключён этим ходом: звать к согласию поздно. */
  const settled = new Set(events.filter((e) => e.type === 'diplomacy/peace').map((e) => e.data as Data).flatMap(({ power, to }) => (power === me ? [to] : to === me ? [power] : [])));
  const retaken = new Set(events.filter((e) => e.type === 'politics/captured').map((e) => (e.data as Data).province));
  const crafts = craftsOf(events, me);
  const lines: Line[] = [];
  /** Сделки по товару одной строкой: цена у товара за ход одна. */
  const deals = new Map<string, { good: string; sold: boolean; price: number; count: number; with: string[] }>();

  for (const event of events) {
    const d = (event.data ?? {}) as Data;
    const refused = refusal(event, d);
    const before = lines.length;
    const part = refused ? orderPart(refused.order) : eventPart(event.type);
    tell(event, d, refused);
    const foe = foeOf(event, me);
    for (let i = before; i < lines.length; i++) lines[i] = { part, ...(foe ? { foe, bad: true as const } : {}), ...lines[i]! };
  }
  /** Строки одного события. */
  function tell(event: GameEvent, d: Data, refused: ReturnType<typeof refusal>): void {
    const alliance = allianceLine(event, me, events);
    if (refused) {
      if (refused.order.power === me) lines.push({ rank: 0, bad: true, sign: orderSign(seen, refused.order), ...placed(orderCell(seen, refused.order)), text: `Отказ: ${orderText(seen, refused.order)} — ${plain(refused.reason)}` });
    } else if (event.type === 'stock/refused') {
      if (d.power === me && !REPEATED.test(d.id)) lines.push({ rank: 0, bad: true, tab: 'Хозяйство', sign: 'Хозяйство', text: `Склад отказал: ${claimText(d.id)} — ${d.reason}${bundleText(d.cost) ? ` (нужно: ${bundleText(d.cost)})` : ''}` });
    } else if (event.type === 'diplomacy/peaceOffered' && d.to === me) {
      if (!settled.has(d.power)) lines.push({ rank: 0, tab: 'Страны', sign: 'deed:peace', text: `${name(d.power)} предлагает мир. Согласие — ваш приказ «мир» на экране «Страны»` });
    } else if (alliance) {
      lines.push({ rank: 0, tab: 'Страны', sign: allianceSign(alliance.text), ...alliance });
    } else if (event.type === 'trade/deal') {
      const sold = d.seller === me;
      const key = `${sold ? 'Продано' : 'Куплено'}: ${word('good', d.good)}`;
      const deal = deals.get(key) ?? { good: String(d.good), sold, price: d.price, count: 0, with: [] };
      deals.set(key, { ...deal, count: deal.count + d.count, with: [...deal.with, String(sold ? d.buyer : d.seller)] });
    } else if (event.type === 'industry/produced' && d.power === me && crafts.length) {
      for (const { recipe, from, to } of crafts) lines.push({ rank: 1, tab: 'Хозяйство', sign: Object.keys(to)[0]!, from, goods: to, text: `${titled(word('recipe', recipe))}: ${bundleText(from)} → ${bundleText(to)}` });
    } else if (event.type === 'civilians/discovered') {
      lines.push(...discoveries(seen, me, d as Discovered));
    } else if (event.type === 'politics/colonized') {
      lines.push({ rank: 0, sign: 'deed:colony', ...colonyLine(me, d as Colonized) });
    } else if (event.type === 'stock/plundered') {
      lines.push({ rank: 0, sign: 'money', ...(d.from === me ? { bad: true as const } : {}), text: `Казна разграблена: ${name(d.from)} теряет ${d.money}, получает ${name(d.power)}` });
    } else if (PUBLIC[event.type]) {
      if (event.type === 'army/captured' && retaken.has(d.province)) return; // то же самое скажет politics/captured
      const line = PUBLIC[event.type]!(d, at, land)!;
      // Свой бой — в «Важном»: напали на игрока (даже отбитое) или его нападение отбито.
      const hit = event.type === 'army/battle' && (d.defender === me || (d.attacker === me && !d.won));
      // Напали или объявили войну игроку — словами о нём, а не «держава — держава».
      const said = event.type === 'diplomacy/war' && d.to === me ? { text: `Война: ${name(d.power)} объявила вам войну` }
        : event.type === 'navy/battle' && d.found === me ? { text: `Морской бой: ${name(d.seeker)} напала — ${d.winner === me ? 'вы победили' : 'вы проиграли'}` } : {};
      lines.push({ rank: 0, ...line, ...said, ...(hit ? { bad: true, text: d.defender === me ? `На вас напала ${name(d.attacker)}: ${land(d.province).name} — ${d.won ? 'область потеряна' : 'нападение отбито'}` : line.text } : {}) });
    } else if (event.type === 'navy/caught' && d.hunter === me) {
      lines.push({ rank: 1, ...placed(at(d.port)), sign: 'ship:merchant', goods: d.goods, text: `Мы перехватили груз: ${bundleText(d.goods)} — ${name(d.power)}`, brief: { what: 'Перехвачен груз', about: `${bundleText(d.goods)} · ${name(d.power)}` } });
    } else if (OWN[event.type] && d.power === me) {
      const [rank, write] = OWN[event.type]!;
      const line = write(d, at, land);
      const brief = briefOf(event, seen, me);
      if (line) lines.push({ rank, ...line, ...(brief ? { brief } : {}) });
    }
  }
  for (const [key, { good, sold, price, count, with: sides }] of deals) {
    const side = `${sold ? 'покупател' : 'продав'}${sides.length > 1 ? (sold ? 'и' : 'цы') : sold ? 'ь' : 'ец'}`;
    lines.push({ rank: 4, part: 'market', tab: 'Рынок', sign: good, coin: (sold ? 1 : -1) * count * price, text: `${key} × ${count} по ${price} — ${side} ${sides.map(known.name).join(', ')}`, deal: { good, sold, price, count, with: sides } });
  }
  for (const { port, name: town } of emptyBlockades(party)) lines.push({ rank: 1, part: 'haul', ...placed(at(port)), sign: 'ship:battle', text: `Блокада: ${town} — груза не поймали`, brief: { what: 'Блокада без улова', about: town } });
  const flows = moneyOf(party.events, me);
  const shelf = (seen.state.modules[STOCK] as StockState)[me];
  const now = shelf?.money ?? 0;
  const money = { ...flows, now, before: now + total(flows.spent) - total(flows.got), map: purseOf(seen, party.draft, me) };
  const freight = shippedFreight(seen, me, events);
  return { ending: endingOf(party), money, freight, riches: shippedRiches(freight), ledger: ledgerOf(events, me, shelf ?? {}), food: foodPast(events, me), lines: lines.map((line, i) => [line, i] as const).sort(([a, i], [b, j]) => a.rank - b.rank || i - j).map(([line]) => line) };
}

/** Отказ в приказе: `engine/orderRejected` и `<модуль>/orderDropped` несут приказ и причину. */
function refusal(event: GameEvent, d: Data): { order: Order; reason: string } | null {
  return /\/order(Rejected|Dropped)$/.test(event.type) && d.order ? { order: d.order as Order, reason: String(d.reason ?? 'причина не названа') } : null;
}
