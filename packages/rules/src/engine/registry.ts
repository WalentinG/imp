// Список модулей партии, проверенный один раз: id и имена приказов уникальны,
// для каждой фазы — модули в порядке списка.

import type { ModuleId } from '../core/index.ts';
import type { PhaseCtx, PhaseResult, RulesModule } from './module.ts';
import { PHASES } from './phases.ts';

export interface PhaseStep {
  readonly module: RulesModule;
  readonly run: (ctx: PhaseCtx<unknown>) => PhaseResult<unknown>;
}

export interface Registry {
  readonly modules: readonly RulesModule[];
  readonly byId: ReadonlyMap<ModuleId, RulesModule>;
  readonly orderOwner: ReadonlyMap<string, RulesModule>;
  /** Индекс — номер фазы в PHASES. */
  readonly steps: readonly (readonly PhaseStep[])[];
}

export function buildRegistry(modules: readonly RulesModule<any>[]): Registry {
  const byId = new Map<ModuleId, RulesModule>();
  const orderOwner = new Map<string, RulesModule>();
  for (const module of modules) {
    if (byId.has(module.id)) throw new Error(`Модуль ${module.id} указан дважды`);
    byId.set(module.id, module);
    for (const name of Object.keys(module.orders ?? {})) {
      const other = orderOwner.get(name);
      if (other) throw new Error(`Приказ ${name} объявили ${other.id} и ${module.id}`);
      orderOwner.set(name, module);
    }
  }
  const steps = PHASES.map(({ id }) =>
    modules.flatMap((module) => {
      const run = module.phases?.[id];
      return run ? [{ module, run: run as PhaseStep['run'] }] : [];
    }),
  );
  return { modules, byId, orderOwner, steps };
}
