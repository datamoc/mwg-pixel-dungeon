/**
 * The Imp quest vault's actors (ROADMAP R058e; tag `v3.3.8`): `VaultSentry` (`actors/mobs/npcs/VaultSentry.java`),
 * `VaultLaser` (`.../npcs/VaultLaser.java`), `VaultMob`/`VaultRat` (`actors/mobs/VaultMob.java`, `VaultRat.java`) and
 * `VaultFlameTraps` (`actors/blobs/VaultFlameTraps.java`, set up by `VaultLevel.VaultFlameTrap.setupTrap()`).
 *
 * In `v3.3.8` all of them are harmless "tester" actors: the sentries only flash "!!!" and play a sound when their scan
 * or beam crosses the hero, the flame vents only do the same, and the rat's `damageRoll()` is 0. What they exercise is
 * the planned 4.0 AI, which is what is ported: the scan cones (`ConeAOE`, `mechanics/cone.ts`), the warning telegraph
 * one turn ahead, the cooldown/burst cadence, and the rat's three-state sight model (sleeping and wandering detection
 * that depends on facing, an "investigating" state before a chase, patrols along preset waypoints, and a ripple that
 * "leaks" its footsteps through walls).
 *
 * Per-creature state is one JSON-safe `VaultActorState` on `Creature.vault`, saved with the floor.
 *
 * Divergences (also `PORT_COVERAGE.md`):
 * - `Ballistica(STOP_SOLID)` is the framework's Bresenham `ballistica` over a duck-typed level whose "passable" means
 *   "not `SOLID`" (walls and decorations from the painted grid, plus a closed door: `Terrain.DOOR` carries `SOLID` in Java).
 * - `VaultMob.Wandering.detectionChance()` compares the raw angle difference, so a mob facing 170 degrees looking at
 *   a hero at -170 reads a 340 degree difference ("behind it"); the port wraps the difference to 0-180 (deliberate).
 * - The Investigate emote is shown with the Alert icon (this port's icon sheet carries only Alert and Lost), the
 *   `TalismanOfForesight.CharAwareness` hint when an unseen mob starts investigating has no model, and `throwItems()`
 *   (the sentries throwing an item lying on their cell) is not ported (nothing can lie on a pedestal in `v3.3.8`).
 * - `CheckedCell`/`TargetedCell` are tinted rectangles on the targeted-cell overlay, refreshed each turn.
 */
import type { DungeonScene } from '../dungeonScene';
import { runDrawFloat } from '../../adapters/gameSimulation';
import { Roguelike } from 'mwg';
import type { Creature, Step } from '../../combat';
import { charInvisible } from '../../simulation/buffs';
import { coneCells } from '../../mechanics/cone';
import { Terrain } from '../../spdLevelGen/paintLevel';
import { TILE } from '../../dungeonConstants';
import { runState } from '../../runState';
import { SPD_STATUS_COLOR } from '../../ui/spdTheme';
import { spawnBlastWave, spawnTrapSpecks } from '../../ui/effectBursts';
import { effectMarkSheet } from './shared';
import type { VaultFlameTrapSpec, VaultMobSpec } from '../../spdLevelGen/rooms/quest/vault/vaultTypes';

type MobState = 'sleeping' | 'wandering' | 'investigating' | 'hunting';

/** The fields of `VaultSentry`, `VaultLaser` and `VaultMob`; unused ones stay undefined for the other kinds. */
export interface VaultActorState {
	//VaultSentry
	scanWidth?: number; scanLength?: number; scanDirs?: number[][]; scanDirIdx?: number;
	scansAfterCooldown?: number; scansMade?: number; afterScanCooldown?: number;
	//VaultLaser
	laserDirs?: number[]; laserDirIdx?: number; afterShotCooldown?: number; shotsAfterCooldown?: number; shotsFired?: number;
	//shared by the two sentries
	curCooldown?: number; giveWarning?: boolean;
	/** The cells the last scan/beam crossed (drawn as `CheckedCell`s until the next act). */
	flash?: number[];
	//VaultMob
	mobState?: MobState; prevPos?: number; investigatingTurns?: number;
	wanderPositions?: number[]; wanderPosIdx?: number; target?: number; alerted?: boolean; lastHp?: number;
}

/** `VaultFlameTraps`: `curCooldowns`/`afterTriggerCooldowns`/`triggersAfterCooldown` per trap cell and the blob volumes. */
export interface VaultFlameState {
	traps: { cell: number; cur: number; after: number; triggers: number }[];
	volume: [number, number][];
}

/** Java field defaults + the room painter's assignments. */
export function initVaultActor(spec: VaultMobSpec): VaultActorState {
	switch (spec.kind) {
		case 'vaultSentry':
			return {
				scanWidth: spec.scanWidth, scanLength: spec.scanLength, scanDirs: spec.scanDirs.map((dirs) => [...dirs]), scanDirIdx: 0,
				curCooldown: 1, afterScanCooldown: spec.afterScanCooldown ?? 1, scansAfterCooldown: 1, scansMade: 0, giveWarning: false,
			};
		case 'vaultLaser':
			return {
				laserDirs: [...spec.laserDirs], laserDirIdx: 0, curCooldown: spec.curCooldown, afterShotCooldown: spec.afterShotCooldown,
				shotsAfterCooldown: 1, shotsFired: 0, giveWarning: spec.giveWarning ?? true,
			};
		case 'vaultRat':
			return {
				mobState: spec.wandering ? 'wandering' : 'sleeping', prevPos: -1, investigatingTurns: 0, alerted: false,
				...(spec.wanderPositions ? { wanderPositions: [...spec.wanderPositions], wanderPosIdx: spec.wanderPosIdx ?? 0 } : {}),
			};
	}
}

/** `Terrain` values with the `SOLID` flag (`Terrain.java`, tag `v3.3.8`) that a vault grid can hold. */
const SOLID_TERRAIN: ReadonlySet<number> = new Set([
	Terrain.WALL, Terrain.WALL_DECO, Terrain.LOCKED_DOOR, Terrain.CRYSTAL_DOOR, Terrain.BARRICADE, Terrain.LOCKED_EXIT,
	Terrain.BOOKSHELF, Terrain.STATUE, Terrain.STATUE_SP, Terrain.SECRET_DOOR,
]);

const cx = (cell: number, w: number): number => cell % w;
const cy = (cell: number, w: number): number => Math.floor(cell / w);

export const vaultActorMethods = {
	/** `Level.solid[cell]` as `Ballistica.STOP_SOLID` reads it. */
	isVaultSolid(this: DungeonScene, x: number, y: number): boolean {
		const paint = this.portedPaint;
		if (!paint || x < 0 || y < 0 || x >= paint.w || y >= paint.h) return true;
		if (SOLID_TERRAIN.has(paint.map[y * paint.w + x]!)) return true;
		//a closed door: `Terrain.DOOR` is `SOLID`, an open one (`OPEN_DOOR`) is not
		return this.doors.isDoor(x, y) && !this.doors.isOpen(x, y);
	},

	/**
	 * `new Ballistica(from, to, STOP_SOLID).subPath(1, dist)`: the cells from `from` (excluded) along the line through
	 * `to` and beyond, up to and including the first solid cell. Java's ballistica continues past its target until it
	 * collides; the framework's stops at the target, so the line is extended to the map edge first.
	 */
	vaultRay(this: DungeonScene, from: Step, toCell: number, extend = true): Step[] {
		const w = this.level.width, h = this.level.height;
		const to = { x: cx(toCell, w), y: cy(toCell, w) };
		let far = to;
		if (extend) {
			const dx = to.x - from.x, dy = to.y - from.y;
			let k = Math.max(w, h);
			do {
				far = { x: from.x + dx * k, y: from.y + dy * k };
				k--;
			} while (k > 0 && (far.x < 0 || far.y < 0 || far.x >= w || far.y >= h));
		}
		const level = {
			shape: 'square', inside: (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h,
			passable: (x: number, y: number) => !this.isVaultSolid(x, y),
		} as unknown as Roguelike.Level;
		return Roguelike.ballistica(level, from, far, { stop: 'impassable' }).cells.slice(1);
	},

	/** `new ConeAOE(new Ballistica(pos, scanDir, STOP_SOLID), length, width, STOP_SOLID | STOP_TARGET).cells`. */
	vaultScanCells(this: DungeonScene, sentry: Creature, dirCell: number, length: number, width: number): Step[] {
		const w = this.level.width;
		const source = { x: sentry.x, y: sentry.y };
		const core = this.vaultRay(source, dirCell);
		const collision = core.length > 0 ? core[core.length - 1]! : source;
		return coneCells({
			source, target: collision, degrees: width, maxDistance: length, width: w, height: this.level.height,
			trace: (from, to) => this.vaultRay(from, to.y * w + to.x, false),
		}).cells;
	},

	/** `Char.sprite.showStatus(NEGATIVE, "!!!")` + the cue, when `cell` holds the visible hero. */
	vaultHeroCaught(this: DungeonScene, cells: readonly Step[], cue: string): boolean {
		if (charInvisible(this.hero.buffs)) return false;
		if (!cells.some((cell) => cell.x === this.hero.x && cell.y === this.hero.y)) return false;
		this.showStatus(this.hero, '!!!', SPD_STATUS_COLOR.negative);
		runState.audio.cue(cue, 0.7);
		return true;
	},

	/** `VaultSentry.act()`. */
	takeVaultSentryTurn(this: DungeonScene, sentry: Creature): void {
		const v = sentry.vault;
		if (!v || !v.scanDirs) return;
		const w = this.level.width;
		v.flash = undefined;
		v.curCooldown = (v.curCooldown ?? 1) - 1;
		if (v.curCooldown <= 0) {
			const flash = new Set<number>();
			let visible = false;
			for (const dir of v.scanDirs[v.scanDirIdx ?? 0]!) {
				const cells = this.vaultScanCells(sentry, dir, v.scanLength ?? 0, v.scanWidth ?? 0);
				this.vaultHeroCaught(cells, 'zap');
				for (const cell of cells) {
					if (this.fov.isVisible(cell.x, cell.y)) { flash.add(cell.y * w + cell.x); visible = true; }
				}
			}
			if (visible) { v.flash = [...flash]; runState.audio.cue('zap', 0.35); }
			v.scanDirIdx = ((v.scanDirIdx ?? 0) + 1) % v.scanDirs.length;
			v.scansMade = (v.scansMade ?? 0) + 1;
			if (v.scansMade < (v.scansAfterCooldown ?? 1)) v.curCooldown = 1;
			else { v.scansMade = 0; v.curCooldown = v.afterScanCooldown ?? 1; }
		}
		this.refreshTargetedCellsOverlay();
	},

	/** `VaultLaser.act()`. */
	takeVaultLaserTurn(this: DungeonScene, laser: Creature): void {
		const v = laser.vault;
		if (!v || !v.laserDirs) return;
		v.flash = undefined;
		v.curCooldown = (v.curCooldown ?? 1) - 1;
		if (v.curCooldown <= 0) {
			const beam = this.vaultRay({ x: laser.x, y: laser.y }, v.laserDirs[v.laserDirIdx ?? 0]!);
			const visible = beam.some((cell) => this.fov.isVisible(cell.x, cell.y));
			this.vaultHeroCaught(beam, 'ray');
			if (visible && beam.length > 0) {
				const end = beam[beam.length - 1]!;
				//`Beam.DeathRay(sprite.center(), raisedTileCenterToWorld(collisionPos))`
				this.zapBeams.push({
					x1: (laser.x + 0.5) * TILE, y1: (laser.y + 0.5) * TILE, x2: (end.x + 0.5) * TILE, y2: (end.y + 0.5) * TILE,
					timeLeft: 0.5, duration: 0.5, color: 0xff4040, ray: true,
				});
				runState.audio.cue('ray', 0.35);
			}
			v.laserDirIdx = ((v.laserDirIdx ?? 0) + 1) % v.laserDirs.length;
			v.shotsFired = (v.shotsFired ?? 0) + 1;
			if (v.shotsFired < (v.shotsAfterCooldown ?? 1)) v.curCooldown = 1;
			else { v.shotsFired = 0; v.curCooldown = v.afterShotCooldown ?? 1; }
		}
		this.refreshTargetedCellsOverlay();
	},

	/**
	 * The cells to paint on the targeted-cell overlay: `TargetedCell`s (red) for the next scan/beam of every sentry and
	 * laser that is one turn from firing with `giveWarning` (only the hero-visible ones), and `CheckedCell`s for the
	 * cells the last scan crossed.
	 */
	vaultOverlayCells(this: DungeonScene): { warning: Step[]; checked: Step[] } {
		const warning: Step[] = [], checked: Step[] = [];
		if (!this.inVault()) return { warning, checked };
		const w = this.level.width;
		for (const c of this.creatures) {
			const v = c.vault;
			if (!v || c.hp <= 0) continue;
			for (const cell of v.flash ?? []) checked.push({ x: cell % w, y: Math.floor(cell / w) });
			if (v.curCooldown !== 1 || !v.giveWarning) continue;
			const sources: Step[][] = [];
			if (c.kind === 'vaultSentry' && v.scanDirs) {
				for (const dir of v.scanDirs[v.scanDirIdx ?? 0] ?? []) sources.push(this.vaultScanCells(c, dir, v.scanLength ?? 0, v.scanWidth ?? 0));
			} else if (c.kind === 'vaultLaser' && v.laserDirs) {
				sources.push(this.vaultRay({ x: c.x, y: c.y }, v.laserDirs[v.laserDirIdx ?? 0]!));
			}
			for (const cells of sources) for (const cell of cells) if (this.fov.isVisible(cell.x, cell.y)) warning.push(cell);
		}
		return { warning, checked };
	},

	//---------------------------------------------------------------------------------------------- VaultMob

	/** `Char.invisible == 0`, smoke and blindness included: the hero is in this mob's field of view. */
	vaultMobSeesHero(this: DungeonScene, mob: Creature): boolean {
		if (mob.buffs['blindness'] !== undefined) return false;
		const fov = new Roguelike.FieldOfView(this.level);
		fov.update(mob.x, mob.y, this.viewRadius());
		return fov.isVisible(this.hero.x, this.hero.y) && !this.smokeBlocksSight(mob.x, mob.y, this.hero.x, this.hero.y)
			&& !charInvisible(this.hero.buffs);
	},

	/** `getCloser(target)`: one step along the path; false when there is none. */
	vaultMobCloser(this: DungeonScene, mob: Creature, target: number): boolean {
		const w = this.level.width;
		const goal = { x: target % w, y: Math.floor(target / w) };
		if (mob.x === goal.x && mob.y === goal.y) return false;
		const next = this.pathfinder.find({ x: mob.x, y: mob.y }, goal, { blocked: this.wanderBlocked(mob, false) })[0];
		if (!next) return false;
		const from = mob.y * w + mob.x;
		const v = mob.vault!;
		v.prevPos = from;
		this.stepMonster(mob, next);
		//`VaultMob.move(step, travelling)`: an unseen mob within 6 cells of the hero ripples where it walks
		if (!this.fov.isVisible(mob.x, mob.y) && Roguelike.chebyshevDistance(mob, this.hero) <= 6) {
			spawnBlastWave(this.effectLayer, this.effectBursts, effectMarkSheet(runState.sprites.effects).get(2), mob.x, mob.y, 1,
				v.mobState === 'hunting' ? 0xff0000 : v.mobState === 'investigating' ? 0xff8800 : undefined);
		}
		return true;
	},

	/** `VaultMob.Wandering.randomDestination()`: the next preset waypoint (standing still if there is none). */
	vaultMobDestination(this: DungeonScene, mob: Creature): number {
		const v = mob.vault!;
		const w = this.level.width;
		const pos = mob.y * w + mob.x;
		if (!v.wanderPositions) v.wanderPositions = [pos];
		v.wanderPosIdx ??= 0;
		let wanderPos = v.wanderPositions[v.wanderPosIdx]!;
		if (wanderPos === pos) {
			if (v.wanderPositions.length > 1) {
				v.wanderPosIdx = (v.wanderPosIdx + 1) % v.wanderPositions.length;
				wanderPos = v.wanderPositions[v.wanderPosIdx]!;
			} else {
				//"reset this, representing the mob looking around in place"
				v.prevPos = pos;
			}
		}
		return wanderPos;
	},

	/** The detection chance of the mob's current state against the hero (`detectionChance(Char)` of each class). */
	vaultMobDetectionChance(this: DungeonScene, mob: Creature): number {
		const v = mob.vault!;
		const w = this.level.width;
		const distance = Roguelike.chebyshevDistance(mob, this.hero);
		const stealth = 1 + this.heroStealth();
		switch (v.mobState) {
			case 'sleeping': {
				//1 in (distance + stealth)^2, 0 below 10%
				const chance = 1 / Math.pow(distance + stealth, 2);
				return chance < 0.1 ? 0 : chance;
			}
			case 'investigating': {
				//1 in (distance/2 + stealth), reduced on the first turn the enemy is in view
				let chance = 1 / (distance / 2 + stealth);
				if (v.investigatingTurns === 1 && chance <= 1) chance -= 0.33;
				return chance;
			}
			default: {
				const prev = v.prevPos ?? -1;
				const previous = prev < 0 ? null : { x: prev % w, y: Math.floor(prev / w) };
				if (!previous || Roguelike.chebyshevDistance(previous, mob) !== 1) return 1 / (distance + stealth);
				const degrees = (a: Step, b: Step) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
				const movementDir = degrees(previous, { x: mob.x, y: mob.y });
				const enemyDir = degrees({ x: mob.x, y: mob.y }, { x: this.hero.x, y: this.hero.y });
				//the raw difference wraps at 180 degrees (Java compares it unwrapped, a bug; see the module header)
				let diff = Math.abs(enemyDir - movementDir);
				if (diff > 180) diff = 360 - diff;
				if (diff <= 45) return 1 / (distance / 2 + stealth);
				if (diff < 90) return 1 / (distance + stealth);
				const chance = 1 / Math.pow(distance + stealth, 3);
				return chance < 0.1 ? 0 : chance;
			}
		}
	},

	/** `Mob.notice()`-style alert + `Hero` awareness are presentation only here: the emote. */
	vaultMobEmote(this: DungeonScene, mob: Creature, kind: 'alert' | 'lost'): void {
		mob.emote = kind;
	},

	/**
	 * One `VaultMob` turn (`Mob.act()` over the `Sleeping`/`Wandering`/`Investigating`/`Hunting` states of `VaultMob`
	 * and `Mob`). Always consumes the turn; returns true so the dispatcher skips the shared AI.
	 */
	takeVaultMobTurn(this: DungeonScene, mob: Creature): boolean {
		const v = mob.vault;
		if (!v || !v.mobState) return false;
		const w = this.level.width;
		const pos = mob.y * w + mob.x;
		//damage wakes a sleeper into WANDERING and flags it `alerted` (`Mob.damage()`), which any later hit repeats
		if (v.lastHp !== undefined && mob.hp < v.lastHp) {
			v.alerted = true;
			if (v.mobState === 'sleeping') v.mobState = 'wandering';
		}
		if (v.mobState === 'sleeping' && mob.sleeping === false) { v.mobState = 'wandering'; v.alerted = true; }
		v.lastHp = mob.hp;
		const enemyInFOV = this.vaultMobSeesHero(mob);
		const hero = { x: this.hero.x, y: this.hero.y };
		const heroCell = hero.y * w + hero.x;
		const toHunting = (): void => {
			v.mobState = 'hunting';
			v.target = heroCell;
			v.alerted = true;
			this.vaultMobEmote(mob, 'alert');
		};
		const toInvestigating = (): void => {
			v.alerted = false;
			v.mobState = 'investigating';
			v.investigatingTurns = 0;
			v.target = heroCell;
			this.vaultMobEmote(mob, 'alert');
		};
		const continueWandering = (): void => {
			if (v.target !== undefined && v.target !== -1 && this.vaultMobCloser(mob, v.target)) return;
			v.target = this.vaultMobDestination(mob);
		};
		switch (v.mobState) {
			case 'sleeping': {
				mob.sleeping = true;
				if (enemyInFOV && runDrawFloat(1) < this.vaultMobDetectionChance(mob)) {
					//`Mob.Sleeping.awaken` -> HUNTING, then `VaultMob.Sleeping.awaken` turns that into INVESTIGATING
					mob.sleeping = false;
					if (!v.wanderPositions) v.wanderPositions = [pos];
					toInvestigating();
				}
				return true;
			}
			case 'wandering': {
				mob.sleeping = false;
				if (enemyInFOV && (v.alerted || runDrawFloat(1) < this.vaultMobDetectionChance(mob))) {
					//`VaultMob.Wandering.noticeEnemy()`
					toInvestigating();
					return true;
				}
				v.alerted = false;
				continueWandering();
				return true;
			}
			case 'investigating': {
				mob.sleeping = false;
				v.investigatingTurns = enemyInFOV ? (v.investigatingTurns ?? 0) + 1 : 0;
				if (enemyInFOV) v.target = heroCell;
				else if (Roguelike.chebyshevDistance(mob, { x: (v.target ?? pos) % w, y: Math.floor((v.target ?? pos) / w) }) <= 1) {
					//"we lose our target BEFORE reaching their last known position"
					this.vaultMobEmote(mob, 'lost');
					v.mobState = 'wandering';
					v.target = this.vaultMobDestination(mob);
					return true;
				}
				//`Mob.Wandering.act()` with the investigating chance, whose notice is the base one: HUNTING
				if (enemyInFOV && (v.alerted || runDrawFloat(1) < this.vaultMobDetectionChance(mob))) {
					toHunting();
					return true;
				}
				continueWandering();
				return true;
			}
			case 'hunting': {
				mob.sleeping = false;
				if (enemyInFOV && Roguelike.chebyshevDistance(mob, hero) === 1) {
					this.attack(mob, this.hero);
					return true;
				}
				if (enemyInFOV) v.target = heroCell;
				if (v.target !== undefined && v.target !== -1 && this.vaultMobCloser(mob, v.target)) return true;
				if (!enemyInFOV) {
					this.vaultMobEmote(mob, 'lost');
					v.mobState = 'wandering';
					v.target = this.vaultMobDestination(mob);
				}
				return true;
			}
		}
		return false;
	},

	//---------------------------------------------------------------------------------------------- VaultFlameTraps

	/** `VaultFlameTrap.setupTrap()` for every recorded trap: cooldowns into the blob, no volume yet. */
	setupVaultFlame(this: DungeonScene, specs: readonly VaultFlameTrapSpec[]): void {
		this.vaultFlame = {
			traps: specs.map((spec) => ({ cell: spec.cell, cur: spec.initialCD, after: spec.afterTriggerCD, triggers: spec.triggers })),
			volume: [],
		};
	},

	/** `VaultFlameTraps.act()`: `Blob.act()` (evolve, decay by 1) then the per-cell cooldown/trigger logic. */
	tickVaultFlameTraps(this: DungeonScene, ticks = 1): void {
		const flame = this.vaultFlame;
		if (!flame) return;
		const w = this.level.width;
		for (let tick = 0; tick < ticks; tick++) {
			const next = new Map<number, number>();
			let anyVisible = false, heroBurned = false;
			for (const [cell, vol] of flame.volume) {
				if (vol <= 0) continue;
				const x = cell % w, y = Math.floor(cell / w);
				//the hero is flagged, not burned; `CellEmitter ElmoParticle` when the cell is in view
				if (this.hero.x === x && this.hero.y === y) heroBurned = true;
				if (this.fov.isVisible(x, y)) {
					anyVisible = true;
					spawnTrapSpecks(this.effectLayer, this.effectBursts, x, y, 'elmo');
				}
				if (vol - 1 > 0) next.set(cell, vol - 1);
			}
			if (heroBurned) {
				this.showStatus(this.hero, '!!!', SPD_STATUS_COLOR.negative);
				runState.audio.cue('burning', 0.7);
			} else if (anyVisible) runState.audio.cue('burning', 0.35);
			for (const trap of flame.traps) {
				if (trap.after <= -1) continue;
				if (trap.cur <= 0) trap.cur = trap.after;
				trap.cur--;
				if (trap.cur <= 0) next.set(trap.cell, (next.get(trap.cell) ?? 0) + trap.triggers);
			}
			flame.volume = [...next];
		}
	},

	/** The cells with flame volume, for the hero-facing `tileDesc`/overlay (`VaultFlameTraps.tileDesc()`). */
	vaultFlameVolumeAt(this: DungeonScene, x: number, y: number): number {
		const cell = y * this.level.width + x;
		return this.vaultFlame?.volume.find(([c]) => c === cell)?.[1] ?? 0;
	},
};
