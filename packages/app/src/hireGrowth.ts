// Во что растёт полк: виды рода от старого к новому, что какой открывает и сколько стоит переделка (Ш12). DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { REGIMENTS, type RegimentKind } from '@imp/rules/content';
import { TECHNOLOGY, regimentOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { upgradeCost } from './bookRows.ts';
import { armKinds, regimentStats, shut, type Stats } from './economyKinds.ts';
import { word } from './words.ts';

export interface Step {
  readonly of: RegimentKind;
  readonly name: string;
  readonly stats: Stats;
  /** Ещё впереди и закрыт наукой: её имя. Пройденный вид — `null`, даже если его науку пропустили: улучшают сразу до новейшего. */
  readonly tech: string | null;
  /** Цена улучшения до него: новый вид без ткани. */
  readonly cost: Readonly<Record<string, number>>;
}

export interface Growth {
  readonly steps: readonly Step[];
  /** Расти некуда с самого начала: кто приходит на смену. */
  readonly heir?: { readonly of: RegimentKind; readonly text: string };
}

export function growth(kind: RegimentKind, seen: Game, me: PowerId): Growth {
  const known = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const kinds = armKinds(REGIMENTS[kind].arm);
  const steps = kinds.map((of): Step => ({
    of, name: word('regiment', of), stats: regimentStats(of), cost: upgradeCost(of),
    tech: shut(kinds.slice(kinds.indexOf(of)).some((k) => regimentOpen(known, me, k)), (t) => t.regiment === of),
  }));
  // Новых лучников нет (У24): стрелков дальше ведёт лёгкая пехота с ружьём.
  return steps.length > 1 ? { steps } : { steps, heir: { of: 'calivermen', text: 'Улучшать не во что: на смену приходят каливерные стрелки.' } };
}
