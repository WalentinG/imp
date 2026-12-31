// «Ведомости» — новости хода: вся мировая дипломатия (войны, мир, союзы, павшие и вошедшие в империю), свои открытые науки и первые находки исследователя.
// Союзы и присоединения чужих держав по-прежнему не попадают в строки итога (`events.ts`), но газета о них пишет: они видны и на экране «Страны». DOM нет.
import type { GameEvent } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState, type Discovered } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { seenOf } from './draft.ts';
import { titled } from './economyParts.ts';
import type { Party } from './party.ts';
import { provinceName } from './places.ts';
import { gives } from './techText.ts';
import { realmsOf } from './tribes.ts';
import { knowledge, ownFinds } from './unknown.ts';
import { powerName, word } from './words.ts';

export interface News {
  readonly kind: 'war' | 'fallen' | 'peace' | 'ally' | 'break' | 'join' | 'colony' | 'plea' | 'tech' | 'ore' | 'land';
  readonly head: string;
  readonly text: string;
  /** Рисунок заметки — знак строки итога (`readSign`). */
  readonly sign: string;
  /** Стороны: их флаги стоят по бокам рисунка. */
  readonly sides: readonly string[];
  /** О самом игроке. */
  readonly mine: boolean;
}
export interface Gazette {
  /** Город выпуска, год и номер. */
  readonly line: string;
  readonly world: readonly News[];
  readonly home: readonly News[];
}

/** «Англия» → «Англии», «Берн» → «Берну», «Ирокезы» → «Ирокезам»; несклоняемое — как есть. */
export const toWhom = (name: string): string =>
  /ия$/.test(name) ? `${name.slice(0, -1)}и` : /[ая]$/.test(name) ? (name === 'Майя' ? name : `${name.slice(0, -1)}е`) : /[ыи]$/.test(name) && !['Тупи', 'Чероки'].includes(name) ? `${name.slice(0, -1)}ам` : /[бвгджзклмнпрстфхцчшщ]$/.test(name) ? `${name}у` : name;
/** «Англия объявила», «Берн объявил», «Гуроны объявили». */
const did = (name: string, verb: string): string => `${name} ${verb}${/[ая]$/.test(name) && name !== 'Майя' ? 'а' : /[ыи]$/.test(name) || name === 'Майя' ? 'и' : ''}`;

type Data = Record<string, any>; // данные событий описаны в api модулей; здесь читаются только названные поля
const RANK: readonly News['kind'][] = ['fallen', 'war', 'peace', 'join', 'ally', 'break', 'colony', 'plea'];

/** Новости хода; писать не о чем — `null`. */
export function gazetteOf(party: Party): Gazette | null {
  const { me, events, game } = party;
  const seen = seenOf(party);
  const known = knowledge(party);
  const land = seen.state.modules[CIVILIANS] as CiviliansState;
  const world: News[] = [];
  const home: News[] = [];
  const name = powerName;

  /** Ы34: кто из двух новых союзников в какую войну вступает — по фразе на каждого. */
  const joined = (a: string, b: string): string[] => [a, b].flatMap((power) => {
    const foes = events.filter((e) => e.type === 'diplomacy/war' && (e.data as Data).reason === 'alliance' && (e.data as Data).power === power).map((e) => name((e.data as Data).to));
    const friend = power === a ? b : a;
    return foes.length ? [`${power === me ? 'Мы вступаем' : `${name(power)} вступает`} в ${friend === me ? 'нашу войну' : 'войну союзницы'}. Враги: ${foes.join(', ')}.`] : [];
  });

  const abroad = ({ type, data }: GameEvent): Omit<News, 'mine'> | null => {
    const d = (data ?? {}) as Data;
    switch (type) {
      // Ы34: войны, в которые вступили вслед за союзником, стоят в заметке о союзе.
      case 'diplomacy/war': return d.reason === 'alliance' && d.to !== me ? null : { kind: 'war', sign: 'deed:war', sides: [d.power, d.to], head: `${did(name(d.power), 'объявил')} войну ${d.to === me ? 'нам' : toWhom(name(d.to))}`, text: d.power === me ? 'Манифест зачитан на площадях. Полки ждут приказа.' : d.to === me ? 'Посол покинул столицу. Пора укрепить границу.' : 'Послы разъехались, слово за пушками.' };
      case 'diplomacy/peace': return { kind: 'peace', sign: 'deed:peace', sides: [d.power, d.to], head: `${name(d.power)} и ${name(d.to)}: мир`, text: 'Договор подписан, пушки умолкли.' };
      case 'diplomacy/allied': return { kind: 'ally', sign: 'deed:ally', sides: [d.a, d.b], head: `${name(d.a)} и ${name(d.b)}: союз${joined(d.a, d.b).length ? ' и общая война' : ''}`, text: ['Грамоты скреплены печатями.', ...joined(d.a, d.b)].join(' ') + (joined(d.a, d.b).length ? '' : ' Напавший на одну ответит перед обеими.') };
      case 'diplomacy/allianceEnded': return { kind: 'break', sign: 'deed:pact', sides: [d.power, d.with], head: `Союз распался: ${name(d.power)} и ${name(d.with)}`, text: d.reason === 'refusal' ? 'На зов о помощи не ответили.' : d.reason === 'war' ? 'Вчерашние друзья взялись за оружие.' : d.reason === 'peace' ? 'Одна из сторон помирилась с врагом отдельно.' : 'Прежние клятвы забыты.' };
      case 'politics/fallen': return { kind: 'fallen', sign: 'capital', sides: [d.country, d.power], head: `${did(name(d.country), 'пал')}`, text: `Над столицей чужое знамя: ${name(d.power)}.` };
      case 'politics/annexed': return { kind: 'join', sign: 'deed:join', sides: [d.minor, d.power], head: `${name(d.minor)} входит в империю`, text: `Отныне у неё один государь: ${name(d.power)}.` };
      case 'politics/colonized': return { kind: 'colony', sign: 'deed:colony', sides: [d.power], head: `Новая колония: ${name(d.tribe)}`, text: `Знамя за морем подняла держава: ${name(d.power)}.` };
      case 'politics/freed': return { kind: 'colony', sign: 'deed:colony', sides: [], head: `Колония свободна: ${name(d.tribe)}`, text: 'Держава-хозяйка пала.' };
      case 'diplomacy/pleaded': return { kind: 'plea', sign: 'fort', sides: [d.minor], head: `${name(d.minor)} просит защиты`, text: `Враг у её границ: ${name(d.attacker)}.` };
      default: return null;
    }
  };

  /** Руда, найденная в этот ход впервые: других своих месторождений её ещё не было. */
  const found = events.filter((e) => e.type === 'civilians/surveyed' && (e.data as Data).power === me && (e.data as Data).found).map((e) => e.data as { cell: number; found: string });
  const mine = Object.values(land.surveys[me] ?? {}).filter(Boolean) as string[];
  const firsts = new Set<string>();

  for (const event of events) {
    const d = (event.data ?? {}) as Data;
    const item = known.secret(event) ? null : abroad(event);
    if (item) world.push({ ...item, mine: Object.values(d).includes(me) });
    if (event.type === 'technology/learned' && d.power === me) home.push({ kind: 'tech', sign: `tech:${d.tech}`, sides: [], mine: true, head: word('tech', d.tech), text: `Наши учёные добились своего. ${titled(gives(d.tech as TechId))}.` });
    if (event.type === 'civilians/surveyed' && d.power === me && d.found && !firsts.has(d.found) && mine.filter((g) => g === d.found).length <= found.filter((f) => f.found === d.found).length) {
      firsts.add(d.found);
      const { province } = seen.board.cells[Number(d.cell)]!;
      home.push({ kind: 'ore', sign: d.found, sides: [], mine: true, head: `Найдено впервые: ${word('good', d.found)}`, text: `Исследователь вернулся с образцами${province ? `: ${provinceName(seen, me, province)}` : ''}.` });
    }
    if (event.type === 'civilians/discovered' && d.power === me) {
      const cells = ownFinds(seen, me, (event.data as Discovered).cells);
      const { capitals } = seen.state.modules[POLITICS] as PoliticsState;
      const { tribes, colonies } = realmsOf(seen);
      for (const tribe of [...tribes, ...colonies.map((c) => c.tribe)].filter((t) => cells.includes(capitals[t]!))) home.push({ kind: 'land', sign: 'capital', sides: [], mine: true, head: `Новый народ: ${name(tribe)}`, text: 'Мореходы нашли их столицу за океаном.' });
      if (cells.length && cells.length === (land.seen[me] ?? []).length) home.push({ kind: 'land', sign: 'fig:units/explorer', sides: [], mine: true, head: 'Земля за океаном!', text: 'Наш корабль увидел берега Нового Света.' });
    }
  }
  if (!world.length && !home.length) return null;
  world.sort((a, b) => Number(b.mine) - Number(a.mine) || RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
  const capital = seen.board.cells[capitalOf(seen.state.modules[POLITICS] as PoliticsState, me) ?? -1]?.province;
  return { world, home, line: `${capital ? provinceName(seen, me, capital) : name(me)} · ${game.state.year} год · выпуск ${game.state.turn - 1}` };
}
