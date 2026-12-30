// Военный режим карты: когда показывать приказы войскам, бои прошлого хода и пунктир высадки.
import type { DiplomacyState } from '@imp/rules/modules/diplomacy';

/** Идёт война игрока, и выбрано его войско или флот либо нажата его столица. */
export const warMode = (wars: DiplomacyState['wars'], me: string, kind: string | undefined, capital: boolean): boolean =>
  wars.some(([a, b]) => a === me || b === me) && (kind === 'army' || kind === 'fleet' || capital);
