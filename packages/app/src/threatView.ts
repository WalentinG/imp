// «Угроза» после новостей: стол полководца, на нём карта похода (`threatScene.ts`); областей несколько — ярлыки под картой, первой самая слабая. Нечего сказать — окна нет.
// Содержание — threats.ts, вид — threat.css.
import { el, fill } from './dom.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';
import { stagesOf, threatScene } from './threatScene.ts';
import { arrivals, threats } from './threats.ts';

/** `look` — закрыть и показать место на карте; `done` — закрыть. */
export function threatView(party: Party, look: (at: Point) => void, done: () => void): HTMLElement | null {
  const stages = stagesOf(threats(party), arrivals(party));
  if (!stages.length) return null;
  const close = (then: () => void): void => (veil.remove(), then());
  const act = (text: string, className: string, onclick: () => void): HTMLElement => el('button', { type: 'button', className, textContent: text, onclick });
  const [title, field, tabs] = [el('p', { className: 'th-title' }), el('div', { className: 'th-field' }), el('div', { className: 'th-tabs' })];
  const show = (at: number): void => {
    const stage = stages[at]!;
    title.textContent = stage.tone === 'calm' ? 'Чужие войска у границы' : 'Враг может ударить этим ходом';
    fill(field, threatScene(stage));
    if (stages.length > 1) fill(tabs, ...stages.map((s, i) => {
      const b = act(s.name, `th-tab ${s.tone}${i === at ? ' on' : ''}`, () => show(i));
      b.ariaLabel = `${s.name}: ${s.fate.toLowerCase()}`;
      return b;
    }));
    go.onclick = () => close(stage.town ? () => look(stage.town!) : done);
  };
  const go = act('На карту', 'th-go', done);
  const veil = el('div', { className: 'threat' }, el('div', { className: 'th-desk', role: 'dialog', ariaModal: 'true', ariaLabel: 'Угроза нападения' },
    title, field, tabs, el('div', { className: 'th-acts' }, go, act('Понятно', 'th-go main', () => close(done)))));
  show(0);
  veil.onkeydown = (e) => void (e.key === 'Escape' && close(done));
  return veil;
}
