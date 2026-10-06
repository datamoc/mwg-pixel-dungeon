/**
 * Fear recovery moved to `./charState` (ROADMAP R128): `recoverFromFear` runs from
 * `Char.damage()` for every kind of victim, so it lives with the shared actor taxonomy.
 * This module stays as the import path so existing callers do not churn.
 */
export { FEAR_RECOVERY, recoverFromFear } from './charState';
