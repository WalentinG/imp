// Кто за кого играет: раздачи держав двум версиям бота и места по кругу.
import type { PowerId } from '@imp/rules';
import { SIX } from './maps.ts';

/** Ъ32: все 20 способов отдать новому боту три державы из шести; остальные — у прежнего. */
export const DEALS: readonly (readonly PowerId[])[] = SIX.flatMap((a, i) => SIX.slice(i + 1).flatMap((b, j) => SIX.slice(i + j + 2).map((c) => [a, b, c])));

/** Шесть расстановок по кругу: каждая держава по разу на каждом месте. */
export const ROUND: readonly (readonly PowerId[])[] = SIX.map((_, shift) => SIX.map((_, place) => SIX[(place + shift) % SIX.length]!));
