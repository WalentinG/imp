// Зарисовка летописи: за полками — местность, на ней те же фигуры, что в казарме, поверх — стрелки. Расстановка — loreScenes.ts, перо — lorePen.ts, вид — lore.css.
import type { RegimentKind } from '@imp/rules/content';
import { el } from './dom.ts';
import { armKinds, eraOf } from './economyKinds.ts';
import { figure } from './economyParts.ts';
import { kindIn } from './hireDuels.ts';
import { TALL, WIDE, scenery, shade, stroke } from './lorePen.ts';
import type { Man, Scene } from './loreScenes.ts';

const svg = (className: string, inside: string): HTMLElement => {
  const node = el('i', { className });
  node.innerHTML = `<svg viewBox="0 0 ${WIDE} ${TALL}">${inside}</svg>`;
  return node;
};

/** `kind` — чья летопись: он на месте `me`, прочие — виды его эпохи. */
export function picture(kind: RegimentKind, scene: Scene): HTMLElement {
  const man = (foe: boolean) => ([who, x, y, tall]: Man): HTMLElement => {
    const fig = figure('regiments', who === 'me' ? kind : (kindIn(who, eraOf(kind)) ?? armKinds(who)[0]!));
    fig.classList.toggle('lo-turn', foe);
    Object.assign(fig.style, { left: `${(x / WIDE) * 100}%`, bottom: `${(1 - y / TALL) * 100}%`, height: `${(tall / TALL) * 100}%` });
    return fig;
  };
  // Кто дальше, тот раньше: ближний его заслоняет.
  const deep = (men: readonly Man[]): Man[] => [...men].sort((a, b) => a[2] - b[2]);
  return el('div', { className: 'lo-pic', ariaHidden: 'true' },
    svg('lo-land', scenery(scene) + [...scene.ours, ...scene.foes].map(([, x, y, tall]) => shade(x, y, tall * 0.8)).join('')),
    ...deep(scene.ours).map(man(false)), ...deep(scene.foes).map(man(true)),
    svg('lo-marks', scene.marks.map(stroke).join('')));
}
