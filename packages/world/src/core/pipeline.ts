// Граф этапов генерации. Каждый этап объявляет, что читает (deps), от каких настроек зависит (params)
// и что создаёт (run). Результаты кэшируются; при смене настроек пересчитываются только этапы,
// у которых изменились params, и всё, что от них зависит.

export interface Stage<Opt, Ctx, Out, K extends keyof Out = keyof Out, D extends keyof Out = keyof Out, P = unknown> {
  /** Имя результата в модели данных мира. */
  name: K;
  /** Результаты других этапов, которые этап читает. Только чтение. */
  deps: readonly D[];
  /** Часть настроек, от которой зависит результат. Изменилась — этап пересчитывается. */
  params(opt: Opt): P;
  run(input: Pick<Out, D>, params: P, ctx: Ctx): Out[K];
}

export interface StageStats {
  /** Сколько раз этап считался. */
  runs: number;
  /** Сколько раз результат взят из кэша. */
  hits: number;
  /** Время последнего расчёта, мс (без времени зависимостей). */
  ms: number;
  /** Номер версии результата: растёт при каждом пересчёте. */
  version: number;
}

interface Entry { value: unknown; key: string }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyStage<Opt, Ctx, Out> = Stage<Opt, Ctx, Out, any, any, any>;

export class Pipeline<Opt, Ctx, Out> {
  private readonly stages = new Map<keyof Out, AnyStage<Opt, Ctx, Out>>();
  private readonly order: (keyof Out)[] = [];
  private readonly cache = new Map<keyof Out, Entry>();
  private readonly stat = new Map<keyof Out, StageStats>();
  private readonly running = new Set<keyof Out>();
  private readonly pinned = new Map<keyof Out, unknown>();
  private readonly wrappers = new Map<keyof Out, (value: never) => unknown>();
  private ctx: Ctx;

  constructor(stages: readonly AnyStage<Opt, Ctx, Out>[], private opt: Opt, private readonly makeCtx: (opt: Opt) => Ctx, private readonly now: () => number = () => 0) {
    for (const s of stages) {
      for (const d of s.deps) if (!this.stages.has(d)) throw new Error(`этап «${String(s.name)}» читает «${String(d)}», который объявлен позже или не объявлен`);
      this.stages.set(s.name, s);
      this.order.push(s.name);
      this.stat.set(s.name, { runs: 0, hits: 0, ms: 0, version: 0 });
    }
    this.ctx = makeCtx(opt);
  }

  get options(): Opt { return this.opt; }
  get context(): Ctx { return this.ctx; }
  /** Имена этапов в порядке расчёта. */
  get names(): readonly (keyof Out)[] { return this.order; }
  depsOf(name: keyof Out): readonly (keyof Out)[] { return this.stage(name).deps; }

  private stage(name: keyof Out): AnyStage<Opt, Ctx, Out> {
    const s = this.stages.get(name);
    if (!s) throw new Error(`нет этапа «${String(name)}»`);
    return s;
  }
  private key(s: AnyStage<Opt, Ctx, Out>): string { return JSON.stringify(s.params(this.opt)) ?? ''; }

  /** Результат этапа. Считается при первом обращении вместе с тем, от чего зависит. */
  get<K extends keyof Out>(name: K): Out[K] {
    const s = this.stage(name), st = this.stat.get(name)!;
    if (this.pinned.has(name)) return this.pinned.get(name) as Out[K];
    const hit = this.cache.get(name);
    if (hit) { st.hits++; return hit.value as Out[K]; }
    if (this.running.has(name)) throw new Error(`цикл зависимостей на этапе «${String(name)}»`);
    this.running.add(name);
    try {
      const input: Partial<Out> = {};
      for (const d of s.deps as (keyof Out)[]) input[d] = this.get(d);
      const t0 = this.now();
      const raw = s.run(input as Pick<Out, keyof Out>, s.params(this.opt), this.ctx);
      const wrap = this.wrappers.get(name) as ((v: unknown) => unknown) | undefined;
      const value = wrap ? wrap(raw) : raw;
      st.ms = this.now() - t0;
      st.runs++;
      st.version++;
      this.cache.set(name, { value, key: this.key(s) });
      return value as Out[K];
    } finally {
      this.running.delete(name);
    }
  }

  /** Меняет настройки. Возвращает имена этапов, результаты которых устарели и будут пересчитаны при обращении. */
  update(opt: Opt): (keyof Out)[] {
    this.opt = opt;
    this.ctx = this.makeCtx(opt);
    const dirty = new Set<keyof Out>();
    for (const name of this.order) {
      const s = this.stage(name), e = this.cache.get(name);
      if ((e && e.key !== this.key(s)) || (s.deps as (keyof Out)[]).some((d) => dirty.has(d))) dirty.add(name);
    }
    for (const name of dirty) this.cache.delete(name);
    return [...dirty];
  }

  /**
   * Подменяет результат этапа готовым значением: сам этап больше не считается, зависящие от него пересчитываются.
   * Нужно лабораториям: например, подать лесу ровную землю вместо настоящего рельефа. unpin возвращает расчёт.
   */
  pin<K extends keyof Out>(name: K, value: Out[K]): (keyof Out)[] {
    this.stage(name);
    this.pinned.set(name, value);
    return this.invalidate(name);
  }
  unpin(name: keyof Out): (keyof Out)[] {
    this.pinned.delete(name);
    return this.invalidate(name);
  }

  /**
   * Пропускает результат этапа через функцию: этап считается как обычно, но зависящие от него видят изменённый результат.
   * Нужно лабораториям: например, умножить плотность леса на маску опушки. Функция не должна менять то, что получила.
   * wrap(name, null) снимает обёртку.
   */
  wrap<K extends keyof Out>(name: K, fn: ((value: Out[K]) => Out[K]) | null): (keyof Out)[] {
    this.stage(name);
    if (fn) this.wrappers.set(name, fn as (value: never) => unknown);
    else this.wrappers.delete(name);
    return this.invalidate(name);
  }

  /** Сбрасывает результат этапа и всех зависящих от него. */
  invalidate(name: keyof Out): (keyof Out)[] {
    const dirty = new Set<keyof Out>([name]);
    for (const n of this.order) if ((this.stage(n).deps as (keyof Out)[]).some((d) => dirty.has(d))) dirty.add(n);
    for (const n of dirty) this.cache.delete(n);
    return [...dirty];
  }

  stats(): Record<string, StageStats> {
    const o: Record<string, StageStats> = {};
    for (const n of this.order) o[String(n)] = { ...this.stat.get(n)! };
    return o;
  }
}
