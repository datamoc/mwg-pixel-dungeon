// Pins `burningTickDamage` (`simulation/buffs.ts`, R124) - `Burning.act()`'s damage roll
// (`Random.NormalIntRange(1, 3 + Dungeon.scalingDepth()/4)`, `Burning.java`/`Random.java:138-140`,
// tag v3.3.8: two averaged `Float()` draws over the inclusive spread) - the advanceBuffs branch
// and the scene's water-occupancy forced tick both route through (the occupancy site used to roll
// a uniform single-int `int(1, 4 + depth/4)`: same bounds, flatter distribution, one stream draw
// instead of two). Also pins the R124 ooze consolidation: every scene ooze site calls the shared
// `oozeTickDamage` rule with Java's own `Random.Int(2) == 0` coin flip, no inline copies left.
// Run through `npm run test:pins`.
import { readFileSync } from 'node:fs';
import { advanceBuffs, burningTickDamage, oozeTickDamage, type BuffState } from '../src/simulation/buffs';
import type { SimulationRandom } from '../src/simulation/random';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };

// The formula: `1 + trunc((f1 + f2) * burnMax / 2)` with `burnMax = 3 + floor(depth/4)`.
// Hand-computed pins (f in [0,1), so f1=f2=0.999... is the practical top).
check('min roll is 1 at every depth', [0, 4, 8, 20, 24].every((d) => burningTickDamage(d, () => 0) === 1));
check('depth 0 burnMax is 3: (0.5+0.5)*3/2 truncates to 1, total 2', burningTickDamage(0, () => 0.5) === 2);
check('depth 8 burnMax is 5: (0.4+0.6)*5/2 = 2.5 truncates to 2, total 3', burningTickDamage(8, () => 0) === 1
	&& burningTickDamage(8, (order => () => [0.4, 0.6][order++])(0)) === 1 + Math.trunc((0.4 + 0.6) * 5 / 2));
check('depth 24 burnMax is 9: (1+1)*9/2 caps below 1+9=10', burningTickDamage(24, () => 0.999999) === 1 + Math.trunc((0.999999 * 2 * 9) / 2));
check('the depth scaling is floor (depth 7 still burns with burnMax 4)', burningTickDamage(7, () => 0.5) === 1 + Math.trunc(4 / 2));
// Two draws, in order, always: a float01 that counts its calls.
{
	let calls = 0;
	burningTickDamage(1, () => { calls++; return 0; });
	check('the rule draws exactly two floats', calls === 2);
}
// advanceBuffs' burning branch routes through the same rule (same draws -> same damage):
// a full 8-turn burn at depth 0 ticks 8 times (Burning.act deals damage even on its last,
// detaching turn), every tick drawing the (0.75, 0.25) pair that averages to burnMax/2 = 1.5,
// so each tick deals `1 + trunc(1.5)` = 2 and the whole burn sums to 16.
{
	let i = 0;
	const random: SimulationRandom = {
		float: () => [0.75, 0.25][i++ % 2]!,
		normalRange: () => { throw new Error('unused'); },
		range: () => { throw new Error('unused'); },
		int: () => { throw new Error('unused'); },
		chance: () => { throw new Error('unused'); },
	};
	let buffs: BuffState = { burning: 8 };
	let total = 0;
	let ticks = 0;
	while (buffs.burning !== undefined) {
		const r = advanceBuffs(buffs, random, 0);
		total += r.damage;
		ticks++;
		buffs = r.buffs;
	}
	check('advanceBuffs burns through burningTickDamage (8 ticks x 2)', ticks === 8 && total === 16);
}
// The occupancy site: routed through the rule, the old uniform roll gone.
{
	const occ = readFileSync('src/scenes/dungeon/environmentFireTraps.ts', 'utf8');
	check('occupyTeleportedCharacter burns through burningTickDamage', /const raw = burningTickDamage\(this\.depth, \(\) => Random\.float\(1\)\);/.test(occ));
	check('the old uniform int(1, 4 + depth/4) roll is gone', !occ.includes('Random.int(1, 4 + Math.floor(this.depth / 4))'));
}
// The ooze consolidation: every scene site calls oozeTickDamage with Java's Int(2) draw.
{
	const files = [
		'src/scenes/dungeon/actorTurnsHazards.ts',
		'src/scenes/dungeon/environmentFireTraps.ts',
		'src/scenes/dungeon/turnLoopAiming.ts',
	];
	const scenes = files.map((f) => readFileSync(f, 'utf8'));
	const helperCalls = scenes.filter((s) => /oozeTickDamage\(this\.depth, \(\) => Random\.int\(2\) === 0\)/.test(s));
	check('all three scene ooze sites call the shared rule with Java\'s Int(2) flip', helperCalls.length === 3);
	check('no inline depth-tier ternary copy remains', scenes.every((s) => !s.includes('this.depth === 5 ? 1 :')));
	check('no chance(0.5) ooze flip remains', scenes.every((s) => !/oozeTickDamage\(this\.depth, \(\) => Random\.chance\(0\.5\)\)/.test(s)));
	// The rule itself still matches Ooze.act()'s three tiers (`Ooze.java`, tag v3.3.8).
	check('oozeTickDamage tiers: coin below 5, flat 1 at 5, 1+depth/5 above', (() => {
		const noDraw = (): boolean => { throw new Error('drawn outside the sewers'); };
		return oozeTickDamage(5, noDraw) === 1
			&& oozeTickDamage(6, noDraw) === 2
			&& oozeTickDamage(13, noDraw) === 3
			&& oozeTickDamage(3, () => true) === 1
			&& oozeTickDamage(3, () => false) === 0;
	})());
}

if (failed > 0) { console.log(`verifyBurningTick: ${failed} FAILED`); process.exit(1); }
console.log('verifyBurningTick: OK');
