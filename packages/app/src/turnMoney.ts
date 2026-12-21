// Деньги хода по статьям: куда ушли и откуда пришли. Один словарь статей на итог хода и на лист «Конец хода». DOM нет.
import type { GameEvent, PowerId } from '@imp/rules';
import { cashed } from '@imp/rules/content';

/** Статья: знак (как у строки итога), имя и сумма. */
export interface Coin {
  readonly key: string;
  readonly sign: string;
  readonly text: string;
  readonly n: number;
}

/** Статьи по модулю-источнику: имя заявки склада — `модуль:…`. */
export const ITEMS: Readonly<Record<string, { sign: string; text: string }>> = {
  industry: { sign: 'fig:workers/peasant', text: 'Рабочие' },
  civilians: { sign: 'fig:units/engineer', text: 'Отряды и работы' },
  army: { sign: 'arm:lineInfantry', text: 'Полки' },
  navy: { sign: 'ship:battle', text: 'Корабли' },
  technology: { sign: 'Наука', text: 'Наука' },
  trade: { sign: 'Рынок', text: 'Рынок' },
  diplomacy: { sign: 'Страны', text: 'Страны' },
  interest: { sign: 'money', text: 'Проценты по долгу' },
  sales: { sign: 'Рынок', text: 'Продажи' },
  profit: { sign: 'deed:colony', text: 'Доход колоний' },
  riches: { sign: 'gold', text: 'Богатства' },
  plunder: { sign: 'money', text: 'Добыча' },
  selloff: { sign: 'money', text: 'Распродажа за долг' },
};

const coin = (key: string, n: number): Coin => ({ key, n, ...(ITEMS[key] ?? { sign: 'money', text: key }) });

/** Сумма по статьям, крупные первыми; нулевые не в счёт. */
export function tally(parts: Iterable<readonly [key: string, n: number]>): Coin[] {
  const sums = new Map<string, number>();
  for (const [key, n] of parts) if (n) sums.set(key, (sums.get(key) ?? 0) + n);
  return [...sums].filter(([, n]) => n > 0).map(([key, n]) => coin(key, n)).sort((a, b) => b.n - a.n);
}

export const total = (coins: readonly Coin[]): number => coins.reduce((sum, c) => sum + c.n, 0);

type Data = Record<string, any>; // данные событий описаны в api модулей; здесь читаются только названные поля

/** Деньги прошлого хода по событиям: списанное складом (рынок — по сделкам), проценты, выручка, распродажа за долг, добыча и прочий приход — всё, что меняет казну. */
export function moneyOf(events: readonly GameEvent[], me: PowerId): { spent: Coin[]; got: Coin[] } {
  const spent: [string, number][] = [];
  const got: [string, number][] = [];
  for (const { type, data } of events) {
    const d = (data ?? {}) as Data;
    // Заявка рынка берёт деньги на все заявки сразу, а лишнее возвращает: трата рынка — по сделкам.
    if (type === 'stock/spent' && d.power === me && !String(d.id).startsWith('trade:')) spent.push([String(d.id).split(':')[0]!, d.cost?.money ?? 0]);
    else if (type === 'trade/deal' && d.buyer === me) spent.push(['trade', d.count * d.price]);
    else if (type === 'trade/deal' && d.seller === me) got.push(['sales', d.count * d.price]);
    else if (type === 'credit/interest' && d.power === me) spent.push(['interest', d.sum ?? 0]);
    else if (type === 'trade/profit' && d.power === me) got.push(['profit', d.money ?? 0]);
    else if (type === 'transport/riches' && d.power === me) got.push(['riches', d.money ?? 0]);
    else if (type === 'stock/plundered') (d.power === me ? got : d.from === me ? spent : []).push(['plunder', d.money ?? 0]);
    else if (type === 'credit/sold' && d.power === me) got.push(['selloff', d.sum ?? 0]);
    // Й34: перехваченные богатства — деньги перехватчику.
    else if (type === 'navy/caught' && d.hunter === me) got.push(['plunder', cashed(d.prize ?? {}).money]);
  }
  return { spent: tally(spent), got: tally(got) };
}
