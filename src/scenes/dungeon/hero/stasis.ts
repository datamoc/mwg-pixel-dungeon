import type { DungeonScene } from '../../dungeonScene';
import { mobActPriority } from '../../../simulation/actorPriorities';
import { runDrawInt } from '../../../adapters/gameSimulation';
import { Random } from 'mwg';
import { addBuff, type BuffId, type Creature, type Step } from '../../../combat';
import type { AnyMonsterId } from '../../../monsters';
import { t } from '../../../i18n/index';
import { runState } from '../../../runState';
import { findHolyTome } from '../../../items/holyTome';
import { CIRCLE8_OFFSETS } from '../../../simulation/wandering';
import { stasisCost, stasisDuration, stasisKeepsBuff, tomeCastGate, tomeChargeCap } from '../../../simulation/clericSpells';
import { TILE } from '../../../dungeonConstants';

/**
 * The Cleric's `Stasis` talent spell (`actors/hero/spells/Stasis.java`, tag `v3.3.8`): the powered ally leaves the dungeon, kept
 * in a hero-side `StasisBuff` for `30 + 30*points` turns, and reappears beside the hero when the buff ends or the spell is
 * re-cast for free. The stored ally is `DungeonScene.stasisAlly` (Java's `StasisBuff.stasisAlly`); it travels with the hero across
 * floors and is saved inside the active floor's creature list under `SavedCreature.inStasis` (see `captureActiveFloor`).
 */
export const stasisMethods = {
	/** `Stasis.getStasisAlly()`: the stored ally while the hero carries the `StasisBuff`. */
	stasisAllyOf(this: DungeonScene): Creature | undefined {
		return this.hero.buffs['stasisBuff'] !== undefined ? this.stasisAlly : undefined;
	},

	/**
	 * `Stasis.onCast()`: with a `StasisBuff` already running the cast is free and just ends it early (`StasisBuff.act()`); otherwise
	 * the powered ally is removed, keeping only its `POSITIVE`/`revivePersists` buffs (`stasisKeepsBuff`), the hero's `LifeLink` to it
	 * is detached, the hero spends one turn and the 2 charges. Java runs `onSpellCast` first in both arms, so the shared Satiated tail
	 * (`consumeSatiatedSpells`) and the zero/two-charge spend come before the ally moves - the Barrier it grants rides the ally into stasis.
	 */
	resolveStasis(this: DungeonScene, instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		const rank = this.talentRank('stasis');
		const active = this.hero.buffs['stasisBuff'] !== undefined;
		const ally = this.poweredAlly();
		if (!tome || rank <= 0 || (!active && !ally)
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), stasisCost(active)) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (this.hero.buffs['invisibility'] !== undefined) delete this.hero.buffs['invisibility'];
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, stasisCost(active), 'stasis');
		if (active) {
			this.releaseStasisAlly();
			return;
		}
		const stored = ally as Creature;
		const sprite = this.sprite(stored);
		this.zapBeams.push({
			x1: (this.hero.x + 0.5) * TILE, y1: (this.hero.y + 0.5) * TILE,
			x2: sprite.x + sprite.width / 2, y2: sprite.y + sprite.height / 2,
			timeLeft: 0.5, duration: 0.5, color: 0xffff44,
		});
		this.parkStasisAlly(stored);
		addBuff(this.hero, 'stasisBuff', Math.max(stasisDuration(rank), this.hero.buffs['stasisBuff'] ?? 0));
		runState.audio.cue('teleport', 0.7);
		//`if (hero.buff(LifeLink.class) != null && ....object == ally.id()) detach()` - the port's link partner is implicit (hero <-> powered ally),
		//and the ally just left the level, so the hero's half goes; the ally's own half rides its stored buffs.
		delete this.hero.buffs['lifeLink'];
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
	},

	/**
	 * `Actor.remove(ally)` + `killAndErase()` + `Dungeon.level.mobs.remove(ally)` + the buff filter: the creature leaves the scene (list,
	 * turn queue, sprite) but its object - hp, buffs, orders, barriers, id - is kept as `stasisAlly`.
	 */
	parkStasisAlly(this: DungeonScene, ally: Creature): void {
		for (const id of Object.keys(ally.buffs) as BuffId[]) {
			if (!stasisKeepsBuff(id)) delete ally.buffs[id];
		}
		const index = this.creatures.indexOf(ally);
		if (index >= 0) this.creatures.splice(index, 1);
		this.scheduler.remove(ally);
		const sprite = this.sprite(ally);
		this.monsterMotion.get(sprite)?.clear();
		this.monsterMotion.delete(sprite);
		this.healthBars.get(ally)?.destroy();
		this.healthBars.delete(ally);
		sprite.destroy();
		this.spriteFor.delete(ally.id);
		this.stasisAlly = ally;
	},

	/**
	 * `StasisBuff.act()`: the stored ally reappears on a random free passable neighbour of the hero (Java also accepts an `avoid` cell for a flyer,
	 * which this port's `Level` has no map for; with no free neighbour it takes a random neighbour cell anyway), loses its stale orders
	 * (`clearDefensingPos`), hands its `LifeLink` back to the hero for the remaining time, and the buff detaches. `at` overrides the cell
	 * (BeamingRay's stasis arm places the ally on its target cell instead). Returns the restored creature.
	 */
	releaseStasisAlly(this: DungeonScene, at?: Step): Creature | undefined {
		const parked = this.stasisAlly;
		delete this.hero.buffs['stasisBuff'];
		if (!parked) return undefined;
		this.stasisAlly = undefined;
		let cell = at;
		if (!cell) {
			const free: Step[] = [];
			for (const [dx, dy] of CIRCLE8_OFFSETS) {
				const x = this.hero.x + dx, y = this.hero.y + dy;
				if (this.level.inside(x, y) && !this.creatureAt(x, y) && this.level.passable(x, y)) free.push({ x, y });
			}
			if (free.length > 0) cell = free[runDrawInt(0, free.length)]!;
			else {
				const [dx, dy] = CIRCLE8_OFFSETS[runDrawInt(0, 8)]!;
				cell = { x: Math.min(this.level.width - 1, Math.max(0, this.hero.x + dx)), y: Math.min(this.level.height - 1, Math.max(0, this.hero.y + dy)) };
			}
		}
		//Rebuild the sprite through the ordinary restore path (`restoring`: no champion roll, no fresh stagger), then graft the stored object over the
		//placeholder creature so the ally keeps its id, hp, buffs and links.
		const placeholder = this.spawnMonster(parked.kind as AnyMonsterId, cell, true, parked.mimicLoot, true, parked.allyKind, false, undefined, undefined, parked.shamanType);
		const slot = this.creatures.indexOf(placeholder);
		this.creatures[slot] = parked;
		const sprite = this.spriteFor.get(placeholder.id);
		this.spriteFor.delete(placeholder.id);
		if (sprite) this.spriteFor.set(parked.id, sprite);
		parked.x = cell.x;
		parked.y = cell.y;
		if (sprite) { sprite.x = cell.x * TILE; sprite.y = cell.y * TILE; }
		this.syncLightAllyVisual(parked);
		this.scheduler.add(parked, 0, mobActPriority(parked.kind, parked.allyKind));
		//`DirectableAlly.clearDefensingPos()`: the standing orders are stale after the trip.
		if (parked.allyKind === 'ghost' || parked.allyKind === 'spiritHawk' || parked.allyKind === 'lightAlly' || parked.allyKind === 'shadowClone') {
			parked.allyDefendCell = undefined;
			parked.allyMovingToDefend = false;
		}
		//`Buff.prolong(hero, LifeLink.class, ally.buff(LifeLink.class).cooldown()).object = ally.id()`.
		const link = parked.buffs['lifeLink'];
		if (link !== undefined) this.hero.buffs['lifeLink'] = Math.max(link, this.hero.buffs['lifeLink'] ?? 0);
		this.playTeleportAppear(cell, cell, parked);
		this.occupyTeleportedCharacter(parked);
		runState.audio.cue('teleport', 0.7);
		return parked;
	},

	/** The per-turn expiry half of `StasisBuff.act()`: a stored ally whose buff has run out (the generic hero clock detached it) reappears. */
	tickStasisExpiry(this: DungeonScene): void {
		if (this.stasisAlly !== undefined && this.hero.buffs['stasisBuff'] === undefined) this.releaseStasisAlly();
	},
};
