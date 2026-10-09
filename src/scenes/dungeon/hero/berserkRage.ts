import type { DungeonScene } from '../../dungeonScene';
import { runDrawFloat } from '../../../adapters/gameSimulation';
import { Game } from 'mwg';
import { t } from '../../../i18n/index';
import { NEW_RAGE, rageDeathless, rageRecover, rageStart, rageTakeDamage, rageTick } from '../../../simulation/berserkRage';

/**
 * The Berserker's `Berserk` buff (`actors/buffs/Berserk.java`, `Hero.defenseProc`/`isAlive`, tag `v3.3.8`): rage builds
 * from the physical damage the hero takes, adds up to +50% damage while it lasts, and at 100% can be spent on a
 * shielded berserk that then needs recovering; Deathless Fury turns a fatal blow into that berserk at 0 HP. The pure
 * transitions live in `simulation/berserkRage.ts`; this module owns the hero, the extra shield pool and the death rule.
 *
 * The `berserk` buff (permanent value, like the other state carriers) is attached exactly while Java's buff would be:
 * from the first hit taken until the rage fades to nothing. `hero.berserkPower` mirrors `power` for the damage roll.
 *
 * Reductions (stated in `PORT_COVERAGE.md`): the contextual `ActionIndicator` uses Java's action-name text instead of
 * a dedicated HeroIcon represented by a contextual text button. A death-berserk keeps the hero at 1 HP with `rageZeroHp` standing in
 * for Java's real 0 HP (`isAlive()` overriding), and Java's berserk-shield priority (-1, drained last of all) is the
 * pool order here.
 */
export const berserkRageMethods = {
	/** Mirrors the rage onto the hero (damage roll) and attaches/detaches the icon buff. */
	rageSync(this: DungeonScene): void {
		const attached = this.subclass() === 'berserker' && (this.rageState.power > 0 || this.rageState.mode !== 'normal');
		this.hero.berserkPower = attached ? this.rageState.power : 0;
		if (attached) this.hero.buffs['berserk'] = 9999;
		else delete this.hero.buffs['berserk'];
		if (this.actionBar?.setBerserkAvailable(attached && this.rageState.mode === 'normal' && this.rageState.power >= 1)) {
			this.positionInterface(Game.current.width, Game.current.height);
		}
	},

	/** `Hero.defenseProc()`: every landed blow on a Berserker (after armor, before shields) builds rage. */
	rageOnDamage(this: DungeonScene, damage: number): void {
		if (this.subclass() !== 'berserker' || damage <= 0) return;
		const next = rageTakeDamage(this.rageState, damage, this.hero.maxHp, this.talentRank('endless_rage'));
		this.rageState = { ...this.rageState, ...next };
		this.rageSync();
	},

	/** `Char.damage()`'s shield drain applied to every pool, the berserk shield last (Java's shield priority order). */
	rageDrainShields(this: DungeonScene, amount: number): void {
		let left = amount;
		for (const pool of [this.sealBarrier, this.blockingBarrier, this.ascendedBarrier, this.heroBarrier, this.rageBarrier]) {
			if (left <= 0) break;
			left -= pool.absorb(left);
		}
	},

	/** `HoldFast.buffDecayFactor(hero)` (HoldFast.java, tag `v3.3.8`): rank 1/2/3 scales a decaying shield's
	 * drain (Berserk's, the Warrior seal's idle count) by 0.5/0.25/0 while the hero remains on the wait cell;
	 * anywhere else it detaches the buff - the same side effect Java's call has - and returns 1. */
	holdFastDecayFactor(this: DungeonScene): number {
		const holdFastRank = this.talentRank('hold_fast');
		const holdingFast = holdFastRank > 0 && this.holdFastX === this.hero.x && this.holdFastY === this.hero.y;
		if (!holdingFast) {
			this.holdFastX = null;
			this.holdFastY = null;
			return 1;
		}
		return [1, 0.5, 0.25, 0][holdFastRank] ?? 1;
	},

	/** `Berserk.act()`, once per hero turn. */
	rageTurn(this: DungeonScene): void {
		const decayFactor = this.holdFastDecayFactor();
		if (this.subclass() !== 'berserker' || (this.rageState.power <= 0 && this.rageState.mode === 'normal')) return;
		const result = rageTick(this.rageState, {
			hp: this.rageState.zeroHp ? 0 : this.hero.hp, maxHp: this.hero.maxHp, shielding: this.heroShieldPoolTotal(), regenOn: this.regenOn(), roll: runDrawFloat(1), decayFactor,
		});
		this.rageState = { ...this.rageState, ...result.rage };
		if (result.drain > 0) this.rageDrainShields(result.drain);
		if (result.detach) this.rageState = { ...NEW_RAGE, zeroHp: false };
		this.rageSync();
		//`act()`: an ended berserk that started at 0 HP is where the hero finally dies.
		if (result.ended && this.rageState.zeroHp) {
			this.rageState.zeroHp = false;
			this.hero.hp = 0;
			this.kill(this.hero, 'poison');
		}
	},

	/** `startBerserking()`: sets the shield (`setShield`, replacing the berserk pool) and the recovery debt. */
	rageBegin(this: DungeonScene, atZeroHp: boolean): void {
		const started = rageStart(this.rageState, {
			hp: atZeroHp ? 0 : this.hero.hp, maxHp: this.hero.maxHp,
			armorBuffedLevel: Math.max(0, this.degradedLevel(this.armorLevel)), deathlessFuryRank: this.talentRank('deathless_fury'),
		});
		this.rageState = { ...this.rageState, ...started.rage, zeroHp: atZeroHp };
		//`ShieldBuff.setShield(amount)`: keeps the higher of the current shield and the fresh amount.
		if (started.shield > this.rageBarrier.total) this.rageBarrier.add(started.shield - this.rageBarrier.total);
		this.say(t('port.log.shield', { amount: started.shield }), 'positive');
		this.rageSync();
	},

	/**
	 * `Berserk.doAction()`: the ability key. Needs the rage at 100% (the action button only exists then) and the broken
	 * seal on the worn armor, else "You need your broken seal to berserk!". Java's exact gate is
	 * `shield != null && shield.maxShield() > 0` - the seal buff attaches when sealed armor is equipped and never
	 * reads 0 for any equipped tier - so `armorSealed` is the same refusal for a Warrior in every practical case.
	 */
	rageAction(this: DungeonScene): void {
		if (this.rageState.mode !== 'normal' || this.rageState.power < 1) {
			this.say(t('actors.buffs.berserk.angered_desc', { 0: Math.floor(this.rageState.power * 100), 1: 0, 2: 0 }));
			return;
		}
		if (!this.armorSealed) {
			this.say(t('actors.buffs.berserk.no_seal'), 'warning');
			return;
		}
		this.rageBegin(false);
		this.refresh();
	},

	/**
	 * `Hero.isAlive()` / `Berserk.berserking()`: a fatal blow on a Berserker at 100% rage with Deathless Fury does not
	 * kill - it starts the berserk at 0 HP. Returns whether the hit was converted (the caller then leaves 1 HP).
	 */
	rageSurvivesDeath(this: DungeonScene): boolean {
		if (this.subclass() !== 'berserker' || !rageDeathless(this.rageState, this.talentRank('deathless_fury'))) return false;
		this.rageBegin(true);
		return true;
	},

	/** `Hero.earnExp()`: `Berserk.recover(percent)` pays a death-berserk's level debt. */
	rageOnExperience(this: DungeonScene, percent: number): void {
		if (this.subclass() !== 'berserker') return;
		this.rageState = { ...this.rageState, ...rageRecover(this.rageState, percent) };
		this.rageSync();
	},
};
