// Пробные числа баланса (10д, пункт 2) на один запуск турнира: --try '{"stock":{"money":4000},"characters":{"holland":{"army":6}},"headStart":{"small":{"stock":80}}}'.
// Файлы с числами не меняются, поэтому замеры «до» и «после» идут рядом.
import { HEAD_START, START_STOCK, type Bundle } from '@imp/rules/content';
import { CHARACTERS } from '../src/index.ts';

type Rows = Readonly<Record<string, object>>;
export interface Trial {
  readonly stock?: Bundle;
  readonly characters?: Rows;
  readonly headStart?: Rows;
}

/** Склад С2 с пробными числами; null — обычный. */
export let trialStock: Bundle | null = null;

export function tryOut({ stock, characters = {}, headStart = {} }: Trial): void {
  trialStock = stock ? { ...START_STOCK, ...stock } : null;
  for (const [table, rows] of [[CHARACTERS, characters], [HEAD_START, headStart]] as [Record<string, object>, Rows][])
    for (const [name, row] of Object.entries(rows)) {
      if (!table[name]) throw new Error(`Нет строки ${name}`);
      Object.assign(table[name], row);
    }
}
