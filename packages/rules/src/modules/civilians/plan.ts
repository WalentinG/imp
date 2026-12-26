// Приказы отрядам за ход вместе: каждый проверен сам (checks.ts), но два могут мешать друг другу.

import type { Order } from '../../core/index.ts';
import { turnOrder } from '../trade/api.ts';
import { inspect, type Env, type Task } from './checks.ts';

export const forUnits = (orders: readonly Order[]): Order[] => orders.filter((o) => o.order !== 'hire');

interface Dropped {
  readonly order: Order;
  readonly reason: string;
}

/** Участок дороги или рельсов, одинаково с обоих концов; у остальных приказов null. */
const sectionOf = ({ unit, target, work }: Task): string | null => (work?.kind === 'road' || work?.kind === 'rail' ? [unit.cell, target].sort().join('-') : null);

/** Г2, Й27: что приказ занимает на весь срок: дорога и рельсы — участок, прочие стройки — клетку. Разведка и переходы никому не мешают. */
function sitesOf(task: Task): string[] {
  if (task.order.order === 'buy') return [`lot:${task.target}`]; // Й24
  if (!task.work || task.work.kind === 'survey') return [];
  return [sectionOf(task) ?? `${task.site}`];
}

/** Й24, Й27: на одно место в один ход пришли двое — остаётся тот, кто раньше по Б3. */
function contest(tasks: readonly Task[], env: Env, dropped: Dropped[]): Task[] {
  const row = turnOrder(env.settings.powers, env.turn);
  const taken = new Set<string>();
  const lost = new Set<Task>();
  for (const task of [...tasks].sort((a, b) => row.indexOf(a.unit.power) - row.indexOf(b.unit.power))) {
    const sites = sitesOf(task);
    if (sites.some((site) => taken.has(site))) lost.add(task);
    else for (const site of sites) taken.add(site);
  }
  dropped.push(...tasks.filter((t) => lost.has(t)).map(({ order }) => ({ order, reason: order.order === 'buy' ? 'землю купила другая держава' : 'здесь уже строят' })));
  return tasks.filter((t) => !lost.has(t));
}

/**
 * У одной державы остаётся первый по порядку приказ: один на отряд (Г22), на клетке одна её работа (Г2),
 * один участок дороги или рельсов — одна стройка. Потом державы делят места между собой.
 */
export function plan(orders: readonly Order[], env: Env): { tasks: Task[]; dropped: Dropped[] } {
  const tasks: Task[] = [];
  const dropped: Dropped[] = [];
  const busy = new Set<string>();
  const taken = new Set<string>();
  for (const order of orders) {
    const task = inspect(order, env);
    let reason: string | null = typeof task === 'string' ? task : null;
    if (typeof task !== 'string') {
      const section = sectionOf(task);
      // Стоять вместе можно, работать на одной клетке — нет: второй остаётся, где был.
      const place = section ?? (task.work || order.order === 'buy' ? `${task.site}` : null);
      if (busy.has(task.unit.id)) reason = 'отряду уже отдан приказ';
      else if (place && taken.has(`${order.power}:${place}`)) reason = section ? 'этот участок уже строят' : 'здесь уже работает другой отряд';
      else {
        busy.add(task.unit.id);
        if (place) taken.add(`${order.power}:${place}`);
        tasks.push(task);
      }
    }
    if (reason) dropped.push({ order, reason });
  }
  return { tasks: contest(tasks, env, dropped), dropped };
}
