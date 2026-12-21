// Здоровье полка и корабля для плитки: сила 0–100 и медали. DOM здесь нет.
import { medalsOf, strengthOf, type Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';

export interface Health {
  /** 0–100: у полка — сила (Ш14), у корабля — целость корпуса (100 − урон, Щ7). */
  readonly strength: number;
  /** Ш13, Щ10. */
  readonly medals: number;
}

export const regimentHealth = ({ losses, points }: Pick<Regiment, 'losses' | 'points'>): Health => {
  const medals = medalsOf(points);
  return { strength: strengthOf(losses, medals), medals };
};

export const shipHealth = ({ damage, points }: Pick<Ship, 'damage' | 'points'>): Health => ({ strength: Math.max(0, 100 - damage), medals: medalsOf(points) });

/** Цвет полоски: целые — зелёные, потрёпанные — охра, на грани — красные. */
export const healthTone = (strength: number): 'good' | 'worn' | 'low' => (strength >= 70 ? 'good' : strength >= 35 ? 'worn' : 'low');
