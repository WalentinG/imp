// Знак строки итога (`readSign`) картинкой: флаг, рисунок «Стран», наука, фигура или иконка с листа.
import type { TechId } from '@imp/rules/content';
import { FLAGS } from './countryParts.ts';
import { el } from './dom.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import { readSign } from './reportSigns.ts';
import { techPicture } from './techFace.ts';

export const flagImg = (id: string): HTMLElement | null =>
  (FLAGS as readonly string[]).includes(id) ? el('img', { className: 'flag', src: `art/flags/${id}.svg`, alt: '' }) : null;

/** Знак строки (`readSign`): флаг, рисунок «Стран», наука, фигура или иконка с листа. */
export function signOf(sign: string | undefined): HTMLElement | null {
  if (!sign) return null;
  const { kind, name, group } = readSign(sign);
  if (kind === 'flag') return flagImg(name) ?? icon('Страны');
  if (kind === 'deed') return el('img', { className: 'sign', src: `art/countries/${name}.webp`, alt: '' });
  if (kind === 'tech') return techPicture(name as TechId);
  if (kind === 'fig') return figure(group as ArtGroup, name);
  return icon(name);
}

