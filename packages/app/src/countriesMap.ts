// «Страны»: карта мира красками стран; линии войн и союзов, враги заштрихованы. Касание страны открывает её.
import type { Scene } from './countryParts.ts';
import { sign } from './countryParts.ts';
import { tiedWith, type Tie } from './countryTies.ts';
import { el } from './dom.ts';
import type { RealmMap, Shape } from './realmShapes.ts';
import { powerName } from './words.ts';

const WORDS: Readonly<Record<Tie['kind'], string>> = { war: 'война', ally: 'союз', plan: 'война в конце хода' };
/** Линия длиннее этого гнётся сильнее: иначе она ляжет на соседние. */
const LONG = 170;

/** Дуга между странами и её середина: там стоит знак. Войны и союзы гнутся в разные стороны. */
function arc(a: Shape, b: Shape, kind: Tie['kind']): { path: string; x: number; y: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const bend = (Math.hypot(dx, dy) > LONG ? 0.16 : 0.05) * (kind === 'ally' ? -1 : 1);
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  return { path: `M${a.x} ${a.y}Q${mx + 2 * dy * bend} ${my - 2 * dx * bend} ${b.x} ${b.y}`, x: mx + dy * bend, y: my - dx * bend };
}

export function countriesMap(scene: Scene, { box, shapes, borders }: RealmMap, picked: string): HTMLElement {
  const { me, ties } = scene;
  const { powers } = scene.seen.state.settings;
  const [left, top, width, height] = box;
  const at = new Map(shapes.map((s) => [s.id, s]));
  const place = (node: HTMLElement, x: number, y: number): HTMLElement => Object.assign(node, { style: `left:${((x - left) / width) * 100}%;top:${((y - top) / height) * 100}%` });

  const drawn = ties.flatMap((tie) => {
    const [a, b] = [at.get(tie.a), at.get(tie.b)];
    const hot = tie.a === picked || tie.b === picked;
    // Чужие союзы видны, только когда открыта одна из стран.
    return a && b && (hot || tie.kind !== 'ally') ? [{ ...arc(a, b, tie.kind), ...tie, hot, dim: !hot && tie.a !== me && tie.b !== me }] : [];
  });
  const foes = tiedWith(ties, me, 'war').flatMap((id) => at.get(id) ?? []);
  const chosen = at.get(picked);

  const view = el('div', { className: 'world' });
  view.style.setProperty('--r', String(width / height));
  view.innerHTML = `<svg viewBox="${box.join(' ')}" aria-hidden="true"><defs><pattern id="foe" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.5" height="9" fill="#8f1d12"/></pattern></defs>`
    + shapes.map((s, i) => `<path class="realm" data-i="${i}" d="${s.path}" fill="${scene.color(s.id)}"${s.id === picked || s.id === me ? '' : powers.includes(s.id) ? ' opacity=".85"' : ' opacity=".72"'}/>`).join('')
    + foes.map((s) => `<path d="${s.path}" fill="url(#foe)" opacity=".6"/>`).join('')
    + `<path class="inner" d="${borders}"/>`
    + shapes.map((s) => `<path class="edge" d="${s.path}"/>`).join('')
    + foes.map((s) => `<path class="edge foe" d="${s.path}"/>`).join('')
    + (chosen ? `<path class="edge picked" d="${chosen.path}"/>` : '')
    + drawn.map((t) => `<g class="tie ${t.kind}${t.hot ? ' hot' : ''}${t.dim ? ' dim' : ''}"><path class="under" d="${t.path}"/><path d="${t.path}"/></g>`).join('')
    + '</svg>';
  view.append(
    ...shapes.map((s) => place(el('b', { className: 'label', textContent: powerName(s.id) }), s.x, s.y)),
    ...drawn.map((t) => {
      const words = `${powerName(t.a)} — ${powerName(t.b)}: ${WORDS[t.kind]}`;
      return place(el('span', { className: `mark ${t.kind}${t.dim ? ' dim' : ''}`, role: 'img', title: words, ariaLabel: words }, sign(t.kind === 'ally' ? 'ally' : 'war')), t.x, t.y);
    }),
  );
  view.addEventListener('click', (e) => {
    const shape = shapes[Number((e.target as Element).closest<SVGElement>('.realm')?.dataset.i ?? -1)];
    if (shape) scene.go(shape.id);
  });
  return el('div', { className: 'sea' }, view);
}
