import type { Combatant } from './combatState';
import { scaledAttackSkill } from './heroSkills';
import { chebyshevDistance } from './combatState';
import { Char } from './charState';
import type { SimulationRandom } from './random';
import { BRUTE_RAGE_DAMAGE, GOO_STATE_STATS } from './mwlMonsterStateStats';
import { preparationDamageRoll, preparationLevelByNumber } from './preparation';
import { cloverDamageRoll } from './trinkets';

// Char.java:509-510 - surprise attacks and truly-untargetable defenders short-circuit the
// whole hit roll around these values, rather than through any percentage
export const INFINITE_ACCURACY = 1000000;
export const INFINITE_EVASION = 1000000;

/**
 * `AscensionChallenge.statModifier(ch)`'s own per-class table (`AscensionChallenge.java`, tag
 * `v3.3.8`): `Rat` 10 down to `Scorpio` 1.1.
 *
 * Java resolves it by walking the table's classes and returning the first whose
 * `isAssignableFrom(ch.getClass())` holds, so a *subclass* inherits its parent's value. This
 * port's mob ids are flat, so every id that Java's inheritance would give a value to is listed
 * explicitly - `albino`/`fetidRat` beside `rat`, `acidic` beside `scorpio` (Java's
 * `Acidic extends Scorpio`, not `Slime`), `senior` beside `monk`, and so on. A kind Java's table
 * never names - bosses, NPCs, `goo`, `mimic`, `piranha`, `demonSpawner`, `rotHeart` - is 1.
 * `verifyCombat.mjs` cross-checks each `BASE_KIND_ALIASES` variant against its base kind's
 * value, so a future variant cannot silently drift away from it.
 *
 * Three of these values were wrong before 2026-09-12 (`skeleton`/`thief` at 6 instead of 5,
 * `dm100` at 5 instead of 4.5) and fourteen mobs Java's table names were missing entirely; both
 * were harmless only because the gate below was itself broken - see `ascensionOn`'s note.
 */
export const ASCENSION_MOD: Record<string, number> = {
	rat: 10, albino: 10, fetidRat: 10,
	snake: 9,
	gnoll: 9, gnollTrickster: 9, gnollExile: 9,
	swarm: 8.5,
	crab: 8, greatCrab: 8, hermitCrab: 8,
	slime: 8, causticSlime: 8,
	skeleton: 5, necroSkeleton: 5,
	thief: 5, bandit: 5,
	dm100: 4.5,
	guard: 4,
	necromancer: 4, spectralNecromancer: 4,
	bat: 2.5,
	brute: 2.25, armoredBrute: 2.25,
	shaman: 2.25,
	spinner: 2,
	dm200: 2, dm201: 2,
	ghoul: 1.67,
	elemental: 1.67, newbornElemental: 1.67,
	warlock: 1.5,
	monk: 1.5, senior: 1.5,
	golem: 1.33,
	ripperDemon: 1.2,
	succubus: 1.2,
	eye: 1.1,
	scorpio: 1.1, acidic: 1.1,
};

/**
 * `statModifier` returns 1 outright unless the hero carries the `AscensionChallenge` buff:
 * `if (Dungeon.hero == null || Dungeon.hero.buff(AscensionChallenge.class) == null) return 1;`.
 * That buff only exists during the post-victory ascent: `DungeonScene.ascensionChallengeActive`
 * is the buff stand-in, set by `tryAscendStairs`' depth-26 confirmation and re-synced here by
 * `setAscensionActive` on every `enterLevel()` (2026-09-24; before that the gate below was
 * wired to the *Stronger Bosses* challenge instead - see `PORT_COVERAGE.md`).
 *
 * Java's two exemptions live in the factor itself (`AscensionChallenge.java:107-125`, tag
 * `v3.3.8`): a `Ratmogrify.TransmogRat` resolves to its original before the lookup, and an
 * `AscensionBuffBlocker` holder returns 1. The first is structural here - a ratmogrified
 * enemy keeps its original kind (`Creature.ratmogrifiedTurns`), which is exactly the unwrap.
 * The second is `Combatant.ascensionBuffBlocked`, set only on `RATFORCEMENTS`-summoned ally
 * rats (`Ratmogrify.java:111`); the hero's own rat form carries no table kind and needs
 * nothing. The per-kill lowering needs no equivalent: Java only lowers for killed ENEMIES
 * (`Mob.die`'s alignment gate, `AllyBuff.detach`'s was-enemy path), and this port's hook
 * already sits past its own `isAlly` early-return - a blocked ally rat reaches neither.
 */
let ascensionActive = false;
/** Present so the multiplier stays reachable, documented data rather than a silent gap. */
export function setAscensionActive(active: boolean): void { ascensionActive = active; }
const ascensionOn = (): boolean => ascensionActive;

/**
 * `AscensionChallenge.statModifier(ch)` as a factor: 1 while the challenge is off, for an
 * unlisted kind, or for a blocked holder; the table value otherwise. Centralizes the three
 * call sites below (attacker accuracy, attacker damage, defender armor) so the exemptions
 * cannot drift apart between them.
 */
export function ascensionModFor(c: Readonly<Combatant>): number {
	if (!ascensionOn() || !c.kind || c.ascensionBuffBlocked) return 1;
	return ASCENSION_MOD[c.kind] ?? 1;
}

/**
 * The per-turn rage shield drain (`Brute.BruteRage.act()` /
 * `ArmoredBrute.ArmoredRage.act()`, tag `v3.3.8`): `Math.round(4*statModifier)`
 * every turn for a Brute, `Math.round(statModifier)` every third turn for an
 * ArmoredBrute (whose own `spend(3*TICK)` the caller counts). Java drains the
 * shield pool via `absorbDamage`, outside `Char.damage()` - no Doom, no curves;
 * the scene keeps routing the amount through its HP-held shield pool (the
 * accepted stand-in), so only the amount is shared here, not the write.
 */
export function bruteRageDrain(c: Readonly<Combatant>): number {
	const base = c.kind === 'armoredBrute' ? 1 : c.kind === 'brute' ? 4 : NaN;
	if (!Number.isFinite(base)) throw new Error(`MWL brute rage drain is missing: ${c.kind}`);
	return Math.round(base * ascensionModFor(c));
}

/**
 * Combat numbers that can change turn to turn: Goo (`Goo.java`:
 * `damageRoll`/`attackSkill`/`defenseSkill` all branch on `HP*2 <= HT`, so its evasion and
 * damage ceiling both jump the moment it crosses half health, live, not as a state it enters
 * once). Brute's `raged` flag mirrors Java's real one-time near-death revival (`Brute.java`'s
 * `hasRaged`/`BruteRage` shield) - see `main.ts`'s death-interception and per-turn decay, not a
 * half-HP threshold; other actors return stored fields.
 *
 * Both states' numbers are authored in `actor-rules.mwl` (`gooEnrageStats`, `bruteRageDamage`)
 * and generated into `mwlMonsterStateStats.ts` - this module only selects them, like every
 * other simulation reader of generated MWL data.
 */
export function liveStats(c: Readonly<Combatant>): { accuracy: number; evasion: number; damage: [number, number] } {
	if (c.kind === 'goo') {
		const stats = c.hp * 2 <= c.maxHp ? GOO_STATE_STATS.enraged : GOO_STATE_STATS.healthy;
		return { accuracy: stats.accuracy, evasion: stats.evasion, damage: [stats.damageMin, stats.damageMax] };
	}
	//Brute.damageRoll(): 15-40 while BruteRage is active, 5-25 otherwise - real Java only grants
	//this after the Brute's one-time near-death revival, not below any HP threshold.
	//ArmoredBrute inherits damageRoll() from Brute unchanged, so the same boost applies to it.
	if ((c.kind === 'brute' || c.kind === 'armoredBrute') && c.raged) {
		const rage = BRUTE_RAGE_DAMAGE[c.kind];
		if (!rage) throw new Error(`MWL brute rage damage is missing: ${c.kind}`);
		return { accuracy: c.accuracy, evasion: c.evasion, damage: [rage[0], rage[1]] };
	}
	//Tengu.attackSkill: 20 at range, 10 adjacent - resolved by the caller (which knows the
	//distance), not here; this returns the melee half
	return { accuracy: c.accuracy, evasion: c.evasion, damage: c.damage };
}

/**
 * SPD's hit formula, straight out of `Char.hit()`: both sides roll a *uniform* float up to
 * their own stat (`Random.Float(x)` in Java, i.e. `[0, x)`), and the attacker's roll has to reach or
 * beat the defender's. Higher accuracy raises the ceiling of a good roll; higher evasion
 * raises the ceiling the attacker has to clear - two uniform rolls, not a single percentage,
 * which is why a strong hit against a high-evasion target is rarer than the raw numbers
 * suggest at a glance.
 *
 * Plus Char.hit()'s real roll multipliers: Bless x1.25, Hex x0.8, Daze x0.5 on *both* rolls
 * (each side's own buffs), ChampionEnemy.Blessed x4 (`evasionAndAccuracyFactor()` - previously
 * x3 here, an unconfirmed guess; corrected against source), AscensionChallenge's per-mob table
 * (inert here - see `ascensionOn`), and the
 * INFINITE_ACCURACY/INFINITE_EVASION short-circuits (a sleeping target grants a surprise
 * attack that always lands; GreatCrab blocks seen melee and NPCs can't be hit at all).
 * `magic` is hit()'s own accMulti=2 branch for wand/zap attacks.
 */
export function accRollMulti(c: Readonly<Combatant>): number {
	let m = 1;
	if (c.buffs['bless']) m *= 1.25;
	if (c.buffs['hex']) m *= 0.8;
	if (c.buffs['daze']) m *= 0.5;
	if (c.champion === 'blessed') m *= 4;
	//ChampionEnemy.Growing.evasionAndAccuracyFactor(): same growth multiplier as its own
	//damage/damage-taken factors, read on whichever side of the roll this creature is on.
	if (c.champion === 'growing') m *= c.championPower ?? 1.19;
	m *= ascensionModFor(c);
	return m;
}

const fround = Math.fround;

/** `Char.hit()`'s per-side roll factors applied the way Java does: `Random.Float(stat)` rounded to float32, then
 *  Bless 1.25f, Hex 0.8f, Daze 0.5f, the ChampionEnemy factor and the ascension modifier, each product rounded
 *  to float32 (see `accRollMulti` for the same factors as one double, kept for callers that only need the size). */
function rollFactors32(base: number, c: Readonly<Combatant>): number {
	let r = fround(base);
	if (c.buffs['bless']) r = fround(r * fround(1.25));
	if (c.buffs['hex']) r = fround(r * fround(0.8));
	if (c.buffs['daze']) r = fround(r * fround(0.5));
	if (c.champion === 'blessed') r = fround(r * 4);
	if (c.champion === 'growing') r = fround(r * fround(c.championPower ?? 1.19));
	return fround(r * fround(ascensionModFor(c)));
}

/**
 * The GreatCrab melee-dodge condition, shared by the hit roll and the quest-score
 * hook: an awake crab dodges adjacent non-magic attacks. One predicate so the two
 * can never disagree about what dodged.
 */
export function crabDodgesMelee(attacker: Readonly<Combatant>, defender: Readonly<Combatant>): boolean {
	return defender.kind === 'greatCrab' && !defender.sleeping
		&& chebyshevDistance(attacker, defender) <= 1;
}

export function rollHit(attacker: Readonly<Combatant>, defender: Readonly<Combatant>, random: SimulationRandom, magic = false, surprise = false, accFactor = 1): boolean {
	if (liveStats(defender).evasion >= INFINITE_EVASION) return false;
	let acu = liveStats(attacker).accuracy;
	//`Hero.attackSkill()` folds the attacking weapon's `accuracyFactor` into the *stat* -
	//`max(1, round(attackSkill * accuracy * wep.accuracyFactor(target)))` - before the float draw,
	//so the factor goes on `acu` here rather than on the roll below. The only callers that pass one
	//are the ranged paths (see `missiles.ts`'s `missileAdjacentAccFactor`); melee passes nothing and
	//keeps Java's own `Weapon.accuracyFactor` handling, whose `Wayward` /5 and over-STR divisor are
	//already applied elsewhere (see `syncHeroFromStats` and the encumbrance branch at the bottom).
	//The under-strength penalty belongs to the same stat: `Weapon.accuracyFactor()` is `ACC / 1.5^encumbrance` and
	//`Hero.attackSkill()` (tag `v3.3.8`) is `max(1, Math.round(attackSkill * accuracy * factor))` in float32, so the
	//penalty shrinks the number `Random.Float(acuStat)` is drawn against. This port used to divide the finished
	//`acuRoll` instead (a larger stat, a continuous rather than integer-rounded one); found by the hero-gear parity
	//stage (`--stage herogear`, script 6: Mace +2 at 3 STR short hit 12 of 20 rounds the Java build missed).
	const enc = attacker.str !== undefined && attacker.strReq !== undefined && attacker.str < attacker.strReq ? attacker.strReq - attacker.str : 0;
	if (accFactor !== 1 || enc > 0) {
		acu = scaledAttackSkill(acu, accFactor, enc);
	}
	// Invisible attackers and sleepers can surprise an unaware target. The previous
	// port only represented the latter; Invisibility is now a real timed Char state.
	if (surprise || defender.sleeping || (attacker.buffs['invisibility'] && !Char.isHero(defender))) acu = INFINITE_ACCURACY;
	if (acu >= INFINITE_ACCURACY) return true;
	//GreatCrab.defenseSkill: INFINITE_EVASION against its seen target's melee - simplified to
	//range-based (adjacent = melee, blocked; anything further = throwable, lands on evasion 0)
	//so the quest stays completable; Java also negates wand damage when seen (kept in useSpecial)
	if (!magic && crabDodgesMelee(attacker, defender)) return false;
	//Java computes both rolls in float32, one multiplication at a time (`acuRoll *= 1.25f` ...), and the
	//parity harness (tools/parity, B1/T55) found real last-ulp flips against the float64 product this used
	//to take: `Random.Float(stat)` is `Float() * stat` rounded to float32, then every buff/champion/ascension
	//factor and the `accMulti` (2 for magic) round again, in `Char.hit()`'s order. Same numbers, Java's rounding.
	const acuRoll = fround(rollFactors32(random.float(acu), attacker) * (magic ? 2 : 1));
	const defRoll = rollFactors32(random.float(liveStats(defender).evasion), defender);
	//(`Weapon.java`'s under-STR accuracy penalty is folded into `acu` above; the delay penalty is N/A -
	//turns here have no fractional duration, documented at the call site rather than silently dropped.)
	return acuRoll >= defRoll;
}

/**
 * SPD's `Char.attack()`: a damage roll minus the defender's armor roll, floored at 0 - a hit
 * can land as a scratch. Plus its real multiplier chain: Berserk (power simplified to
 * remaining-missing-HP fraction - no rage-decay clock exists here), Fury x1.5 below half HP,
 * ChampionEnemy.Blessed...Blazing x1.25, Weakness x0.67, Vulnerable-taken x1.33, and
 * MeleeWeapon's excess-STR bonus (+Random(0..excess)).
 */
export function rollDamage(attacker: Readonly<Combatant>, defender: Readonly<Combatant>, random: SimulationRandom, damageMultiplier = 1): number {
	const [min, max] = liveStats(attacker).damage;
	//`Char.attack()` rolls the defender's armor FIRST (Char.java:386, tag `v3.3.8`) and the
	//damage roll only after (404-412). Rolling damage first is outcome-identical (the rolls
	//are independent) but shifts every later draw on a shared stream - the B1 combat-trace
	//diff (T55 slice 2) caught exactly this, so the order here matches Java's.
	//`Char.drRoll()` always burns `NormalIntRange(0, Barkskin)` - even at level 0 - while the
	//ordinary armor roll only happens when armor is worn (`Hero.drRoll()` guards on
	//`belongings.armor() != null`). A bare [0, 0] with no barkskin is this seam's spelling
	//of "no armor", so that roll is skipped rather than burned (a real worn armor with a
	//zero max is vanishingly rare, and either spelling rolls value 0).
	const rawDr = random.normalRange(0, defender.barkskinLevel ?? 0)
		+ (defender.armor[0] === 0 && defender.armor[1] === 0 && !defender.barkskinLevel
			? 0
			: Math.max(0, random.normalRange(defender.armor[0], defender.armor[1]) - (defender.armorStrPenalty ?? 0)))
		//`DriedRose.GhostHero.drRoll()` (`DriedRose.java`, tag `v3.3.8`) adds a second,
		//independent NormalIntRange roll from the equipped weapon after armor DR.
		+ (defender.weaponDefense !== undefined ? random.normalRange(0, defender.weaponDefense) : 0);
	// `Char.attack()` (Char.java:386, tag v3.3.8) rounds `enemy.drRoll() *
	// AscensionChallenge.statModifier(enemy)` before subtracting it (`ascensionModFor` carries
	// the table and both exemptions, including the blocked-holder return-1).
	const dr = Math.round(rawDr * ascensionModFor(defender));
	/** The attacker's own `damageRoll()`: the stat roll, plus `MeleeWeapon.damageRoll`'s excess-STR
	 * bonus (up to the whole surplus over the requirement). A function rather than an inline
	 * expression because `Preparation` rolls it 1-3 times and keeps the best. */
	const damageRoll = (): number => {
		//`Hero.heroDamageIntRange` (`Hero.java:699-705`): a carried Thirteen-Leaf Clover replaces the roll with its max or min.
		//Java draws the alter-chance `Float()` on every hero roll even with none; this seam only draws it when a clover is
		//carried so every existing combat stream (the T55 parity pins) is unchanged without one.
		const alter = Char.isHero(attacker) ? (attacker.cloverChance ?? 0) : 0;
		let roll = alter > 0 && random.float(1) < alter ? cloverDamageRoll(min, max, random.float(1)) : random.normalRange(min, max);
		if (attacker.str !== undefined && attacker.strReq !== undefined && attacker.str > attacker.strReq) {
			//`MeleeWeapon.damageRoll()` (tag `v3.3.8`): `damage += Hero.heroDamageIntRange(0, exStr)` - the same
			//clover-aware TRIANGULAR roll as the base damage (`Random.NormalIntRange`), not a uniform `IntRange`
			//as this port used until the 2026-10-05 hero-gear parity stage (`--stage herogear`) found it: the
			//mean is unchanged, the spread is narrower, and the draw stream differs.
			const exStr = attacker.str - attacker.strReq;
			roll += alter > 0 && random.float(1) < alter ? cloverDamageRoll(0, exStr, random.float(1)) : random.normalRange(0, exStr);
		}
		//`MissileWeapon.damageRoll()` applies PROJECTILE_MOMENTUM and rounds the
		//individual weapon roll before Char.attack()'s later modifiers and armor.
		if (attacker.damageRollMultiplier !== undefined) roll = Math.round(Math.fround(roll * attacker.damageRollMultiplier));
		return roll;
	};
	//Char.attack() 404-412: with Preparation up the damage roll is *replaced* - the best of
	//1-3 rolls with its own percentage on top (10/20/35/50% at 1/3/5/9 turns of invisibility),
	//not a multiplier on the ordinary roll. The draws still happen here, in order.
	let dmg = attacker.prepLevel !== undefined
		? preparationDamageRoll(preparationLevelByNumber(attacker.prepLevel), damageRoll)
		: damageRoll();
	//`Char.attack(enemy, dmgMulti, dmgBonus, accMulti)`: `dmgMulti` multiplies the roll immediately,
	//before every other multiplier and before the armor subtraction (`dmg = dmg*dmgMulti` sits right
	//after the roll in Java, with `dmgBonus` added next). Its callers here are the abilities that
	//attack several targets at once - Spectral Blades halves the damage of everything but its
	//primary target - which is why this is a parameter rather than something read off the attacker.
	dmg *= damageMultiplier;
	//`Berserk.damageFactor()` (`Char.attack`, tag `v3.3.8`): the rage `power` built from damage taken, not the missing HP
	//fraction this used to read (the hero's `berserkPower` is kept in step by `scenes/dungeon/hero/berserkRage.ts`).
	if (attacker.berserkPower) dmg *= Math.min(1.5, 1 + attacker.berserkPower / 2);
	if (attacker.buffs['fury'] && attacker.hp <= attacker.maxHp * 0.5) dmg *= 1.5;
	if (attacker.champion === 'blazing') dmg *= 1.25;
	if (attacker.champion === 'projecting') dmg *= 1.25;
	//ChampionEnemy.Growing.meleeDamageFactor(): its own growth multiplier, same value read
	//below for damageTakenFactor's inverse.
	if (attacker.champion === 'growing') dmg *= attacker.championPower ?? 1.19;
	dmg *= ascensionModFor(attacker);
	if (attacker.buffs['weakness']) dmg *= 0.67;
	//StoneOfAggression.Aggression (Char.attack 480-488, tag v3.3.8): a marked BOSS/MINIBOSS takes
	//half damage from an attacker of its *own* alignment - which, since a boss is `ENEMY`, means
	//another enemy mob forced onto it by the stone, never the hero and never a converted ally
	//(`attacker.isHero`/`attacker.isAlly` are the port's `Alignment.ALLY`) - and half again when
	//that boss is Yog-Dzewa. Deliberately before the armor subtraction below, where Java applies
	//it: applying it afterwards would round differently (10 raw against 3 armor is `round(5)-3 = 2`
	//here, against `(10-3)/2 = 3.5` if it ran later).
	if (defender.buffs['aggression'] && Char.isBoss(defender) && Char.isFoe(attacker)) {
		dmg *= 0.5;
		if (defender.kind === 'yog') dmg *= 0.5;
	}
	let effective = Math.max(0, Math.round(dmg) - dr);
	if (defender.buffs['vulnerable']) effective *= 1.33;
	//Doom belongs to Char.damage(), after this roll and the scene's attack-side modifiers.
	//It is applied at the shared incoming-damage seams, not in this pure roll formula.
	//ChampionEnemy.Giant.damageTakenFactor()/Growing.damageTakenFactor(): flat 0.2x for Giant,
	//0.5x for AntiMagic (Char.damage() applies this to every damage source, not just magic -
	//the separate AntiMagic.RESISTS status-immunity list is the only magic-specific part, and
	//it is not modeled here), 1/growthMultiplier for Growing.
	if (defender.champion === 'giant') effective *= 0.2;
	if (defender.champion === 'antimagic') effective *= 0.5;
	if (defender.champion === 'growing') effective /= defender.championPower ?? 1.19;
	return Math.max(0, Math.round(effective));
}


/** `Stone.proc()` (`items/armor/glyphs/Stone.java`, tag `v3.3.8`): the glyph grants no
 * armor at all - it replays the to-hit math and turns 75% of the dodge chance into
 * damage reduction, `ceil(damage * hitChance)` with the factor clamped to [0.25, 1].
 * Pure so the harness can pin Java's numbers headlessly; the scene supplies the live
 * accuracy/evasion stats (Java replays its own Bless/Hex/Daze/champion/ascension
 * factor list instead - a stated residual). */
export function stoneGlyphReduction(accuracy: number, evasion: number, procMulti: number): number {
	if (!(accuracy > 0)) return 1;
	const scaled = Math.max(0, evasion) * procMulti;
	const hitChance = scaled >= accuracy ? accuracy / scaled / 2 : 1 - (scaled / accuracy) / 2;
	return Math.min(1, Math.max(0.25, (1 + 3 * hitChance) / 4));
}
/** `GrimTrap`: instant kill, a mix of current and max HP just like psi blast -
 * `round(HT/2 + HP/2)`, capped at 90% of max for the hero only (the cap lives
 * at the call site). Pure for the harness pin. */
export function grimTrapDamage(hp: number, maxHp: number): number {
	return Math.round(maxHp / 2 + hp / 2);
}

/** `Bomb.explode()` (which `ExplosiveTrap` fires verbatim): the blast roll
 * bounds at the given depth - `NormalIntRange(4+depth, 12+3*depth)` - with no
 * distance falloff. Pure for the harness pin. */
export function explosiveTrapBounds(depth: number): [number, number] {
	return [4 + depth, 12 + 3 * depth];
}
/**
 * Armor-glyph proc chances - the pure decision half of `Displacement` (armor curse) and
 * `Repulsion` (`items/armor/curses/Displacement.java`, `items/armor/glyphs/Repulsion.java`,
 * tag `v3.3.8`). Extracted from the defender-proc sites in attackSeams/combatResolution so
 * the parity kit (BACKLOG B7) checks the *same* chances the game rolls rather than a second
 * copy of them. Behavior-identical; rolls, gates and effects stay scene-side.
 */

/** `Displacement.proc()`: `1/20 x arcana`, teleporting the defender and zeroing the hit. */
export function displacementProcChance(multiplier: number): number {
	return (1 / 20) * multiplier;
}

/** `Repulsion.proc()`: `(level+1)/(level+5) x arcana`, shoving an adjacent attacker. */
export function repulsionProcChance(level: number, multiplier: number): number {
	return ((level + 1) / (level + 5)) * multiplier;
}

