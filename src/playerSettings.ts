import { Settings } from 'mwg';

/**
 * Shared player preferences for controls and setup options. Keep a single MWG Settings
 * instance: constructing another one for the same namespace also reapplies its saved
 * bindings to MWG's global Input module.
 */
export const playerSettings = new Settings({ namespace: 'mwg-pixel-dungeon-controls' });
