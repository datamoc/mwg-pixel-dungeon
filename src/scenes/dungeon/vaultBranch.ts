/**
 * The Imp quest's vault branch, entry and exit (ROADMAP R058c; tag `v3.3.8`).
 *
 * Java's flow, split across `CityLevel.activateTransition()` and `EscapeCrystal`:
 * - Stepping onto the City's `BRANCH_EXIT` (the `AmbitiousImpRoom` centre) shows a "Developer Message" window.
 *   "Descend into the vault" detaches the item-charger buffs, stores the hero's belongings in a new `EscapeCrystal`
 *   (`storeHeroBelongings`: bundle of `belongings`, quickslot placeholders, `Dungeon.gold`, `Dungeon.energy`; then
 *   `belongings.clear()` and gold/energy zeroed), collects the crystal, equips a fresh identified `ClothArmor`,
 *   `updateHT(false)` and takes the transition. The window is skipped (the step is refused) while the hero has
 *   `AscensionChallenge` or `LostInventory`.
 * - Inside, `VaultLevel.activateTransition()` returns false (walking onto the entrance does nothing), `Hunger` and
 *   `Regeneration.regenOn()` are switched off, and there is no respawner.
 * - Using the crystal (`EscapeCrystal.execute(AC_USE)`) detaches the item buffs again, restores the stash (anything
 *   picked up in the vault is discarded with the cleared backpack), `updateHT(false)`, and climbs the
 *   `BRANCH_ENTRANCE -> BRANCH_EXIT` transition back to the City.
 *
 * `LostInventory` (the buff) is NOT part of this flow in Java: it is the Ankh-resurrection debuff
 * (`Hero.resurrect()`), whose only other users are item `keptThroughLostInventory()` checks. The ROADMAP row listed
 * it with the vault because the Java file sits beside the quest classes; nothing here needs it, so it is not ported
 * as part of R058 (the port's `confirmResurrect` has its own simplified inventory loss).
 *
 * Divergences, all recorded in PORT_COVERAGE.md:
 * - Java keeps `storedItems` (a `Bundle`) on the crystal item; the port's items are plain records, so the stash is a
 *   run-state field (`vaultStash`) that rides the save. While the crystal exists the two are equivalent.
 * - The belongings are many scene fields here (the bag plus ~35 equipment/ammo/ring/quickslot fields), not a
 *   `Belongings` object: `STASHED_FIELDS` names them and `ClothArmor`/unarmed are the port's own reset state
 *   (`armorId = 'clothArmor'`, `weaponId = 'startingWeapon'`, the same "no gear" floor `confirmResurrect` uses).
 * - Java arrives on the City floor beside the exit through the transition; the port places the hero on the exit cell
 *   (`beaconArrival`), the cell it stepped from.
 */
import type { DungeonScene } from '../dungeonScene';
import { branchAt } from '../../branches';
import { runState } from '../../runState';
import { t, titleCase } from '../../i18n/index';
import { showConfirmWindow } from '../../ui/portWindows';
import type { Step } from '../../combat';

/** The scene fields that make up `Hero.belongings` (equipment, ammo, ring, quickslots) and their per-item state. */
const STASHED_FIELDS = [
	'weaponId', 'weaponInstanceId', 'weaponSourceClass', 'weaponTier', 'weaponLevel', 'weaponAffix', 'weaponHardened',
	'weaponCursed', 'weaponCursedKnown', 'weaponIdentified', 'weaponCurseInfusionBonus', 'weaponCurseDurability',
	'weaponAugment', 'bowAugment', 'wandType', 'frostWand',
	'armorId', 'armorInstanceId', 'armorSourceClass', 'armorTier', 'armorLevel', 'armorGlyph', 'armorHardened',
	'armorCursed', 'armorCursedKnown', 'armorIdentified', 'armorCurseInfusionBonus', 'armorAugment', 'armorSealed',
	'armorAbility', 'armorCharge',
	'ammo', 'ammoSourceClass', 'ammoTippedSeed', 'ammoDurability', 'missileLevel', 'ammoSetId', 'missileThresholds',
	'equippedRing', 'equippedRing2', 'ringHtBonus', 'waterskin', 'quickslots',
] as const;

/** `EscapeCrystal.storedItems`: the hero's belongings, set aside while in the vault. JSON-safe (it rides the save). */
export interface VaultStash {
	fields: Record<string, unknown>;
	items: Record<string, unknown>[];
	gold: number;
	energy: number;
	/** The City floor cell of the `BRANCH_EXIT` the hero left from (where the crystal returns it). */
	exit: Step;
}

/** Maps/Sets become tagged arrays so a stash survives `JSON.stringify` and the run save. */
function encode(value: unknown): unknown {
	if (value instanceof Map) return { $map: [...value.entries()].map(([k, v]) => [encode(k), encode(v)]) };
	if (value instanceof Set) return { $set: [...value].map(encode) };
	if (Array.isArray(value)) return value.map(encode);
	if (value !== null && typeof value === 'object') {
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
	}
	return value;
}

function decode(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(decode);
	if (value !== null && typeof value === 'object') {
		const tagged = value as { $map?: [unknown, unknown][]; $set?: unknown[] };
		if (tagged.$map) return new Map(tagged.$map.map(([k, v]) => [decode(k), decode(v)]));
		if (tagged.$set) return new Set(tagged.$set.map(decode));
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
	}
	return value;
}

export const vaultBranchMethods = {
	/** `Dungeon.level instanceof VaultLevel`: inside the Imp quest's vault. */
	inVault(this: DungeonScene): boolean {
		return this.branch?.kind === 'vault';
	},

	/** `CityLevel.activateTransition()` for the `BRANCH_EXIT`: the "Developer Message" window. */
	promptVaultEntry(this: DungeonScene, exit: Step): void {
		//`hero.buff(AscensionChallenge.class) != null || hero.buff(LostInventory.class) != null` -> return false.
		//The port has no LostInventory buff (see the header); the ascension challenge is the only live case.
		if (this.ascensionChallengeActive) return;
		showConfirmWindow(this.gameWindows,
			titleCase(t('levels.citylevel.upcoming_quest_intro_title')),
			t('levels.citylevel.upcoming_quest_intro_body'),
			t('levels.citylevel.upcoming_quest_intro_yes'),
			t('levels.citylevel.upcoming_quest_intro_no'),
			() => this.enterVaultBranch(exit));
	},

	/** The "Descend into the vault" branch of `CityLevel.activateTransition()`'s window. */
	enterVaultBranch(this: DungeonScene, exit: Step): void {
		if (this.inBranch) return;
		//The mine's `enterMiningBranch` reasoning applies: a boomerang left in flight must come home before the map swaps
		//(and before the ammo counter is stashed).
		this.cancelBoomerangReturn();
		this.storeHeroBelongings(exit);
		//`new EscapeCrystal(); crystal.collect()`, then `hero.belongings.armor = new ClothArmor(); armor.identify()`.
		this.bag.add({ id: 'escapeCrystal', quantity: 1, identified: true, instanceId: this.newItemInstanceId('escapeCrystal') });
		this.resetGearToStarterState();
		this.syncHeroFromStats();
		this.captureActiveFloor();
		this.branch = branchAt(this.depth);
		this.activeFloorDepth = null;
		this.enterLevel();
	},

	/** `EscapeCrystal.storeHeroBelongings()`: bag, equipment and quickslots into the stash, then gold/energy to 0. */
	storeHeroBelongings(this: DungeonScene, exit: Step): void {
		const scene = this as unknown as Record<string, unknown>;
		const fields: Record<string, unknown> = {};
		for (const key of STASHED_FIELDS) fields[key] = encode(scene[key]);
		const items: Record<string, unknown>[] = [];
		for (const item of [...this.bag.items]) {
			const taken = this.bag.take(item.id, item.quantity, item.instanceId);
			if (taken) items.push(encode(taken) as Record<string, unknown>);
		}
		this.vaultStash = {
			fields, items,
			gold: this.heroStats.base('gold'),
			energy: this.alchemyEnergy,
			exit: { x: exit.x, y: exit.y },
		};
		this.heroStats.setBase('gold', 0);
		this.alchemyEnergy = 0;
		this.quickslots = [null, null, null, null, null, null];
	},

	/** `EscapeCrystal.restoreHeroBelongings()`: the stash back in, replacing whatever the hero holds. */
	restoreHeroBelongings(this: DungeonScene): void {
		const stash = this.vaultStash;
		if (!stash) return;
		//`hero.belongings.clear()`: the crystal and anything picked up in the vault go.
		for (const item of [...this.bag.items]) this.bag.take(item.id, item.quantity, item.instanceId);
		const scene = this as unknown as Record<string, unknown>;
		for (const key of STASHED_FIELDS) scene[key] = decode(stash.fields[key]);
		for (const item of stash.items) this.bag.add(decode(item) as Parameters<typeof this.bag.add>[0]);
		this.heroStats.setBase('gold', stash.gold);
		this.alchemyEnergy = stash.energy;
		this.vaultStash = null;
	},

	/** `hero.belongings.armor = new ClothArmor()` (identified) with no weapon: the port's starter/unarmed state. */
	resetGearToStarterState(this: DungeonScene): void {
		this.weaponId = 'startingWeapon';
		this.weaponInstanceId = undefined;
		this.weaponSourceClass = 'startingWeapon';
		this.weaponTier = 1;
		this.weaponLevel = 0;
		this.weaponAffix = null;
		this.weaponHardened = false;
		this.weaponCursed = false;
		this.weaponCursedKnown = false;
		this.weaponIdentified = true;
		this.weaponCurseInfusionBonus = false;
		this.weaponCurseDurability = 100;
		this.weaponAugment = null;
		this.bowAugment = null;
		this.armorId = 'clothArmor';
		this.armorInstanceId = undefined;
		this.armorSourceClass = 'clothArmor';
		this.armorTier = 1;
		this.armorLevel = 0;
		this.armorGlyph = null;
		this.armorHardened = false;
		this.armorCursed = false;
		this.armorCursedKnown = false;
		this.armorIdentified = true;
		this.armorCurseInfusionBonus = false;
		this.armorAugment = null;
		this.armorSealed = false;
		this.armorAbility = null;
		this.armorCharge = 0;
		//The wielded missile pile is a counter here, and its stack lives in the bag in Java: gone with the backpack.
		this.ammo = 0;
		this.ammoTippedSeed = undefined;
		this.missileLevel = 0;
		this.ammoSetId = '';
		this.missileThresholds = new Map();
		//`Wand.Charger`/`Artifact.ArtifactBuff`/`Ring.RingBuff` detach: no ring, no item bonuses.
		this.equippedRing = null;
		this.equippedRing2 = null;
		this.ringHtBonus = 0;
		this.waterskin = 0;
	},

	/** `EscapeCrystal.execute(AC_USE)`. */
	useEscapeCrystal(this: DungeonScene, _instanceId?: string): void {
		//`Dungeon.depth > 15 && < 20 && Dungeon.branch == 1 && Dungeon.level instanceof VaultLevel`; else nothing happens.
		if (!this.inVault()) return;
		const stash = this.vaultStash;
		runState.audio.cue('teleport', 0.7);
		this.cancelBoomerangReturn();
		this.restoreHeroBelongings();
		this.syncHeroFromStats();
		this.captureActiveFloor();
		this.branch = null;
		this.activeFloorDepth = null;
		//`LevelTransition(..., BRANCH_ENTRANCE, depth, 0, BRANCH_EXIT)`: back on the City floor at the exit cell.
		if (stash) this.beaconArrival = { x: stash.exit.x, y: stash.exit.y };
		this.enterLevel();
	},

};
