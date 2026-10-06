/**
 * Fear recovery moved into the `Char` class in `./charState` (ROADMAP R128): it runs from
 * `Char.damage()` for every kind of victim, so it lives with the shared actor taxonomy.
 * This module keeps the historical import path: same names, same behavior, single home.
 */
import { Char } from './charState';

export const FEAR_RECOVERY = Char.FEAR_RECOVERY;
export const recoverFromFear = Char.recoverFear;
