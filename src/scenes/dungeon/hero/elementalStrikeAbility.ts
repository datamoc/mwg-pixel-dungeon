import type { DungeonScene } from '../../dungeonScene';
import type { ArmorAbilityDef } from '../../../armorAbilities';
import { Random, Roguelike } from 'mwg';
import { runDrawChance, runDrawFloat, runDrawInt, runDrawNormal, runDrawRange, runPickElement } from '../../../adapters/gameSimulation';
import { simulationRandom } from '../../../adapters/mwgRandom';
import { UNSTABLE_DELEGATES } from '../../../items/itemAffixes';
import { t } from '../../../i18n/index';
import { directedPowerBoost, elementalAnnoyingChance, elementalBaseDamage, elementalBlobAmount, elementalBlockingShield, elementalBloomingBudget, elementalCorruptingChance, elementalCurseChance, elementalFurrowStep, elementalGrimChance, elementalKineticSplash, elementalKnockback, elementalLuckyChance, elementalPowerMulti, elementalProjectingSplash, elementalRootsDuration, elementalSacrificialOther, elementalSacrificialSelf, elementalStrikeCone, elementalVampiricHeal } from '../../../simulation/duelistAbilities';
import { coneCells } from '../../../mechanics/cone';
import { runState } from '../../../runState';
import { spawnFlare } from '../../../ui/effectBursts';
import { EMBERS, FLOOR, GRASS, HIGH_GRASS } from '../../../dungeonConstants';
import { addBuff, buffBlocked, setBleeding, type Creature, type Step } from '../../../combat';
import { BOSS_KINDS, IMMOVABLE_KINDS, isLargeCreature } from '../../../monsters';
import { isOpenSpace } from '../../../simulation/crystalSpire';
import { Char } from '../../../simulation/charState';

/** ElementalStrike scene handler extracted behavior-identically to keep the ability table under its file budget. */
export const elementalStrikeAbilityMethods = {
	activateElementalStrike(this: DungeonScene, def: ArmorAbilityDef, cost: number, cell: Step | null): boolean {
		if (!cell) return false;
		//`new Ballistica(hero.pos, target, WONT_STOP)`: the aim ignores everything, so the
		//cone's own `STOP_SOLID | STOP_TARGET` rays are what stop at walls (Shockwave's shape).
		const aimPath = Roguelike.ballistica(this.level, { x: this.hero.x, y: this.hero.y }, cell, { stop: 'none' }).cells;
		const aim = aimPath[aimPath.length - 1] ?? cell;
		const reach = this.talentRank('elemental_reach');
		const powerMulti = elementalPowerMulti(this.talentRank('striking_force'));
		const aimDistance = Roguelike.chebyshevDistance({ x: this.hero.x, y: this.hero.y }, aim);
		const { distance, degrees } = elementalStrikeCone(reach, aimDistance);
		const cone = coneCells({
			source: { x: this.hero.x, y: this.hero.y },
			target: aim,
			degrees,
			maxDistance: distance,
			width: this.level.width,
			height: this.level.height,
			trace: (coneFrom, coneTo) => this.coneRay(coneFrom, coneTo, true),
		});
		this.armorCharge = Math.max(0, this.armorCharge - cost);
		//`ElementalStrike.activate()` (`v3.3.8`) plays CHARGEUP and launches one
		//`MagicMissile` along each outer cone ray before the attack callback. The port's
		//shared bolt helper animates those paths; its generic white dot replaces Java's
		//enchantment-specific particle cone and is documented as a presentation simplification.
		runState.audio.cue('chargeup', 0.7);
		const source = { x: this.hero.x, y: this.hero.y };
		for (const rim of cone.outer) {
			const ray = this.coneRay(source, rim, true);
			const landing = ray[ray.length - 1];
			if (landing && (landing.x !== source.x || landing.y !== source.y)) {
				//Java's default `MAGIC_MISS_CONE` uses white `WhiteParticle`; distinct
				//enchantment emitters and size 10 remain simplified to this dot. `MagicMissile.SPEED`
				//is 200 px/s; `spawnBoltTo` accepts that speed for this effect.
				this.spawnBoltTo(this.hero, landing, 0xffffff, undefined, undefined, 200);
			}
		}
		const ench = this.weaponAffix;
		const coneIndex = new Set(cone.cells.map((at) => this.level.index(at.x, at.y)));
		//`perCharEffect`'s `affected` is `alignment != ALLY` (neutrals take the hit).
		//Only the counts (`preAttackEffect`/`perCellEffect` `targetsHit`) are `alignment == ENEMY`,
		//so the foe set and the enemy set stay separate below.
		const foeInCone = (c: Creature): boolean => Char.isFoe(c)
			&& c.hp > 0 && coneIndex.has(this.level.index(c.x, c.y));
		const foeIsEnemy = (c: Creature): boolean => foeInCone(c) && !Char.isNPC(c) && c.allyKind !== 'sheep';
		const targetsHit = this.creatures.filter(foeIsEnemy).length;
		//Pre-attack pass: the DirectedPower boost stages onto the primary swing (Java's
		//one-shot tracker consumed by `Weapon.procDamage` amounts to exactly this), the
		//Kinetic copy is read before the swing can disturb it, and Blocking/Vampiric/
		//Sacrificial resolve before anything else.
		const directedBoost = directedPowerBoost(this.talentRank('directed_power'), targetsHit);
		const storedKinetic = this.kineticStored;
		if (ench === 'blocking') this.grantHeroShield(elementalBlockingShield(targetsHit, powerMulti));
		else if (ench === 'vampiric') {
			const heal = elementalVampiricHeal(targetsHit, powerMulti, this.hero.maxHp - this.hero.hp);
			if (heal > 0) this.hero.hp += heal;
		} else if (ench === 'sacrificial') setBleeding(this.hero, elementalSacrificialSelf(powerMulti));
		//The primary target: whoever stands on the aimed cell, unless charmed by her, allied,
		//or otherwise not a foe. Java gates on `isCharmedBy`/`alignment`/`canAttack`; the port
		//has no `canAttack` refusals beyond these, so the foe filter is the whole gate.
		let primary: Creature | null = this.creatureAt(cell.x, cell.y) ?? null;
		//`hero.attack` refuses its own out-of-range swing (`canAttack`), so the primary
		//needs melee range - Java's 8-neighbourhood adjacency - even though the cone and its
		//cell/char passes still resolve when she is not.
		if (primary !== null && (!foeInCone(primary)
			|| Roguelike.chebyshevDistance(this.hero, primary) > 1
			|| (this.hero.buffs['charm'] !== undefined && this.charmTargets.get(this.hero.id) === primary.id))) primary = null;
		const oldPrimary = primary === null ? null : { x: primary.x, y: primary.y };
		if (primary !== null) {
			//`hero.attack(enemy, 1, 0, INFINITE_ACCURACY)`: the established force-hit plus
			//damage-multiplier channels, reset explicitly afterwards in case an early gate
			//inside `attack()` returns before its own consume block.
			this.abilityForceHit = true;
			this.abilityDamageMult = 1 + directedBoost;
			//Java layers `HIT_STRONG` over the ordinary `HIT` the landed swing already
			//plays (`Char` vs `ElementalStrike`, tag `v3.3.8`), so this cues on top too.
			if (this.attack(this.hero, primary)) runState.audio.cue('hit_strong', 0.6);
			this.abilityForceHit = false;
			this.abilityDamageMult = 1;
		}
		//Per-cell pass over the cone.
		if (ench === 'blazing' || ench === 'chilling' || ench === 'shocking') {
			const volume = elementalBlobAmount(powerMulti);
			for (const at of cone.cells) {
				if (ench === 'blazing') this.fire.seed(at.x, at.y, volume);
				else if (ench === 'shocking') this.electricity.seed(at.x, at.y, volume);
				//Blob.seed(cell, round(8*powerMulti), Freezing.class): plantFreeze is this
				//port's persisted Freezing blob, so the chill and fire-clear happen in its
				//evolve like Java's instead of the ad-hoc per-char loop this replaces.
				else this.plantFreeze.seed(at.x, at.y, volume);
			}
		} else if (ench === 'blooming') {
			const enemiesVisible = this.creatures.some((c) => foeIsEnemy(c) && c.seesHero);
			const { furrowed, increment } = elementalFurrowStep(this.elementalFurrow, targetsHit, enemiesVisible);
			this.elementalFurrow += increment;
			let budget = elementalBloomingBudget(powerMulti);
			//`Random.shuffle(cells)`: Fisher-Yates on the port's own gameplay stream.
			const shuffled = [...cone.cells];
			for (let i = shuffled.length - 1; i > 0; i--) {
				const j = runDrawInt(0, i + 1);
				[shuffled[i], shuffled[j]] = [shuffled[i]!, shuffled[j]!];
			}
			for (const at of shuffled) {
				//`EMPTY || EMBERS || EMPTY_DECO || GRASS`: the live level folds deco into its
				//base kind, so `FLOOR || EMBERS || GRASS` is the whole plantable set.
				const kind = this.level.get(at.x, at.y);
				if (kind !== FLOOR && kind !== EMBERS && kind !== GRASS) continue;
				const occupant = this.creatureAt(at.x, at.y);
				if (occupant !== null && occupant.kind !== undefined && IMMOVABLE_KINDS.has(occupant.kind)) continue;
				const pos = this.level.index(at.x, at.y);
				if ((this.portedPaint?.plants.some((plant) => plant.pos === pos) ?? false) || this.manualPlants.has(pos)) continue;
				if (budget > 0) {
					this.level.set(at.x, at.y, HIGH_GRASS);
					if (furrowed) this.furrowedGrass.add(pos);
					budget--;
				} else this.level.set(at.x, at.y, GRASS);
				this.restitchTilesAround(at.x, at.y);
				this.featuresMap?.setLayerData('features', this.featureFrames());
			}
		}
		//Per-char pass over every non-ally caught in the cone.
		const affected = this.creatures.filter(foeInCone);
		if (ench === null || ench === undefined) {
			for (const ch of affected) this.applyAbilityDamage(ch, elementalBaseDamage(powerMulti, runDrawNormal(6, 12)), 'strike');
		} else if (ench === 'kinetic') {
			if (storedKinetic > 0) {
				for (const ch of affected) {
					if (ch !== primary) this.applyAbilityDamage(ch, elementalKineticSplash(storedKinetic, powerMulti), 'kinetic');
				}
			}
			//Java only clears the conserved damage when there was no primary target (the
			//splash spends a copy otherwise, and the swing's own Kinetic proc owns the buff).
			if (primary === null) this.kineticStored = 0;
		} else if (ench === 'blooming') {
			for (const ch of affected) addBuff(ch, 'roots', elementalRootsDuration(powerMulti));
		} else if (ench === 'elastic') {
			//WandOfBlastWave.throwChar(ch, trajectory, knockback, false, true, this): BOSS
			//halves the distance, rooted and IMMOVABLE refuse, LARGE stops at non-open space,
			//and a cut-short shove deals NormalIntRange(moved, 2*moved) plus
			//Paralysis.prolong(1 + moved/2) (tag v3.3.8).
			const elasticWidth = this.level.width;
			const elasticSolid = (cell: number): boolean => {
				const nx = cell % elasticWidth, ny = Math.floor(cell / elasticWidth);
				return !this.level.inside(nx, ny) || !this.level.passable(nx, ny);
			};
			const ordered = [...affected].sort((a, b) =>
				Roguelike.chebyshevDistance(this.hero, b) - Roguelike.chebyshevDistance(this.hero, a));
			for (const ch of ordered) {
				if (ch === primary && oldPrimary !== null && (ch.x !== oldPrimary.x || ch.y !== oldPrimary.y)) continue;
				if (ch.buffs['roots'] !== undefined) continue;
				if (ch.kind !== undefined && IMMOVABLE_KINDS.has(ch.kind)) continue;
				let power = elementalKnockback(powerMulti);
				if (ch.kind !== undefined && BOSS_KINDS.has(ch.kind)) power = Math.floor((power + 1) / 2);
				const large = isLargeCreature(ch.kind, ch.yogFistType);
				const dx = Math.sign(ch.x - this.hero.x);
				const dy = Math.sign(ch.y - this.hero.y);
				if (dx === 0 && dy === 0) continue;
				let moved = 0;
				let collided = false;
				for (let push = 0; push < power; push++) {
					const next = { x: ch.x + dx, y: ch.y + dy };
					if (!this.level.passable(next.x, next.y) || this.creatureAt(next.x, next.y)) { collided = true; break; }
					if (large && !isOpenSpace(this.level.index(next.x, next.y), elasticWidth, elasticSolid)) { collided = true; break; }
					this.moveTo(ch, next);
					moved++;
				}
				if (collided && moved > 0 && ch.hp > 0) {
					this.applyBlastDamage(ch, runDrawNormal(moved, 2 * moved), false, 'foe');
					if (ch.hp > 0 && !buffBlocked(ch, 'paralysis')) {
						ch.buffs['paralysis'] = Math.max(ch.buffs['paralysis'] ?? 0, 1 + moved / 2);
					}
				}
			}
		} else if (ench === 'lucky') {
			for (const ch of affected) {
				//Java rolls only `alignment == ENEMY`: neutrals take the strike but never loot.
				if (Char.isNPC(ch) || ch.allyKind === 'sheep' || ch.buffs['luckyTracker'] !== undefined) continue;
				if (runDrawChance(elementalLuckyChance(powerMulti))) {
					//`Lucky.genLoot()` is `RingOfWealth.genConsumableDrop(-5)` (tag `v3.3.8`):
					//80% low (half-gold/stone/potion/scroll, equal 25% cases) and 20% mid
					//(doubled-low/exotic-potion/exotic-scroll/unstable/bomb/honeypot, equal
					//1/6 cases). Exotics and unstable items stand in as their regular potion/
					//scroll here (exotics have no classes; UnstableBrew/UnstableSpell are real and drop as themselves).
					//`Dungeon.level.drop(Lucky.genLoot(), ch.pos)`: heaps stack, so the loot
					//lands on the victim outright - no free-cell search.
					const cell = () => ({ x: ch.x, y: ch.y });
					const kind = (id: 'stone' | 'potion' | 'scroll' | 'bomb' | 'honeypot') => {
						const at = cell();
						if (at) this.spawnGroundItem(id, at.x, at.y);
					};
					const gold = (doubled: boolean) => {
						const at = cell();
						if (!at) return;
						const full = runDrawRange(30 + this.depth * 10, 60 + this.depth * 20);
						this.spawnGroundItem('gold', at.x, at.y, { id: 'gold', quantity: Math.max(1, doubled ? full : Math.floor(full / 2)), identified: true });
					};
					const low = (doubled: boolean) => {
						const id = runPickElement(['gold', 'stone', 'potion', 'scroll'] as const, simulationRandom)!;
						if (id === 'gold') gold(doubled);
						else if (doubled) { kind(id); kind(id); }
						else kind(id);
					};
					//`Lucky.showFlare` is `RingOfWealth.showFlareForBonusDrop`: green for the
					//low tier (doubled-low included), blue for mid. `spawnFlare` is the port's
					//6-point star stand-in.
					let flare = 0x00ff00;
					if (runDrawFloat(1) < 0.8) low(false);
					else {
						flare = 0x00aaff;
						switch (runDrawInt(0, 6)) {
							case 0: low(true); break;
							case 1: kind('potion'); break;
							case 2: kind('scroll'); break;
							case 3: {
								//`Random.Int(2) == 0 ? new UnstableBrew() : new UnstableSpell()` - both are real
								//usable items here, so the brew drops as potion-kind and the spell as scroll-kind.
								const brew = runDrawInt(0, 2) === 0;
								const at = cell();
								if (at) this.spawnGroundItem(brew ? 'potion' : 'scroll', at.x, at.y, { id: brew ? 'unstableBrew' : 'unstableSpell', quantity: 1, identified: true, instanceId: this.newItemInstanceId(brew ? 'unstableBrew' : 'unstableSpell') });
								break;
							}
							case 4: kind('bomb'); break;
							default: kind('honeypot'); break;
						}
					}
					spawnFlare(this.effectLayer, this.effectBursts, ch.x, ch.y, flare);
					this.say(t('port.log.lucky'), 'positive');
					addBuff(ch, 'luckyTracker');
				}
			}
		} else if (ench === 'projecting') {
			for (const ch of affected) {
				if (ch !== primary) this.applyAbilityDamage(ch, elementalProjectingSplash(this.heroWeaponRoll(), powerMulti), 'projecting');
			}
		} else if (ench === 'unstable') {
			for (const ch of affected) {
				if (ch === primary) continue;
				//`ench.proc(w, hero, ch, w.damageRoll(hero))`: a fresh random enchantment's
				//own proc with a fresh weapon roll, through the same delegation channel an
				//Unstable swing uses (Java skips this when unarmed; the port is never unarmed).
				const delegated = runPickElement(UNSTABLE_DELEGATES, simulationRandom)!;
				const previous = this.unstableDelegated;
				this.unstableDelegated = delegated;
				this.heroOnHit(this.hero, ch, this.heroWeaponRoll());
				this.unstableDelegated = previous;
			}
		} else if (ench === 'corrupting') {
			for (const ch of affected) {
				if (ch === primary || ch.isAlly) continue;
				if (ch.hp <= 0) continue;
				const missing = 1 - ch.hp / ch.maxHp;
				if (runDrawChance(elementalCorruptingChance(missing, powerMulti))) {
					//`Corruption.corruptionHeal` + `AllyBuff.affectAndLoot`: the port's own
					//wand-of-corruption conversion is the established observable equivalent.
					ch.isAlly = true;
					ch.allyKind = 'mirror';
					ch.hp = ch.maxHp;
					ch.buffs = {};
					ch.sleeping = false;
					ch.seesHero = false;
				}
			}
		} else if (ench === 'grim') {
			for (const ch of affected) {
				if (ch === primary) continue;
				const missing = 1 - ch.hp / ch.maxHp;
				if (runDrawChance(elementalGrimChance(missing, powerMulti))) this.applyAbilityDamage(ch, ch.hp, 'grim');
			}
		} else if (ench === 'annoying') {
			for (const ch of affected) {
				if (runDrawChance(elementalAnnoyingChance(powerMulti))) addBuff(ch, 'amok', 6);
			}
		} else if (ench === 'displacing') {
			for (const ch of affected) {
				if (!runDrawChance(elementalCurseChance(powerMulti))) continue;
				const destination = this.randomFreeCell(ch);
				if (destination === undefined) continue;
				const from = { x: ch.x, y: ch.y };
				this.moveTo(ch, destination);
				this.playTeleportAppear(from, destination, ch);
				//state == HUNTING becomes WANDERING: mobs have no AI states in this port,
				//hunting is seesHero, so a teleported hunter loses the hero. NPCs keep theirs
				//(quest following reads the same flag); a mob that never saw her is untouched,
				//like the HUNTING-only gate.
				if (!Char.isNPC(ch)) ch.seesHero = false;
			}
		} else if (ench === 'dazzling') {
			for (const ch of affected) {
				if (runDrawChance(elementalCurseChance(powerMulti))) addBuff(ch, 'blindness', 6);
			}
		} else if (ench === 'explosive') {
			if (runDrawChance(elementalCurseChance(powerMulti))) {
				const exploding = runPickElement(affected, simulationRandom) ?? null;
				if (exploding !== null) this.detonateConjuredBlast(exploding.x, exploding.y);
			}
		} else if (ench === 'sacrificial') {
			for (const ch of affected) setBleeding(ch, elementalSacrificialOther(powerMulti));
		} else if (ench === 'wayward') {
			for (const ch of affected) {
				if (runDrawChance(elementalCurseChance(powerMulti))) addBuff(ch, 'hex', 6);
			}
		} else if (ench === 'polarized') {
			for (const ch of affected) {
				if (runDrawChance(elementalCurseChance(powerMulti))) this.applyAbilityDamage(ch, runDrawNormal(24, 36), 'strike');
			}
		} else if (ench === 'friendly') {
			for (const ch of affected) {
				if (runDrawChance(elementalCurseChance(powerMulti))) {
					addBuff(ch, 'charm', 6);
					this.charmTargets.set(ch.id, this.hero.id);
				}
			}
		} else {
			//Blazing, Chilling, Shocking and Blocking, Vampiric, Lucky-share handled above deal
			//no per-char damage of their own; any other affix id falls through to the plain
			//strike rather than fizzling the whole ability.
			for (const ch of affected) this.applyAbilityDamage(ch, elementalBaseDamage(powerMulti, runDrawNormal(6, 12)), 'strike');
		}
		delete this.hero.buffs['invisibility'];
		//`DirectedPowerTracker` (`ElementalStrike.java`, tag `v3.3.8`): the strike's
		//`0.30 x targetsHit x points` boost is armed for the NEXT weapon-proc roll
		//(`genericProcChanceMultiplier` consumes it), alongside this strike's own
		//imbue use above - armed last so the strike's own attacks cannot consume
		//it. Overwrites like Java's `affect(...).enchBoost = ...`; stacking with
		//a pending RunicSlash bonus happens at the consume site, where both slots
		//sum.
		this.abilityDirectedBonus = directedBoost;
		this.spendHeroAction(1);
		return true;
	},
};
