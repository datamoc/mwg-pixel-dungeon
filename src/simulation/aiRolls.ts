import type { SimulationRandom } from './random';
import { ripperLeapCooldown } from './ripperLeap';
import { succubusBlinkCooldown } from './succubusBlink';

/**
 * The small draws of the monster/weapon decision code that were still scene-bodied (R124), as one pure rule each, called at the exact spot the scene drew them so the random-stream order is unchanged:
 * - `debuffCoin`: `Shaman.zap()` / `Warlock.zap()` (`v3.3.8`) apply their debuff (Weakness/Vulnerable/Hex, Degrade) when `Random.Int(2) == 0` after a landed bolt (an integer draw, `int(0, 2)`).
 * - `eyeBeamCooldown`: `Eye.deathGaze()` (`Eye.java` line 166) sets `beamCooldown = Random.IntRange(4, 6)`, i.e. `4 + Random.Int(3)`, one draw over 0..2.
 * - `pickIndex`: `Random.element(list)` as mwg draws it (`items[int(length)]`, `null` for an empty list), used by the Unstable delegate pick (`Unstable.proc()`, `Random.oneOf`) and the wander/flee candidate picks.
 * - `chance`: `Random.Float() < p` as mwg's `Random.chance(p)` draws it - the proc coin of a statue's weapon enchantment (`Statue.java`'s `Weapon.Enchantment.proc` calls, tag `v3.3.8`; the per-enchant probability is `statueEnchantChance`, computed by the caller).
 * - `succubusBlinkCooldown` / `ripperLeapCooldown`: the cooldown resets of `Succubus.blink()` (`Random.IntRange(4, 6)`) and `Ripper.leap()` (`Random.NormalIntRange(2, 4)`, tag `v3.3.8`), delegating to the existing pure rules so there is one source of truth for the bounds.
 * - `weighted` / `shuffle`: `Random.weighted(weights)` (one `float()` scaled by the total, `null` for no weight; R124 bucket 5) and `Random.shuffle(items)` (Fisher-Yates, one `int(i + 1)` per step from the end), returned as the index / the swap partners so the caller applies them in place.
 * - `float`: one bare `Random.Float(max)` draw (`float(0, max)` as mwg draws it), for the continuous rolls (Albino's Bleeding amount, the Potential glyph's proc test; R124 bucket 3).
 * - `int` / `range` / `normalRange`: one bare `Random.Int(min, max)` / `Random.IntRange(min, max)` / `Random.NormalIntRange(min, max)` draw (R124 buckets 1-2: the damage, armor-roll and coin draws of hero abilities and attack glue whose surrounding creature/level reads stay in the scene), one mwg draw each, bounds exactly as the caller passed them.
 * - `tengu-ability`: one iteration of `Tengu.useAbility()`'s pick loop (`Tengu.java`, `v3.3.8`): the first two casts are scripted (bomb, then shocker), later ones draw `Random.Int(2) * 2` (stronger bosses) or `Random.Int(3)`, and a pick equal to the previous ability is thrown away unless `Random.Int(10) == 0`. The throws themselves stay in the scene.
 */
export type AiRollInputs =
	| { roll: 'debuffCoin' }
	| { roll: 'eyeBeamCooldown' }
	| { roll: 'pickIndex'; length: number }
	| { roll: 'chance'; probability: number }
	| { roll: 'succubusBlinkCooldown' }
	| { roll: 'ripperLeapCooldown' }
	| { roll: 'tenguAbility'; used: number; last: number; stronger: boolean }
	| { roll: 'int' | 'range' | 'normalRange'; min: number; max: number }
	| { roll: 'float'; max: number }
	| { roll: 'weighted'; weights: number[] }
	| { roll: 'shuffle'; length: number };

export type AiRollResult =
	| { roll: 'debuffCoin'; hit: boolean }
	| { roll: 'eyeBeamCooldown'; cooldown: number }
	| { roll: 'pickIndex'; index: number | null }
	| { roll: 'chance'; hit: boolean }
	| { roll: 'cooldown'; cooldown: number }
	| { roll: 'tenguAbility'; ability: number; rerolled: boolean }
	| { roll: 'value'; value: number }
	| { roll: 'shuffle'; partners: number[] };

export function aiRoll(inputs: AiRollInputs, random: SimulationRandom): AiRollResult {
	switch (inputs.roll) {
		case 'debuffCoin': return { roll: 'debuffCoin', hit: random.int(0, 2) === 0 };
		case 'eyeBeamCooldown': return { roll: 'eyeBeamCooldown', cooldown: 4 + random.int(0, 3) };
		case 'pickIndex': return { roll: 'pickIndex', index: inputs.length > 0 ? random.int(0, inputs.length) : null };
		case 'chance': return { roll: 'chance', hit: random.chance(inputs.probability) };
		case 'succubusBlinkCooldown': return { roll: 'cooldown', cooldown: succubusBlinkCooldown(random) };
		case 'ripperLeapCooldown': return { roll: 'cooldown', cooldown: ripperLeapCooldown(random) };
		case 'weighted': {
			let total = 0;
			for (const w of inputs.weights) total += w;
			if (total <= 0) return { roll: 'pickIndex', index: null };
			let value = random.float(total);
			for (let i = 0; i < inputs.weights.length; i++) {
				value -= inputs.weights[i]!;
				if (value < 0) return { roll: 'pickIndex', index: i };
			}
			return { roll: 'pickIndex', index: inputs.weights.length - 1 };
		}
		case 'shuffle': {
			const partners: number[] = [];
			for (let i = inputs.length - 1; i > 0; i--) partners.push(random.int(0, i + 1));
			return { roll: 'shuffle', partners };
		}
		case 'float': return { roll: 'value', value: random.float(inputs.max) };
		case 'int': return { roll: 'value', value: random.int(inputs.min, inputs.max) };
		case 'range': return { roll: 'value', value: random.range(inputs.min, inputs.max) };
		case 'normalRange': return { roll: 'value', value: random.normalRange(inputs.min, inputs.max) };
		case 'tenguAbility': {
			let ability: number;
			if (inputs.used === 0) ability = 0;
			else if (inputs.used === 1) ability = 2;
			else if (inputs.stronger) ability = random.int(0, 2) * 2;
			else ability = random.int(0, 3);
			// The repeat check draws only when the pick matches the last ability, exactly as `&&` short-circuits in Java.
			const rerolled = ability === inputs.last && random.int(0, 10) !== 0;
			return { roll: 'tenguAbility', ability, rerolled };
		}
	}
}
