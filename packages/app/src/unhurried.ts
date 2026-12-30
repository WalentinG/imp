// Долгая работа, которую видно: сперва страница рисует отклик на касание, потом считает, и ответ приходит не раньше `least` мс после показа — быстрый счёт не должен мелькнуть незамеченным.
/** Кадр с откликом на экране: первый его рисует, второй наступает, когда он уже показан. */
const shown = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))));

export async function unhurried<T>(work: () => T, least: number, painted: () => Promise<void> = shown): Promise<T> {
  await painted();
  const start = performance.now();
  const result = work();
  const left = start + least - performance.now();
  if (left > 0) await new Promise((done) => setTimeout(done, left));
  return result;
}
