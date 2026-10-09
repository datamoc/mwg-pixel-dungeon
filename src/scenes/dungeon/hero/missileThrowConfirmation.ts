import type { DungeonScene } from '../../dungeonScene';
import type { Creature, GroundItem } from '../../../combat';
import { t } from '../../../i18n/index';
import { showConfirmWindow } from '../../../ui/portWindows';
import { CLASSES, type SpecialAction } from '../../../classes';
import { MWL_MISSILE_BY_CLASS, MWL_MISSILE_NAME_KEYS } from '../../../mwlContent';
import { TURN_COSTS } from '../../../simulation/heroActions';

/** Missile durability confirmation scene methods extracted without changing their flow. */
export const missileThrowConfirmationMethods = {
	missileThrowNeedsConfirm(this: DungeonScene): boolean {
		return this.missileLevel > 0 && this.ammo === 1 && this.ammoDurability <= this.missileDurabilityCost();
	},

	/** `WndOptions`' yes/no, worded with SPD's own `break_upgraded_warn_*` strings (title is the
	 * missile's own name, as Java's `Messages.titleCase(title())` is). "Yes" re-enters
	 * `useSpecial` with the confirmation latched, so the throw runs its one real path.
	 *
	 * **The target has to be handed back explicitly (fixed 2026-09-16).** `useSpecial` consumes
	 * `specialTarget` as it resolves the target, which happens *before* this warning is raised - so
	 * re-entering with only the confirmation flag set re-resolved the target from scratch (Java's
	 * `doThrow` is re-entered with the same `enemy`), and with no other visible candidate the throw
	 * simply did not happen: the player answered "Yes" and nothing was spent or hit. Passing the
	 * resolved target through re-latches exactly what Java keeps. */
	confirmMissileThrow(this: DungeonScene, title: string, target: Creature, asThrow = false): void {
		showConfirmWindow(
			this.gameWindows,
			title,
			t('port.confirm.lastmissile.desc'),
			t('port.confirm.lastmissile.yes'),
			t('port.confirm.lastmissile.no'),
			() => {
				this.missileThrowConfirmed = true;
				this.specialTarget = target;
				this.finishAimedSpecial(this.useSpecial(asThrow), asThrow);
			},
			0,
			() => this.settleBorrowedMissile(),
		);
	},

	/**
	 * The throw "special" of whatever missile stack is in the pile right now (R129). A class whose own special is a throw
	 * (Warrior, Rogue, Duelist) reads `CLASSES[...].special`; the Huntress's is the spirit bow and the Mage's the staff, yet
	 * Java lets both throw any carried missile from a quickslot, so `useSpecial(true)` resolves this stand-in instead and the
	 * class special is untouched. `sourceClass` is the pile's own class, so the damage range is the stack's (not the class's).
	 */
	thrownMissileSpecial(this: DungeonScene): SpecialAction {
		const definition = MWL_MISSILE_BY_CLASS.get(this.ammoSourceClass);
		return {
			kind: 'throw',
			labelKey: (definition && MWL_MISSILE_NAME_KEYS[definition.id]) ?? 'items.weapon.missiles.throwingstone.name',
			ammo: this.ammo,
			damage: [0, 0],
			sourceClass: this.ammoSourceClass,
		};
	},

	/**
	 * `Item.execute(AC_THROW)` for a carried missile stack, the default action of a quickslot/inventory tap (tag `v3.3.8`).
	 * The three throwing classes wield it (their T key throws the wielded pile - the port's `Belongings.thrownWeapon`); every
	 * other class throws it straight from the bag, so the Huntress keeps her spirit bow as the T-key action and still throws
	 * darts/javelins/boomerangs - which is what makes `Hero.attack()`'s Sniper's-Mark source reachable.
	 */
	useMissileStack(this: DungeonScene, id: string, instanceId?: string): void {
		if (CLASSES[this.heroClass].special.kind === 'throw') {
			//The pile is already wielded (the starting stones): the quickslot tap throws it, like the T key.
			if (!this.bag.find(id, instanceId) && this.wieldedPileHeld(id)) { this.onAction('special'); return; }
			this.wieldMissile(id, instanceId);
			return;
		}
		this.throwBagMissile(id, instanceId);
	},

	/**
	 * Lends the stack to the pile for exactly one throw and opens the aim: the pile is empty for these classes between throws
	 * (`settleBorrowedMissile` returns the remainder to the bag under the same identity, so its quickslot stays valid), which is
	 * what lets every pile-keyed rule (durability, level, set, class `proc()`, boomerang return, PinCushion) run unchanged.
	 */
	throwBagMissile(this: DungeonScene, id: string, instanceId?: string): void {
		if (this.borrowedMissile || !this.bag.find(id, instanceId)) return;
		this.wieldMissile(id, instanceId, true);
		if (this.ammo <= 0) return; //wieldMissile refused the stack (unknown class)
		this.borrowedMissile = true;
		this.useSpecial(true);
		//No target in sight (or a refusal): nothing opened, so the stack goes straight back.
		if (!this.aiming) this.settleBorrowedMissile();
	},

	/** Returns a lent stack's remaining units to the bag; a no-op unless a throw is borrowing the pile. */
	settleBorrowedMissile(this: DungeonScene): void {
		if (!this.borrowedMissile) return;
		this.borrowedMissile = false;
		this.stashWieldedMissile();
		this.refreshInventoryPanel();
		this.refreshToolbarQuickslots();
	},

	/**
	 * The tail of an aim's confirmation. `useSpecial` returns true once the shot is actually taken, and the keyboard path
	 * (`dispatchHeroAction`) spends the turn on that. The aim's re-entry used to drop the result, so a confirmed throw, bow
	 * shot or staff zap spent no turn at all (found while wiring R129 - a live Warrior throw advanced no clock). It now begins
	 * and spends the same `ranged` turn the dispatch would have, after a lent stack is back in the bag.
	 */
	finishAimedSpecial(this: DungeonScene, took: boolean, asThrow: boolean): void {
		if (!took) return;
		if (asThrow) this.settleBorrowedMissile();
		this.heroActions.beginTurn();
		this.heroActions.spendTurn(TURN_COSTS.ranged * this.heroActions.getTurnCostMod());
	},

	/** What a thrown unit leaves on the floor for a class with no wielded pile: its own stack identity (R129); `undefined` for the throwing classes, whose heaps stay the pile-keyed `stone` they always were. */
	thrownMissileHeapPayload(this: DungeonScene): NonNullable<GroundItem['item']> | undefined {
		return CLASSES[this.heroClass].special.kind === 'throw' ? undefined : this.wieldedMissilePayload(1);
	},
};
