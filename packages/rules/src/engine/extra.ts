// Прибавка по державам: настройка модуля `extra` — держава → что она получает на старте сверх общего (Ъ31).

import type { ModuleId, PowerId } from '../core/index.ts';
import type { Settings } from './module.ts';

/** Прибавки модуля в порядке держав партии; кого в настройке нет, того нет и здесь. Лишнее имя — ошибка. */
export function extras<T>(settings: Settings, module: ModuleId): [PowerId, T][] {
  const extra = (settings.modules[module] as { readonly extra?: Readonly<Record<PowerId, T>> } | undefined)?.extra ?? {};
  for (const power of Object.keys(extra)) if (!settings.powers.includes(power)) throw new Error(`${module}: прибавка для ${power}, а такой державы нет`);
  return settings.powers.filter((p) => extra[p] !== undefined).map((p) => [p, extra[p]!]);
}
