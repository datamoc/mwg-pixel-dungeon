import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { readSceneSource } from './sceneSource.mjs';

// Called by verifySimulation.mjs after compiling actual production modules into its temp tree.
export function verifyCombat(require, check) {
	const { rollHit, rollDamage, liveStats, stoneGlyphReduction, grimTrapDamage, explosiveTrapBounds } = require('./simulation/combat');
	const { eyeLootOutcome, gnollTricksterMissileQuantity } = require('./simulation/mobLoot');
	const { applyBuff, advanceBuffs, reigniteBuff, absorbShield, doomDamage, BUFF_DURATION } = require('./simulation/buffs');
	const record = process.env.RECORD_FIXTURES === '1';
	const facade = require('./combat');
	const { Random } = require('mwg');
	//P29: the mwg/headless entry's membership, the same set the audit gate and
	//tools/headlessShims.mjs derive - the source-level confinement check uses it.
	const headlessSpecs = new Set((() => {
		const subpathOf = { assetPaths: 'assets/paths', assetBinary: 'assets/binary' };
		const members = Object.keys(require(fileURLToPath(new URL('../node_modules/mwg/dist/headless/index.js', import.meta.url))));
		return ['mwg/headless', ...members.map((member) => `mwg/${subpathOf[member] ?? member}`)];
	})());
	const bombSource = readFileSync(new URL('../src/items/bombEffects.ts', import.meta.url), 'utf8');
	const trapSource = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
	const blastSource = readFileSync(new URL('../src/scenes/dungeon/panelsSingleUse.ts', import.meta.url), 'utf8');
	const geyserSource = readFileSync(new URL('../src/simulation/geyserTrap.ts', import.meta.url), 'utf8');
	const saveSource = readFileSync(new URL('../src/scenes/dungeon/deathSaveRefresh.ts', import.meta.url), 'utf8');
	const groundPlacementSource = readFileSync(new URL('../src/items/groundPlacement.ts', import.meta.url), 'utf8');
	const wandAimingSource = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
	check('Gnoll Trickster and Evil Eye use their v3.3.8 createLoot distributions', () => {
		assert.deepEqual([0, 1, 2, 3].map(eyeLootOutcome), ['dewdrop', 'dewdrop', 'seed', 'stone']);
		assert.deepEqual([1, 2, 5, 8].map(gnollTricksterMissileQuantity), [1, 1, 3, 4]);
		assert.throws(() => eyeLootOutcome(4), RangeError);
		assert.match(saveSource, /creature\.kind === 'gnollTrickster'[\s\S]*?randomMissile\(\)[\s\S]*?item\.level = 0[\s\S]*?gnollTricksterMissileQuantity\(item\.quantity\)/);
		assert.match(saveSource, /creature\.kind === 'eye'[\s\S]*?runDrawInt\(0, 4\)[\s\S]*?eyeLootOutcome\(roll\)[\s\S]*?randomUsingDefaults\(outcome === 'seed' \? Cat\.SEED : Cat\.STONE\)/);
		assert.match(saveSource, /creature\.kind === 'gnollTrickster' \|\| creature\.kind === 'eye' \? \[\] : MOB_LOOT/);
	});
	check('Darkness places floor Torches and Prismatic Light grants self illumination', () => {
		assert.match(groundPlacementSource, /if \(context\.darknessChallenge\)[\s\S]*?context\.largeFeeling \? 2 : 1[\s\S]*?context\.placeTorch\(x, y\)/);
		assert.match(wandAimingSource, /wandType === 'prismaticLight'\) prolongPrismaticWandLight\(this\.hero\.buffs, this\.depth, isChallengeEnabled\('darkness'\)/);
	});
	check('lethal trap kills are hazard-marked before damage and Rockfall uses its full area', () => {
		const mobTrapSource = trapSource.split('triggerMobTrapAt(this: DungeonScene, monster: Creature, allowDelay = true): void {')[1]?.split('applyTrapBlast(this: DungeonScene')[0];
		assert.ok(mobTrapSource, 'mob trap handler exists');
		for (const kind of ['poisonDart', 'wornDart', 'grim']) {
			const branchHead = kind === 'poisonDart'
				? "} else if (kind === 'poisonDart' || kind === 'tenguDart') {"
				: `} else if (kind === '${kind}') {`;
			const branch = mobTrapSource.split(branchHead)[1]?.split('} else if (kind === ')[0];
			assert.ok(branch, `${kind} mob branch exists`);
			assert.ok(branch.indexOf('this.markHazardMob(monster)') >= 0
				&& branch.indexOf('this.markHazardMob(monster)') < branch.indexOf('this.applyCharacterDamage(monster'),
				`${kind} marks before its lethal damage dispatch`);
		}
		assert.match(trapSource, /RockfallTrap\.activate\(\)` marks each Mob immediately before `damage\(\)`[\s\S]*?if \(!ch\.isHero\) this\.markHazardMob\(ch\);[\s\S]*?this\.applyCharacterDamage\(ch/);
		assert.match(mobTrapSource, /`ExplosiveTrap\.activate\(\)` marks every Mob in NEIGHBOURS9 before the[\s\S]*?this\.markHazardArea\(monster\.x, monster\.y\);[\s\S]*?this\.applyCharacterDamage\(monster/);
		assert.match(trapSource, /applyTrapBlast\(this: DungeonScene, x: number, y: number\): void \{[\s\S]*?if \(mob && !mob\.isHero\) this\.markHazardMob\(mob\);[\s\S]*?const target = this\.creatureAt/);
	});
	const mobOnHitSource = readFileSync(new URL('../src/scenes/mobOnHit.ts', import.meta.url), 'utf8');
	const fixture = JSON.parse(readFileSync(new URL('./fixtures/combat-before-extraction.json', import.meta.url), 'utf8'));
	const base = (extra = {}) => ({ x: 0, y: 0, hp: 20, maxHp: 20, accuracy: 10,
		evasion: 5, damage: [2, 8], armor: [0, 3], buffs: {}, ...extra });
	check('rollHit rounds each roll factor to float32 like Char.hit() (parity harness finding, B1/T55)', () => {
		//`Char.hit()` computes `Random.Float(stat)`, `*= 1.25f` (Bless) and `accMulti` (2, magic) in float32, one product at
		//a time. These two draw pairs sit on a razor edge where the float64 product used to give the opposite answer:
		//pair A (k1 2851857, k2 7129643): float64 says miss, float32 says hit; pair B (6057495, 15143737): the reverse.
		const draws = (k1, k2) => { const queue = [k1 / 16777216, k2 / 16777216]; return { float: (max) => queue.shift() * max }; };
		const attacker = base({ accuracy: 3, buffs: { bless: 30 } });
		const defender = base({ evasion: 3 });
		assert.equal(rollHit(attacker, defender, draws(2851857, 7129643), true), true);
		assert.equal(rollHit(attacker, defender, draws(6057495, 15143737), true), false);
	});
	const freeze = (value) => {
		if (value && typeof value === 'object') {
			Object.values(value).forEach(freeze);
			Object.freeze(value);
		}
		return value;
	};
	check('72 pre-extraction combat scenarios preserve results and random stream, core and adapter', () => {
		for (const item of fixture.cases) {
			freeze(item.attacker); freeze(item.defender);
			for (const api of ['core', 'adapter']) {
				const generator = Random.push(item.seed);
				try {
					const hit = api === 'core' ? rollHit(item.attacker, item.defender, Random, item.magic)
						: facade.rollHit(item.attacker, item.defender, item.magic);
					const damage = api === 'core' ? rollDamage(item.attacker, item.defender, Random)
						: facade.rollDamage(item.attacker, item.defender);
					const actual = { hit, damage, rng: generator.getState() };
					//`RECORD_FIXTURES=1` re-records a deliberately corrected rule, printing each change (see the buff check below).
					if (record && api === 'core' && JSON.stringify(actual) !== JSON.stringify(item.expected)) {
						console.log(`RECORD ${item.name} seed ${item.seed}: ${JSON.stringify(item.expected)} -> ${JSON.stringify(actual)}`);
						item.expected = actual;
						continue;
					}
					assert.deepEqual(actual, item.expected,
						`${api}: ${item.name}, seed ${item.seed}, magic ${item.magic}`);
				} finally { Random.pop(); }
			}
		}
	});
	check('Doom persists and respects Lotus and Dwarf King immunity', () => {
		//`Doom` has no duration/act in Java and lasts until death. `Char.damage()` scales
		//damage via float 1.67f then rounds at Char.damage's final rounding point; Lotus rejects every buff and DwarfKing
		//is immune to Doom amplification from phase 2 onward while Doom may remain attached.
		assert.equal(doomDamage(2, { buffs: { doom: 1 } }), 3);
		assert.equal(doomDamage(10, { buffs: { doom: 1 } }), 17);
		assert.equal(doomDamage(10, { buffs: { doom: 1 }, kind: 'king', kingPhase: 2 }), 10);
		assert.equal(doomDamage(10, { buffs: { doom: 1 }, allyKind: 'lotus' }), 10);
		assert.equal(doomDamage(10, { buffs: { doom: 1 }, isNPC: true }), 10);
		const lotus = base({ allyKind: 'lotus', isAlly: true });
		facade.addBuff(lotus, 'doom');
		assert.equal(lotus.buffs.doom, undefined, 'WandOfRegrowth.Lotus refuses Doom and every other buff');
		assert.equal(require('./simulation/buffs').corruptionImmune(lotus), true, 'Lotus Property.STATIC refuses Corruption');
		const advanced = advanceBuffs({ doom: 9999 }, { int: () => { throw new Error('Doom has no tick'); } });
		assert.deepEqual(advanced, { buffs: { doom: 9999 }, damage: 0 });
		//R026: `Bleeding.act()`'s splash is drawn from the tick's own `round(level)` (`advanceBuffs().bleed`), separate from the combined DoT total.
		const bleedTicks = [];
		const bleeding = advanceBuffs({ bleeding: 8, poison: 6 }, { int: () => 1, float: (max) => 0.5 * max }, 0, false, (tick) => bleedTicks.push(tick));
		assert.deepEqual(bleedTicks, [6], 'the bleed share is round(NormalFloat(level/2, level))');
		assert.equal(bleeding.damage, 6 + 3, 'poison (6/3+1 = 3) adds to the same combined total but not to the splash');
		assert.equal(bleeding.buffs.bleeding, 6, 'the redrawn float intensity is kept (4 + (2+2)/2)');
		advanceBuffs({ poison: 6 }, { int: () => 1 }, 0, false, (tick) => bleedTicks.push(tick));
		assert.deepEqual(bleedTicks, [6], 'no bleeding, no splash');
		const bleedSource = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.equal((bleedSource.match(/spawnBleedSplash\(this, (monster|ally)\)/g) ?? []).length, 3, 'all three non-hero tickBuffs sites draw the bleed splash');
		const heroBleedSource = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.ok(heroBleedSource.includes('spawnBleedSplash(this, this.hero)'), 'the hero tickBuffs site draws the bleed splash');
		//R009: `Honeypot.ShatteredPot` is its own item and every Java hook that tells a hostile Bee about its pot is wired (`scenes/dungeon/shatteredPot.ts`).
		const potHooks = [
			['hero/dropThrowScene.ts', /potDropped\(this, this\.hero, this\.hero, payload\.quantity\)/, 'doDrop -> dropPot(hero, hero.pos)'],
			['hero/dropThrowScene.ts', /potDropped\(this, this\.hero, landing, 1\)/, 'onThrow -> dropPot(curUser, cell)'],
			['hero/dropThrowScene.ts', /potDestroyed\(this, ground, ground\.item\.quantity\)/, 'Heap.explode -> destroyPot'],
			['npcShopBlacksmith.ts', /potPickedUp\(this, this\.hero, heapItem\.item\.quantity\)/, 'doPickUp -> pickupPot(hero)'],
		];
		for (const [file, pattern, what] of potHooks) {
			assert.match(readFileSync(new URL(`../src/scenes/dungeon/${file}`, import.meta.url), 'utf8'), pattern, `ShatteredPot ${what} is wired`);
		}
		const traps = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.match(traps, /spawnGroundItem\(heap\.kind, destination\.x, destination\.y, heap\.item\);[\s\S]*?potMoved\(this, \{ x: cx, y: cy \}, destination, heap\.item\.quantity\)/,
			'TeleportationTrap moves a shattered pot and its guarding bees');
		assert.match(traps, /spawnGroundItem\(kind, destination\.x, destination\.y, item, chest, forSale\);[\s\S]*?potMoved\(this, \{ x: cx, y: cy \}, destination, item\.quantity\)/,
			'GatewayTrap carries a shattered pot and its guarding bees while linking');
		assert.match(traps, /spawnGroundItem\(kind, lx, ly, item, chest, forSale\);[\s\S]*?potMoved\(this, \{ x: cx, y: cy \}, \{ x: lx, y: ly \}, item\.quantity\)/,
			'GatewayTrap carries a shattered pot and its guarding bees while moving heaps to its linked cell');
		assert.match(readFileSync(new URL('../src/items/itemKinds.ts', import.meta.url), 'utf8'), /lower === 'shatteredpot'\) return 'shatteredPot'/, 'a ShatteredPot drop is not a second honeypot');
		const guardian = readFileSync(new URL('../src/scenes/dungeon/monsters/crystalMine.ts', import.meta.url), 'utf8');
		assert.ok(guardian.includes("id !== 'cripple' && id !== 'doom'"), 'crumpling CrystalGuardian retains Doom');
	});
	check('five pre-extraction buff scenarios preserve timing, damage, and random stream', () => {
		for (const item of fixture.buffs) {
			const generator = Random.push(item.seed);
			let core;
			try {
				core = { ...advanceBuffs(freeze(item.initial), Random), rng: generator.getState() };
			} finally { Random.pop(); }
			const creature = { buffs: { ...item.initial } }, ref = creature.buffs;
			const adapterGenerator = Random.push(item.seed);
			let adapted;
			try {
				const damage = facade.tickBuffs(creature);
				assert.equal(creature.buffs, ref);
				adapted = { buffs: creature.buffs, damage, rng: adapterGenerator.getState() };
			} finally { Random.pop(); }
			// `RECORD_FIXTURES=1` re-records the snapshot instead of comparing against it, for the
			// cases where a rule is deliberately corrected and the old numbers are what changed -
			// it prints every difference it finds, so the edit is visible in the diff rather than
			// silent, and the default path stays an exact comparison.
			if (record) {
				if (JSON.stringify(core) !== JSON.stringify(item.expected) || JSON.stringify(adapted) !== JSON.stringify(item.expected)) {
					console.log(`RECORD ${JSON.stringify(item.initial)}: ${JSON.stringify(item.expected)} -> ${JSON.stringify(core)}`);
				}
				item.expected = core;
				continue;
			}
			assert.deepEqual(core, item.expected);
			assert.deepEqual(adapted, item.expected);
		}
		if (record) {
			writeFileSync(new URL('./fixtures/combat-before-extraction.json', import.meta.url),
				`${JSON.stringify(fixture, null, 2)}\n`);
		}
	});
	check('Burning rolls Java\'s depth-scaled range and reignites rather than resetting', () => {
		// `Burning.act()` is `Random.NormalIntRange(1, 3 + Dungeon.scalingDepth()/4)`: two
		// `Float()` draws averaged over the inclusive range - never a uniform `int()` or
		// an integer-triangular `normalRange()`, so both throw if the roll regresses.
		const draws = [];
		const half = { int: () => { throw new Error('uniform draw'); }, normalRange: () => { throw new Error('triangular draw'); }, float: (max) => { draws.push(max); return 0.5; } };
		// float() 0.5 twice: 1 + trunc(max/2) - depth 0 sees max 3, depth 12 sees max 6.
		assert.equal(advanceBuffs({ burning: 5 }, half, 0).damage, 2);
		assert.equal(advanceBuffs({ burning: 5 }, half, 12).damage, 4);
		assert.deepEqual(draws, [1, 1, 1, 1], 'two Float() draws per tick');
		// `Burning.reignite(ch, duration)` raises the clock only when it is shorter
		assert.deepEqual(reigniteBuff({ burning: 2 }, 'burning', 8).buffs, { burning: 8 });
		assert.deepEqual(reigniteBuff({ burning: 9 }, 'burning', 4).buffs, { burning: 9 });
		assert.deepEqual(reigniteBuff({ burning: 8 }, 'burning').buffs, { burning: BUFF_DURATION.burning });
		assert.deepEqual(reigniteBuff({}, 'burning', 4).buffs, { burning: 4 });
		// and the table now carries Java's own default, not this port's invented 3
		assert.equal(BUFF_DURATION.burning, 8);
	});
	check('hit short circuits consume no random draws; defender invulnerability wins', () => {
		const random = { float: () => assert.fail('unexpected draw') };
		assert.equal(rollHit(base({ accuracy: 1000000 }), base({ evasion: 1000000 }), random), false);
		assert.equal(rollHit(base(), base({ sleeping: true }), random), true);
		// Mob.enemySeen is sampled before movement: a snake entering a doorway without seeing
		// the hero is surprised until its next turn, even though it is no longer sleeping.
		assert.equal(rollHit(base(), base(), random, false, true), true);
		assert.equal(rollHit(base(), base({ kind: 'greatCrab', x: 1 }), random), false);
	});
	check('random method order and bounds stay explicit', () => {
		const calls = [];
		const random = {
			float: (max) => { calls.push(['float', max]); return 0; },
			normalRange: (min, max) => { calls.push(['normalRange', min, max]); return min; },
			range: (min, max) => { calls.push(['range', min, max]); return min; },
			int: (min, max) => { calls.push(['int', min, max]); return min; },
		};
		const attacker = base({ str: 13, strReq: 10 }), defender = base();
		assert.equal(rollHit(attacker, defender, random), true); // ties land
		rollDamage(attacker, defender, random);
		advanceBuffs({ poison: 1, burning: 1 }, random, 0);
		// poison draws no RNG - `(int)(left/3)+1`, hence 1 at duration 1 - and Burning's
		// depth-scaled `NormalIntRange(1, 3 + scalingDepth/4)` is two `float(1)` draws averaged.
		// Since T55 slice 2 the armor pair leads (Java's `Char.attack()` rolls dr at :386
		// before the damage roll at 404-412): always-on barkskin `NormalIntRange(0, 0)`,
		// then armor, then damage plus the excess-STR bonus (`Hero.heroDamageIntRange(0, exStr)`, a triangular `NormalIntRange`).
		assert.deepEqual(calls, [['float', 10], ['float', 5], ['normalRange', 0, 0],
			['normalRange', 0, 3], ['normalRange', 2, 8], ['normalRange', 0, 3], ['float', 1], ['float', 1]]);
		calls.length = 0;
		advanceBuffs({ burning: 1 }, random, 16);
		assert.deepEqual(calls, [['float', 1], ['float', 1]], 'the draws carry no bound; depth rides burnMax, pinned above');
	});
	check('Goo tracks the half-HP boundary live; Brute keys off its one-time rage flag, not HP', () => {
		assert.deepEqual(liveStats(base({ kind: 'goo', hp: 11 })), { accuracy: 10, evasion: 8, damage: [1, 8] });
		assert.deepEqual(liveStats(base({ kind: 'goo', hp: 10 })), { accuracy: 15, evasion: 12, damage: [1, 12] });
		// Brute.damageRoll(): 15-40 only while BruteRage (post-revival) is active - not a half-HP
		// threshold. A Brute below half HP but not yet raged still hits at its base 5-25/2-8.
		assert.deepEqual(liveStats(base({ kind: 'brute', hp: 10, raged: true })).damage, [15, 40]);
		assert.deepEqual(liveStats(base({ kind: 'brute', hp: 10, raged: false })).damage, [2, 8]);
		assert.deepEqual(liveStats(base({ kind: 'brute', hp: 30, raged: true })).damage, [15, 40]);
	});
	check('buff application is immutable and distinguishes refresh from a fresh effect', () => {
		const original = freeze({ roots: 1, burning: 1 });
		const refreshed = applyBuff(original, 'burning');
		assert.equal(original.burning, 1);
		assert.equal(refreshed.buffs.burning, BUFF_DURATION.burning);
		assert.equal(applyBuff(original, 'burning', 3).buffs.burning, 3, 'a call site may pass its own duration');
		assert.deepEqual(refreshed.event, { type: 'buff-applied', id: 'burning', fresh: false });
		assert.equal(applyBuff(original, 'poison').event.fresh, true);
		assert.equal(applyBuff({ poison: 0 }, 'poison').event.fresh, false);
		assert.equal(applyBuff({ poison: undefined }, 'poison').event.fresh, true);
        // Java Poison.set(duration) keeps the longer active clock; a weaker
        // reapplication must not shorten damage over time.
        assert.equal(applyBuff({ poison: 8 }, 'poison', 3).buffs.poison, 8);
        assert.equal(applyBuff({ poison: 3 }, 'poison', 8).buffs.poison, 8);
	});
	check('Cape of Thorns retaliation is wired after the attacker read phase', () => {
		const scene = readSceneSource();
		const artifact = readFileSync(new URL('../src/items/artifactActions.ts', import.meta.url), 'utf8');
		assert.ok(scene.includes('onRetaliate: (deflected) => { capeRetaliation += deflected; }'));
		assert.ok(scene.includes('this.applyBlastDamage(attacker, capeRetaliation, true'));
		assert.ok(artifact.includes('scene.onRetaliate?.(step.deflected)'));
	});
	check('shield pools absorb before HP on every damage seam', () => {
		//`ShieldBuff.processDamage()`: the pool takes first, HP takes the rest. One
		//pure helper serves the attack tail, the blast seam, traps, blobs and DoT
		//alike (DKBarrier multi-seam fix, 13th matrix residual).
		assert.deepEqual(absorbShield(300, 20), { shield: 280, damage: 0 });
		assert.deepEqual(absorbShield(10, 25), { shield: 0, damage: 15 });
		assert.deepEqual(absorbShield(0, 25), { shield: 0, damage: 25 });
	});
	check('Geyser bomb-damage hits only FIERY subtypes', () => {
		//Java `Char.Property.FIERY` is carried only by `FireElemental` (and its
		//newborn heir) and `BurningFist` - frost/shock/chaos elementals and the other
		//fists take no bomb damage. A kind-only gate soaked the former and missed the
		//latter (whose kind is plain `yogFist`); the gate must read the subtype.
		const { activateGeyserTrap } = require('./simulation/geyserTrap');
		const mk = (kind, extra = {}) => ({ x: 0, y: 0, hp: 50, maxHp: 50, buffs: {}, kind, isHero: false, ...extra });
		const fire = mk('elemental', { elementalType: 'fire' });
		const frost = mk('elemental', { elementalType: 'frost' });
		const burning = mk('yogFist', { yogFistType: 'burning' });
		const rotting = mk('yogFist', { yogFistType: 'rotting' });
		const rat = mk('rat', {});
		const ring = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]];
		[fire, frost, burning, rotting, rat].forEach((c, i) => { c.x = 5 + ring[i][0]; c.y = 5 + ring[i][1]; });
		const creatures = [fire, frost, burning, rotting, rat];
		const waters = [];
		const marked = new Set();
		activateGeyserTrap({
			depth: 10, width: 11, height: 11,
			random: { int: () => 1, float: () => 0, normalRange: () => 30, range: (a) => a, chance: () => false },
			neighbourOffsets: [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]],
			randomElement: (values) => values[0] ?? null,
			distanceMap: () => new Array(121).fill(1),
			passable: () => true,
			setWater: (x, y) => { waters.push([x, y]); },
			clearFire: () => {}, restitch: () => {},
			creatureAt: (x, y) => creatures.find((c) => c.x === x && c.y === y) ?? null,
			//The scene bridges (T63 geyser): `markHazardMob` runs before the hit (Java's
			//`source == this` HazardAssistTracker prolong) and the dispatch receives the trap
			//policy plus the BurningFist `GeyserTrap` resist flag; the real dispatch halves
			//after Doom with one `Math.round`, so mirror that here for the fist's share.
			markHazardMob: (c) => { marked.add(c); },
			applyCharacterDamage: (target, damage, options) => {
				assert.ok(marked.has(target), 'Java marks HazardAssistTracker before the geyser hit');
				assert.equal(options.pierceArmor, true);
				assert.equal(options.cause, 'trap');
				target.hp -= options.sourceClassResistHalf ? Math.round(damage * 0.5) : damage;
				return false;
			},
			disqualifyBossChallenge: () => {},
			moveTo: (creature, destination) => { creature.x = destination.x; creature.y = destination.y; },
		}, 5, 5);
		//Floor(30 * 0.67) = 20 off the fiery fire elemental; BurningFist's own
		//`resistances.add(GeyserTrap.class)` halves its 20 to 10; everyone else untouched.
		assert.deepEqual([fire.hp, frost.hp, burning.hp, rotting.hp, rat.hp], [30, 50, 40, 50, 50]);
	});
	check('Challenge spectator freeze reaches every direct blast/trap damage seam', () => {
		// `Challenge.SpectatorFreeze` makes Java `Char.isInvulnerable()` true for every
		// damage source, not only attacks. Keep this source-level pin beside the pure
		// combat checks because these three scene/item seams own the actual HP writes.
		assert.match(bombSource, /target\.buffs\['spectatorFreeze'\].*return false/s);
		assert.match(blastSource, /c\.buffs\['spectatorFreeze'\].*return false/s);
		assert.match(trapSource, /ch\.buffs\['spectatorFreeze'\]/);
		assert.match(trapSource, /target\.buffs\.spectatorFreeze/);
		//The geyser no longer hand-rolls its own gate: its damage reaches the shared dispatch
		//(`blastSource`'s pin just above), which refuses `SpectatorFreeze` victims there.
		assert.match(geyserSource, /ctx\.applyCharacterDamage\(creature, damage/);
	});
	check('Metabolism curse charges hunger instead of feeding it', () => {
		//`Metabolism.proc()` (`items/armor/curses/Metabolism.java`, tag `v3.3.8`) calls
		//`hunger.affectHunger(healing * -10)`, and `affectHunger` subtracts its argument -
		//so the hero gets HUNGRIER by 10x the healing, capped at STARVING. The curse must
		//never satiate: as written it would heal and feed, a pure benefit with no cost.
		assert.match(mobOnHitSource, /ctx\.hunger = Math\.min\(STARVING, ctx\.hunger \+ healing \* 10\)/);
	});
	check('Preparation keeps Java turnsInvis across save/load', () => {
		// Java stores Preparation.turnsInvis as buff payload state, then rebuilds its derived
		// attack level. Keep the scene save and load seams paired so this cannot regress to a
		// buff-only round trip that silently resets a prepared Assassin to level 1.
		assert.match(saveSource, /prepInvisibleTurns:\s*this\.prepInvisibleTurns/);
		assert.match(blastSource, /this\.prepInvisibleTurns\s*=\s*Math\.max\(0, s\.prepInvisibleTurns \?\? 0\)/);
	});
	check('undefined buffs neither tick nor draw; zero-duration buffs still damage then expire', () => {
		const original = freeze({ roots: undefined, burning: 0 });
		let draws = 0;
		const result = advanceBuffs(original, { int: () => { draws++; return 2; }, float: () => { draws++; return 0; } });
		assert.equal(draws, 2, 'a zero-duration burn still ticks once, via two Float() draws');
		assert.deepEqual(result, { buffs: { roots: undefined }, damage: 1 });
	});
	check('Burning removes Chill on attachment and on every damage tick', () => {
		const creature = { buffs: { chill: 4 } };
		facade.addBuff(creature, 'burning');
		assert.equal(creature.buffs.chill, undefined, 'fresh Burning attachment extinguishes Chill');
		const reignited = { buffs: { chill: 4 } };
		facade.reigniteBuff(reignited, 'burning');
		assert.equal(reignited.buffs.chill, undefined, 'fresh Burning created through reignite also extinguishes Chill');
		const tick = advanceBuffs({ burning: 4, chill: 3 }, { int: () => 1, float: () => 0 });
		assert.equal(tick.buffs.chill, undefined, 'a burn tick extinguishes Chill applied after attachment');
		assert.equal(tick.buffs.burningActed, 1);
	});
	check('legacy announcement fires after commit, once per fresh announced buff', () => {
		const creature = { buffs: {} }, ref = creature.buffs;
		const announcements = [];
		facade.setAnnounceBuff((c, id) => {
			assert.equal(c, creature);
			assert.equal(c.buffs[id], facade.BUFF_DURATION[id]);
			announcements.push(id);
		});
		try {
			facade.addBuff(creature, 'burning');
			facade.addBuff(creature, 'burning');
			facade.addBuff(creature, 'bless');
			delete creature.buffs.burning;
			facade.addBuff(creature, 'burning');
			assert.deepEqual(announcements, ['burning', 'burning']);
			assert.equal(creature.buffs, ref);
		} finally { facade.setAnnounceBuff(null); }
		facade.addBuff(creature, 'poison'); // no scene installed
	});
	check('MWL status immunities gate fire, magic, and chill buffs and only those', () => {
		const fireproof = base({ fireImmune: true });
		facade.addBuff(fireproof, 'burning');
		assert.equal(fireproof.buffs.burning, undefined, 'fire immunity must block burning');
		const plain = base();
		facade.addBuff(plain, 'burning');
		assert.equal(plain.buffs.burning, facade.BUFF_DURATION.burning);

		const magic = base({ magicImmune: true });
		for (const id of ['charm', 'weakness', 'vulnerable', 'hex', 'degrade', 'magicalSleep']) {
			facade.addBuff(magic, id);
			assert.equal(magic.buffs[id], undefined, `magic immunity must block ${id}`);
		}
		facade.addBuff(magic, 'poison'); // not in AntiMagic.RESISTS
		assert.equal(magic.buffs.poison, facade.BUFF_DURATION.poison, 'magic immunity must not block a non-magical buff');

		const frozen = base({ buffs: { frost: 10 } });
		facade.addBuff(frozen, 'chill');
		assert.equal(frozen.buffs.chill, undefined, 'active Frost must block Chill');
		const thawed = base();
		facade.addBuff(thawed, 'chill');
		assert.equal(thawed.buffs.chill, facade.BUFF_DURATION.chill);
	});
	check('PowerOfMany LightAlly carries Java INORGANIC Bleeding, Poison, and ToxicGas immunities', () => {
		//`PowerOfMany.LightAlly` adds Property.INORGANIC (PowerOfMany.java, tag v3.3.8):
		//Char.Property.INORGANIC rejects Bleeding, Poison, and ToxicGas. This ally's rat
		//scheduler carrier means the first two need an allyKind boundary, and ToxicGas needs
		//the parallel check at the blob seam.
		const ally = base({ allyKind: 'lightAlly', isAlly: true });
		facade.addBuff(ally, 'poison');
		facade.addBuff(ally, 'bleeding');
		facade.setBleeding(ally, 9);
		assert.equal(ally.buffs.poison, undefined, 'LightAlly must refuse Poison');
		assert.equal(ally.buffs.bleeding, undefined, 'LightAlly must refuse Bleeding via addBuff and setBleeding');
		facade.addBuff(ally, 'haste');
		assert.equal(ally.buffs.haste, facade.BUFF_DURATION.haste, 'INORGANIC does not refuse positive buffs');
		assert.ok(trapSource.includes("|| target.allyKind === 'lightAlly'"), 'ToxicGas blob seam must treat LightAlly as INORGANIC');
		const ordinary = base({ allyKind: 'spiritHawk', isAlly: true });
		facade.addBuff(ordinary, 'poison');
		assert.equal(ordinary.buffs.poison, facade.BUFF_DURATION.poison, 'other directable allies do not gain the immunity');
	});
	check('PowerOfMany factors sit at Java pre/post-DR order on every attack path (R105)', () => {
		//`Char.attack()` multiplies the ally 1.25x BEFORE `defenseProc`/armor; the old
		//post-DR application rounded differently whenever armor absorbed anything.
		const attack = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.match(attack, /const powerAllyMult = powerAllyAttackFactor\(\{[\s\S]*?beamingFactor: beamingRayBoostFactor\(this\.talentRank\('beaming_ray'\)\), powerFactor: POWER_OF_MANY_ATTACK_FACTOR,\s*\}\);[\s\S]*?damageMultiplier \* powerAllyMult/,
			'a powered ally folds 1.25x into the roll multiplier, ahead of armor');
		const seam = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.doesNotMatch(attack, /Math\.round\(damage \* POWER_OF_MANY_ATTACK_FACTOR\)/,
			'no post-armor ally multiplier may remain on the attack() tail');
		assert.match(attack, /beamingRayBoostFactor\(this\.talentRank\('beaming_ray'\)\)/,
			'the boost variant folds into the same pre-armor multiplier');
		assert.match(attack, /attacker\.beamingRayTarget === defender\.id;/,
			'the boost variant fires only on the marked victim');
		assert.doesNotMatch(seam, /POWER_OF_MANY_ATTACK_FACTOR/,
			'no second ally copy may live on the T61 seam tail (it would double-apply once wired)');
		//`Char.damage()` cuts a powered defender AFTER Aura and BEFORE Doom, on every
		//source - the shared dispatch carries it, not just the two attack tails.
		assert.match(blastSource, /auraProtectedDamage\(c, damage\)[\s\S]*?c\.buffs\['powerOfMany'\] !== undefined[\s\S]*?powerOfManyDamageFactor\(c\.buffs\['lifeLinkSpellBuff'\] !== undefined \? this\.talentRank\('life_link'\) : 0\)[\s\S]*?doomDamage\(damage, c\)/,
			'shared dispatch reduces powered defenders between Aura and Doom');
	});
	check('the shared Char.damage dispatch applies champion damageTakenFactor to every source (T63)', () => {
		//`Char.damage()` runs every defender ChampionEnemy's `damageTakenFactor()` with a
		//ceiling per buff (`Char.java`, tag `v3.3.8`) - for every source, not just the
		//attack() roll. `rollDamage` carries the attack-path copy; the dispatch carries
		//every other source (bombs, zaps, traps, blobs, bolts, spirit-bow shots), after
		//the defender `damage()` curves Java's own Mob overrides run ahead of.
		assert.match(blastSource, /applyDefenderDamageCurves\(c\.kind, damage[\s\S]*?c\.champion === 'giant'[\s\S]*?Math\.ceil\(damage \* 0\.2\)/,
			'a Giant champion takes ceil(x0.2) through the dispatch, after the defender curves');
		assert.match(blastSource, /c\.champion === 'antimagic'[\s\S]*?Math\.ceil\(damage \* 0\.5\)/,
			'an AntiMagic champion takes ceil(x0.5) through the dispatch');
		assert.match(blastSource, /c\.champion === 'growing'[\s\S]*?Math\.ceil\(damage \/ \(c\.championPower \?\? 1\.19\)\)/,
			'a Growing champion takes ceil(dmg/power) through the dispatch');
	});
	check('the shared Char.damage dispatch detaches MagicalSleep on any damage (T63)', () => {
		//`Char.damage()` detaches `MagicalSleep` on any damage (`Char.java`, tag `v3.3.8`).
		//The attack tail carries the same line, so the dispatch must too - otherwise a wand
		//zap or a bomb leaves a magically-sleeping victim asleep where a sword wakes it.
		assert.match(blastSource, /if \(this\.hero\.buffs\['magicalSleep'\] !== undefined\) delete this\.hero\.buffs\['magicalSleep'\];[\s\S]*?this\.hero\.hp -= damage/,
			'dispatched hero damage detaches MagicalSleep before the HP write');
		assert.match(blastSource, /if \(c\.buffs\['magicalSleep'\] !== undefined\) delete c\.buffs\['magicalSleep'\];[\s\S]*?if \(!options\.skipDoom\) damage = doomDamage\(damage, c\)/,
			'dispatched mob damage detaches MagicalSleep after PowerOfMany and before Doom');
	});
	check('Paladin holy halves keep the worn enchant and scale 6/3 (R029)', () => {
		//`Weapon.proc()`'s wielding arm (`Weapon.java` 147-162) procs the worn
		//enchant for the Paladin (or a cursed enchant for anyone) alongside the
		//flat bonus, and suppresses it otherwise; the mirror image and the armor
		//block scale the same way (`MirrorImage.java` 193, `Armor.java` 829).
		const attack = readFileSync(new URL('../src/scenes/dungeon/combatResolution.ts', import.meta.url), 'utf8');
		assert.match(attack, /const paladin = attacker === this\.hero && this\.subclass\(\) === 'paladin';/,
			'paladin gate is computed for the holy proc seam');
		assert.match(attack, /&& !paladin && !\(typeof rawAffix === 'string' && getCurse\(rawAffix\)\) \? null : rawAffix;/,
			'paladin and cursed enchants survive the holy suppression');
		assert.match(attack, /const holy = holyWeaponHitDamage\(holyWeaponBonus\(this\.subclass\(\)\), this\.genericProcMultiplier\(\)\);\s*if \(holy > 0\) this\.applyCharacterDamage\(defender, holy, \{ pierceArmor: true, cause: 'foe', deferKill: true \}\)/,
			'wielded holy flat routes Paladin 6 : 2 through the affix seam into the shared Char.damage dispatch');
		assert.match(readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8'), /rule: 'mirrorHoly', bonus: holyWeaponBonus\(this\.subclass\(\)\)/,
			'mirror-image holy flat is Paladin ? 6 : 2');
		assert.match(attack, /holyWardCut: [^\n]*Math\.round\(holyWardBlock\(this\.subclass\(\)\) \* this\.armorProcMultiplier\(this\.hero\)\)/,
			'worn holy block is Paladin ? 3 : 1');
	});
	check('Mob.add(Amok) wakes sleeping mobs directly into HUNTING', () => {
		//`Mob.add()` switches Amok targets to HUNTING (Mob.java, tag v3.3.8), bypassing
		//Sleeping.awaken() and CrystalGuardian's reach-gated override; the port records that
		//transition by clearing `sleeping` when a mob first receives Amok.
		const guardian = base({ kind: 'crystalGuardian', sleeping: true });
		facade.addBuff(guardian, 'amok');
		assert.equal(guardian.sleeping, false, 'a sleeping mob must wake when Amok is newly attached');
		assert.equal(guardian.buffs.amok, facade.BUFF_DURATION.amok);
		const hero = base({ isHero: true, sleeping: true });
		facade.addBuff(hero, 'amok');
		assert.equal(hero.sleeping, true, 'Hero is not an actors.mobs.Mob and must not take the HUNTING transition');
	});
	check("Char.add()'s cleansing clause refuses every negative while it runs", () => {
		//Java refuses NEGATIVE minus AllyBuff/LostInventory (both unmodeled here);
		//positives still attach, and everything lands again once it lapses.
		const cleansed = base({ buffs: { cleanseImmunity: 2 } });
		for (const id of ['poison', 'burning', 'bleeding', 'cripple', 'weakness', 'vulnerable',
			'paralysis', 'roots', 'terror', 'amok', 'aggression', 'ooze', 'charm', 'degrade',
			'daze', 'chill', 'frost', 'hex', 'wayward', 'blindness', 'feintConfusion', 'soulmark',
			'illuminated']) {
			facade.addBuff(cleansed, id);
			assert.equal(cleansed.buffs[id], undefined, `cleanse immunity must block ${id}`);
		}
		facade.setBleeding(cleansed, 9);
		assert.equal(cleansed.buffs.bleeding, undefined, 'cleanse immunity must block setBleeding too');
		for (const id of ['bless', 'haste', 'invisibility', 'cleanseImmunity']) {
			facade.addBuff(cleansed, id);
			assert.notEqual(cleansed.buffs[id], undefined, `cleanse immunity must not block ${id}`);
		}
		delete cleansed.buffs.cleanseImmunity;
		facade.addBuff(cleansed, 'poison');
		assert.equal(cleansed.buffs.poison, facade.BUFF_DURATION.poison, 'poison lands once immunity lapses');
		facade.setBleeding(cleansed, 9);
		assert.equal(cleansed.buffs.bleeding, 9, 'bleeding lands once immunity lapses');
	});
	check('NPCs refuse every buff and take no blob damage, like Java\'s damage()/add() no-ops', () => {
		//`RatKing`/`Shopkeeper`/`Ghost`/`Wandmaker`/`Blacksmith`/`Imp.damage()` does
		//nothing and `add()` returns false (tag `v3.3.8`; `ImpShopkeeper` inherits
		//both from `Shopkeeper`). The port's MWL `npc` actor set carries all seven
		//ids through the one `isNPC` bit.
		const npc = base({ isNPC: true });
		for (const id of ['poison', 'burning', 'paralysis', 'roots', 'chill', 'daze', 'bless', 'haste']) {
			facade.addBuff(npc, id);
			assert.equal(npc.buffs[id], undefined, `an NPC must refuse ${id}`);
		}
		facade.reigniteBuff(npc, 'burning');
		assert.equal(npc.buffs.burning, undefined, 'an NPC must refuse reignite too');
		facade.setBleeding(npc, 9);
		assert.equal(npc.buffs.bleeding, undefined, 'an NPC must refuse setBleeding too');
		const mob = base({ isNPC: false });
		facade.addBuff(mob, 'poison');
		assert.notEqual(mob.buffs.poison, undefined, 'a non-NPC must still take buffs');
		assert.ok(blastSource.includes('if (npcHasNoOpDamageAndBuff(c)) return false;'),
			'the shared Char.damage dispatch must skip NPCs like the sheep/sentry gates (Ward excepted)');
		assert.ok(bombSource.includes('if (npcHasNoOpDamageAndBuff(target)) return false;'),
			'the headless blast fallback carries its own NPC gate beside sheep/sentry (Ward excepted)');
		assert.ok(trapSource.includes('this.applyCharacterDamage(target, damage, {'),
			'the blob applyDamage closure must route through that dispatch (it carries the NPC gate)');
		assert.ok(trapSource.includes("applyElementalBacklash(target, 'chill') === 0 && !target.isNPC"),
			'the blob chill writer bypasses buffBlocked, so it needs its own NPC gate');
		assert.ok(trapSource.includes('if (target.isNPC) return;'),
			'the blob corrosion writer bypasses buffBlocked, so it needs its own NPC gate');
	});
	check('Elemental opposite-element attaches backlash instead of landing', () => {
		//`Elemental.add(Buff)` (tag `v3.3.8`): Fire hates Frost/Chill, Frost hates Burning;
		//the attach deals `NormalIntRange(HT/2, HT*3/5)` and never lands. Shock and Chaos
		//hate nothing; `NewbornFireElemental` inherits Fire's list.
		for (const [kind, type, id, expected] of [
			['elemental', 'fire', 'frost', true], ['elemental', 'fire', 'chill', true],
			['elemental', undefined, 'chill', true], ['newbornElemental', undefined, 'frost', true],
			['elemental', 'frost', 'burning', true], ['elemental', 'frost', 'chill', false],
			['elemental', 'fire', 'burning', false], ['elemental', 'shock', 'burning', false],
			['elemental', 'chaos', 'frost', false], ['elemental', 'fire', 'poison', false],
			['rat', 'fire', 'chill', false],
		]) assert.equal(facade.elementalBacklashApplies(kind, type, id), expected, `${kind}/${type} + ${id}`);
		const fireEl = base({ kind: 'elemental', elementalType: 'fire', hp: 60, maxHp: 60 });
		facade.addBuff(fireEl, 'chill');
		assert.equal(fireEl.buffs.chill, undefined, 'chill must not attach to a fire elemental');
		const chillLost = 60 - fireEl.hp;
		assert.ok(chillLost >= 30 && chillLost <= 36, `fire backlash must deal 30-36, dealt ${chillLost}`);
		const frostEl = base({ kind: 'elemental', elementalType: 'frost', hp: 60, maxHp: 60 });
		facade.reigniteBuff(frostEl, 'burning');
		assert.equal(frostEl.buffs.burning, undefined, 'burning must not attach to a frost elemental');
		const burnLost = 60 - frostEl.hp;
		assert.ok(burnLost >= 30 && burnLost <= 36, `frost backlash must deal 30-36, dealt ${burnLost}`);
		assert.equal(facade.icyBuffImmune('elemental', 'frost', 'frost'), true);
		assert.equal(facade.icyBuffImmune('elemental', 'frost', 'chill'), true);
		assert.equal(facade.icyBuffImmune('elemental', 'fire', 'chill'), false);
		facade.addBuff(frostEl, 'frost');
		facade.addBuff(frostEl, 'chill');
		assert.equal(frostEl.buffs.frost, undefined, 'ICY refuses Frost');
		assert.equal(frostEl.buffs.chill, undefined, 'ICY refuses Chill');
		const shockEl = base({ kind: 'elemental', elementalType: 'shock', hp: 60, maxHp: 60 });
		facade.addBuff(shockEl, 'burning');
		assert.notEqual(shockEl.buffs.burning, undefined, 'a shock elemental takes burning normally');
		assert.equal(shockEl.hp, 60, 'nothing off the hate lists deals backlash damage');
		assert.match(blastSource, /setAttachBacklash\(\(creature, damage\) => \{\s*this\.applyCharacterDamage\(creature, damage, \{ pierceArmor: true, cause: 'foe' \}\);\s*\}\);/,
			'the live backlash hook must use the shared Char.damage dispatch and bypass Mob armor');
		let shown = null;
		facade.setAttachBacklash((c, damage) => { shown = { hp: c.hp, damage }; c.hp -= damage; });
		const doomed = base({ kind: 'elemental', elementalType: 'fire', hp: 10, maxHp: 60 });
		facade.addBuff(doomed, 'frost');
		assert.ok(shown !== null && shown.damage >= 30 && shown.hp === 10 && doomed.hp <= -20,
			'a lethal attach must be handed to the installed damage hook');
		facade.setAttachBacklash(null);
	});
	check('STATIC holders refuse Frost and Chill like Java immunities', () => {
		//`Char.Property.STATIC` immunities (tag `v3.3.8`): Terror/Amok/Charm/Sleep/
		//Paralysis/Frost/Chill/Slow/Speed/Dread/AllyBuff - of which terror, amok,
		//charm, paralysis, frost and chill exist as port buffs. Holders here are the
		//Pylon, DemonSpawner, RotHeart, Yog and CrystalSpire (whose `add()` refuses every buff outright).
		for (const kind of ['pylon', 'demonSpawner', 'rotHeart', 'yog', 'crystalSpire']) {
			const holder = base({ kind, buffs: {} });
			facade.addBuff(holder, 'frost');
			assert.equal(holder.buffs.frost, undefined, `${kind} must refuse frost`);
			facade.addBuff(holder, 'chill');
			assert.equal(holder.buffs.chill, undefined, `${kind} must refuse chill`);
			facade.addBuff(holder, 'terror');
			assert.equal(holder.buffs.terror, undefined, `${kind} must refuse terror`);
		}
		const pylon = base({ kind: 'pylon', buffs: {} });
		facade.addBuff(pylon, 'burning');
		assert.notEqual(pylon.buffs.burning, undefined, 'the Pylon still burns like Java');
	});
	check('FIERY, ICY and ELECTRIC damage properties use the Java subtype matrix', () => {
		//`Char.Property` resistances (tag `v3.3.8`): ICY halves `WandOfFrost` (only
		//the frost elemental holds it); ELECTRIC halves `WandOfLightning`, `Shocking`,
		//`Electricity`, `ShockingDart` and shock-sourced damage on the shock elemental,
		//DM100, the Pylon and BrightFist - all with `Math.round`.
		assert.equal(facade.icyDamageHalved('elemental', 'frost'), true);
		assert.equal(facade.icyDamageHalved('elemental', 'fire'), false);
		assert.equal(facade.icyDamageHalved('elemental', undefined), false);
		assert.equal(facade.icyDamageHalved('rat', undefined), false);
		for (const [kind, type, fist, expected] of [
			['elemental', 'fire', undefined, true], ['elemental', 'frost', undefined, false],
			['elemental', 'shock', undefined, false], ['elemental', 'chaos', undefined, false],
			['newbornElemental', undefined, undefined, true],
			['yogFist', undefined, 'burning', true], ['yogFist', undefined, 'soiled', false],
			['rat', undefined, undefined, false],
		]) assert.equal(facade.fieryDamageHalved(kind, type, fist), expected, `${kind}/${type}/${fist}`);
		assert.equal(facade.fieryResistedDamage(5, 'elemental', 'fire'), 3, 'FIERY rounds half damage once');
		assert.equal(facade.fieryResistedDamage(5, 'elemental', 'frost'), 5, 'non-FIERY types keep the full hit');
		assert.equal(facade.fieryElementalSourceDamage(5, 'elemental', 'fire', 'yogFist', undefined, 'burning'), 3,
			'FireElemental source is halved on BurningFist');
		assert.equal(facade.fieryElementalSourceDamage(5, 'newbornElemental', undefined, 'elemental', 'fire'), 3,
			'NewbornFireElemental inherits the FireElemental source class');
		assert.equal(facade.fieryElementalSourceDamage(5, 'elemental', 'frost', 'elemental', 'fire'), 5,
			'FrostElemental source is not FireElemental-resisted');
		assert.equal(facade.fieryElementalSourceDamage(5, 'elemental', 'fire', 'rat'), 5,
			'ordinary targets have no FIERY resistance');
		//`Char.damage()`'s `resist(srcClass)` for an Elemental's own melee hit: Fire on FIERY, Frost on ICY, Shock on ELECTRIC; Chaos has no entry.
		const meleeHalf = (...args) => facade.elementalMeleeSourceDamage(5, ...args);
		assert.equal(meleeHalf('elemental', 'frost', 'elemental', 'frost'), 3, 'FrostElemental source is halved on an ICY holder');
		assert.equal(meleeHalf('elemental', 'frost', 'elemental', 'fire'), 5, 'FrostElemental source is not halved on FIERY');
		assert.equal(meleeHalf('elemental', 'frost', 'rat'), 5, 'ordinary targets have no ICY resistance');
		assert.equal(meleeHalf('elemental', 'shock', 'dm100'), 3, 'ShockElemental source is halved on DM-100');
		assert.equal(meleeHalf('elemental', 'shock', 'pylon'), 3, 'ShockElemental source is halved on a Pylon');
		assert.equal(meleeHalf('elemental', 'shock', 'yogFist', undefined, 'bright'), 3, 'ShockElemental source is halved on BrightFist');
		assert.equal(meleeHalf('elemental', 'shock', 'elemental', 'frost'), 5, 'ShockElemental source is not halved on ICY');
		assert.equal(meleeHalf('elemental', 'chaos', 'elemental', 'shock'), 5, 'ChaosElemental has no source-class entry');
		assert.equal(meleeHalf('elemental', 'fire', 'elemental', 'fire'), 3, 'FireElemental source stays halved on FIERY');
		assert.equal(meleeHalf('newbornElemental', undefined, 'elemental', 'fire'), 3, 'NewbornFireElemental stays halved on FIERY');
		for (const [kind, type, fist, expected] of [
			['elemental', 'shock', undefined, true], ['elemental', 'fire', undefined, false],
			['dm100', undefined, undefined, true], ['pylon', undefined, undefined, true],
			['yogFist', undefined, 'bright', true], ['yogFist', undefined, 'dark', false],
			['rat', undefined, undefined, false],
		]) assert.equal(facade.electricDamageHalved(kind, type, fist), expected, `${kind}/${type}/${fist}`);
		//Fire melee reignites rather than sets: an already-long burn survives the proc.
		const scorched = base({ buffs: { burning: 12 } });
		facade.reigniteBuff(scorched, 'burning');
		assert.equal(scorched.buffs.burning, 12, 'reignite must prolong, never truncate');
		const lit = base({});
		facade.reigniteBuff(lit, 'burning');
		assert.equal(lit.buffs.burning, facade.BUFF_DURATION.burning, 'reignite arms full on a fresh target');
		//Structural: every damage seam reads the shared gates.
		const trapSource = readFileSync(new URL('../src/scenes/dungeon/environmentFireTraps.ts', import.meta.url), 'utf8');
		assert.ok(trapSource.includes("sourceElement: cause === 'electricity' ? 'electric' : undefined"),
			'blob Electricity routes through the shared dispatch as electric so every ELECTRIC holder halves, not just shock');
		assert.ok(trapSource.includes("cause: 'trap', sourceClassResistHalf: target.kind === 'yogFist'"),
			'BurningFist halves StormCloud (`resistances.add(StormCloud.class)`); BlobImmunity holders skip the cloud entirely');
		assert.ok(mobOnHitSource.includes("reigniteBuff(defender, 'burning')"),
			'fire melee reignites Burning to full like Java affect+reignite');
		const wandSource = readFileSync(new URL('../src/items/wandEffects.ts', import.meta.url), 'utf8');
		assert.match(wandSource, /fieryResistedDamage\([\s\S]*victim\.kind, victim\.elementalType, victim\.yogFistType/,
			'Fireblast damage must use FIERY resistance');
		const resolution = readFileSync(new URL('../src/scenes/dungeon/attackSeams.ts', import.meta.url), 'utf8');
		assert.ok(resolution.includes('elementalMeleeSourceDamage(damage, attacker.kind, attacker.elementalType'),
			'Fire/Frost/Shock Elemental source resistance must apply on the normal melee damage seam');
		//`Eye.java`'s `resistances.add(DeathGaze.class)`: both gaze seams (the Eye's own beam and Yog's) halve on an Eye.
		assert.match(readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8'), /resolveEyeBeamMobHit[\s\S]*?sourceClassResistHalf: victim\.kind === 'eye'/,
			'an Eye hit by another Eye DeathGaze takes half');
		assert.match(readFileSync(new URL('../src/scenes/dungeon/bosses/bossLogic.ts', import.meta.url), 'utf8'), /sourceClassResistHalf: target\.kind === 'eye'/,
			'an Eye in the Yog DeathGaze takes half');
		const facadeSource = readFileSync(new URL('../src/combat.ts', import.meta.url), 'utf8');
		assert.match(facadeSource, /fieryDamageHalved\(c\.kind, c\.elementalType, c\.yogFistType\) && id === 'burning'/,
			'FIERY holders reject Burning');
		for (const [file, source] of [
			['environmentFireTraps.ts', trapSource],
			['monsterAi.ts', readFileSync(new URL('../src/scenes/dungeon/monsters/monsterAi.ts', import.meta.url), 'utf8')],
		]) assert.ok(source.includes('icyBuffImmune('), `${file} direct Chill writes must honor ICY`);
		//The Frost potion writes no Chill directly: it seeds the Freezing blob
		//(`PotionOfFrost.shatter()`, volume 10 over NEIGHBOURS9), whose chill
		//path honors ICY per the pin just below.
		const potionSource = readFileSync(new URL('../src/items/potionEffects.ts', import.meta.url), 'utf8');
		assert.ok(!potionSource.includes('applyChillFreeze'), 'Frost potion must not write Chill directly');
		assert.ok(potionSource.includes('scene.seedFreeze(x, y, 10)'), 'Frost potion seeds the Freezing blob');
		//The Freezing-blob chill path carries the same gate for the seeded blob above.
		assert.ok(trapSource.includes("applyChill: (target) => { if (applyElementalBacklash(target, 'chill') === 0 && !target.isNPC")
			&& trapSource.includes("icyBuffImmune(target.kind, target.elementalType, 'chill')"),
			'the Freezing-blob chill path honors backlash, NPC refusal and ICY');
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.ok(aiming.includes("!buffBlocked(victim, 'chill')"), 'FrostWand duration write must honor ICY');
	});
	check('setBleeding tracks source only alongside a winning (higher) level, like Bleeding.set()', () => {
		const bleeder = base();
		facade.setBleeding(bleeder, 5, 'chasm');
		assert.equal(bleeder.bleedSource, 'chasm');
		facade.setBleeding(bleeder, 3, 'sacrificial');
		assert.equal(bleeder.buffs.bleeding, 5, 'a lower level must not overwrite the active bleed');
		assert.equal(bleeder.bleedSource, 'chasm', 'a losing setBleeding call must not overwrite the source either');
		facade.setBleeding(bleeder, 9, 'harvestBleed');
		assert.equal(bleeder.buffs.bleeding, 9);
		assert.equal(bleeder.bleedSource, 'harvestBleed', 'a winning call updates both fields together');
		facade.setBleeding(bleeder, 12);
		assert.equal(bleeder.bleedSource, undefined, 'an untagged winning call clears a stale source');
	});
	check('adapter ignores sprite and skeleton graph and observes the current random stack', () => {
		const creature = base();
		Object.defineProperty(creature, 'sprite', { get: () => assert.fail('sprite read') });
		Object.defineProperty(creature, 'skeleton', { get: () => assert.fail('skeleton read') });
		const draw = () => [facade.rollHit(creature, base()), facade.rollDamage(creature, base())];
		const first = Random.withSeed(71, draw);
		Random.withSeed(99, draw);
		assert.deepEqual(Random.withSeed(71, draw), first);
	});
	check('simulation imports remain confined to the simulation directory', () => {
		const root = new URL('../src/simulation/', import.meta.url);
		for (const file of readdirSync(root).filter((name) => name.endsWith('.ts'))) {
			const ast = ts.createSourceFile(file, readFileSync(new URL(file, root), 'utf8'), ts.ScriptTarget.Latest);
			for (const statement of ast.statements) {
				if ((ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier) {
					//Type-only imports/exports (`import type`, `export type ... from`) erase to
					//nothing at compile time - `entityId.ts` re-exports MWG's own `EntityId` type
					//this way with zero runtime dependency (asserted on the compiled output below).
					const typeOnly = statement.importClause?.isTypeOnly || statement.isTypeOnly;
					if (typeOnly) continue;
					const spec = statement.moduleSpecifier.text;
						//Two documented exceptions keep formulas single-sourced: the
						//attack seams reuse runtime-pure `talentEffects` (@9cb44a0b,
						//its only import is a type), and `toolkitWarmup` reads its
						//one tuning value from generated `mwlContent` (@59eea61a).
						//P29 (2026-10-07): beyond those, a runtime MWG import is legal exactly
						//when the framework's mwg/headless entry lists it - the same membership
						//the audit gate (audit-mwg-api.mjs) relaxes its renderer-free wall to and
						//the temp-tree harnesses shim (tools/headlessShims.mjs). wandCorruption's
						//Random.weighted draw (f291541b) now imports from 'mwg/core', an entry
						//member, so its one-file exception is gone.
						const confined = /^\.\/[\w]+$/.test(spec)
							|| spec === '../talentEffects' || spec === '../mwlContent'
							|| headlessSpecs.has(spec);
					assert.ok(confined, `${file} imports outside simulation: ${spec}`);
				}
			}
		}
		const compiled = require('./simulation/entityId');
		assert.equal(typeof compiled.nextEntityId, 'function');
	});
	check('damageMultiplier is `Char.attack`\'s dmgMulti: it scales the roll, before armor', () => {
		const { rollDamage } = require('./simulation/combat');
		const zero = { float: () => 0, normalRange: (min) => min, range: (min) => min, int: (min) => min };
		const attacker = base({ damage: [10, 10] });
		const defender = base({ armor: [4, 4] });
		// `Char.attack`: `dmg = damageRoll() * dmgMulti` sits immediately after the roll and ahead of
		// the armor subtraction, so at half damage a 10-against-4 hit is `round(5) - 4 = 1`, not
		// `round(10 - 4) * 0.5 = 3`. Spectral Blades is what needs this (its secondary targets take
		// half damage); every other caller leaves it at 1.
		assert.equal(rollDamage(attacker, defender, zero), 6);
		assert.equal(rollDamage(attacker, defender, zero, 0.5), 1);
		assert.equal(rollDamage(attacker, defender, zero, 1), 6);
	});
	check('ascension modifiers stay inert in-game, match Java\'s table, and follow the alias table', () => {
		const { accRollMulti, rollDamage, setAscensionActive, ASCENSION_MOD } = require('./simulation/combat');
		const zero = { float: () => 0, normalRange: (min) => min, range: (min) => min, int: (min) => min };
		const rat = base({ kind: 'rat', accuracy: 8, evasion: 4, damage: [1, 4], armor: [0, 0] });
		// `AscensionChallenge.statModifier` returns 1 unless the hero carries the ascension buff
		// (`AscensionChallenge.java` at v3.3.8) - off-ascent an ordinary mob is never scaled.
		// Pinned because that gate used to be the *Stronger Bosses*
		// challenge: selecting it multiplied every ordinary mob's accuracy AND damage by up to
		// x10 (a rat), while Java's Stronger Bosses only ever touches bosses.
		assert.equal(accRollMulti(rat), 1);
		assert.equal(rollDamage(rat, base(), zero), 1);
		// the gate goes live with the ascent (`setAscensionActive` on every `enterLevel()`)
		setAscensionActive(true);
		try {
			assert.equal(accRollMulti(rat), ASCENSION_MOD.rat);
			assert.equal(rollDamage(rat, base(), zero), 1 * ASCENSION_MOD.rat);
			const armoredRat = base({ kind: 'rat', armor: [2, 2] });
			const unscaledAttacker = base({ damage: [10, 10] });
			assert.equal(rollDamage(unscaledAttacker, armoredRat, zero), 0,
				'Ascension scales the defender drRoll before subtraction');
			// `AscensionBuffBlocker` holders return 1 (`AscensionChallenge.java:114-116`, tag
			// `v3.3.8`): a `RATFORCEMENTS`-summoned ally rat keeps ordinary stats mid-ascent
			// instead of `Rat`'s x10, on all three seats (accuracy, attacker damage, armor).
			const blockedRat = base({ kind: 'rat', accuracy: 8, evasion: 4, damage: [1, 4], armor: [0, 0], ascensionBuffBlocked: true });
			assert.equal(accRollMulti(blockedRat), 1, 'a blocked holder keeps unscaled accuracy');
			assert.equal(rollDamage(blockedRat, base(), zero), 1, 'a blocked holder keeps unscaled damage');
			const blockedArmoredRat = base({ kind: 'rat', armor: [2, 2], ascensionBuffBlocked: true });
			assert.equal(rollDamage(unscaledAttacker, blockedArmoredRat, zero), 8,
				'a blocked holder keeps an unscaled drRoll');
		} finally {
			setAscensionActive(false);
		}
		assert.equal(accRollMulti(rat), 1);
		// Java's own class->value table (`AscensionChallenge.java`, v3.3.8), flattened onto this
		// port's ids. Pinned in full rather than derived: Java resolves by `isAssignableFrom`, so
		// a subclass inherits its parent's value, and this port models subclasses two different
		// ways - some as `BASE_KIND_ALIASES` variants (albino, causticSlime, ...), others as
		// first-class `MonsterId`s with no alias row (fetidRat, greatCrab, gnollTrickster,
		// necroSkeleton, newbornElemental). Nothing in the port's data says which port id maps to
		// which Java class, so the flattened table is the only place that mapping exists.
		assert.deepEqual(ASCENSION_MOD, {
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
		});
		// and every variant the authored alias table knows shares its base kind's value, so the
		// two representations above cannot drift apart for the variants the port does model
		const mwl = readFileSync(new URL('../src/content/actor-rules.mwl', import.meta.url), 'utf8');
		const rows = [...mwl.matchAll(/tag:\s*"row"\s*,?\s*variant:\s*"(\w+)"\s*,?\s*base:\s*"(\w+)"/g)];
		assert.ok(rows.length >= 11, `alias table not parsed (${rows.length} rows)`);
		for (const [, variant, kind] of rows) {
			assert.equal(ASCENSION_MOD[variant] ?? 1, ASCENSION_MOD[kind] ?? 1, `${variant} vs base ${kind}`);
		}
	});
	check('defender damage() curves reproduce Java\'s published value tables exactly', () => {
		const { applyDefenderDamageCurves, heavyDamageCurve } = require('./simulation/defenderDamageCurves');
		// Java's own comments state each table, so assert them as written rather than re-deriving.
		// Pylon.java: "takes 15/16/17/18/19/20 dmg at 15/17/20/24/29/36 incoming dmg"
		assert.deepEqual([15, 17, 20, 24, 29, 36].map((d) => applyDefenderDamageCurves('pylon', d)), [15, 16, 17, 18, 19, 20]);
		// below its threshold a pylon takes the hit uncurved (14 is the curve's own base)
		assert.equal(applyDefenderDamageCurves('pylon', 14), 14);
		// DemonSpawner.java: "takes 20/21/22/.../30 dmg at 20/22/25/29/34/40/47/55/64/74/85"
		assert.deepEqual([20, 22, 25, 29, 34, 40, 47, 55, 64, 74, 85].map((d) => applyDefenderDamageCurves('demonSpawner', d)),
			[20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
		assert.equal(applyDefenderDamageCurves('demonSpawner', 19), 19);
		// Slime.java: "takes 5/6/7/8/9/10 dmg at 5/7/10/14/19/25 incoming dmg", and CausticSlime
		// extends Slime, so it shares the curve unchanged
		assert.deepEqual([5, 7, 10, 14, 19, 25].map((d) => applyDefenderDamageCurves('slime', d)), [5, 6, 7, 8, 9, 10]);
		assert.deepEqual([5, 7, 10, 14, 19, 25].map((d) => applyDefenderDamageCurves('causticSlime', d)), [5, 6, 7, 8, 9, 10]);
		assert.equal(applyDefenderDamageCurves('slime', 4), 4);
		// Eye.java: `if (beamCharged) dmg /= 4` - integer division, and only while charging
		assert.equal(applyDefenderDamageCurves('eye', 10, { beamCharged: true }), 2);
		assert.equal(applyDefenderDamageCurves('eye', 10), 10);
		assert.equal(applyDefenderDamageCurves('eye', 3, { beamCharged: true }), 0);
		// everything else passes through untouched, including an unknown or absent kind
		for (const kind of ['rat', 'golem', undefined]) assert.equal(applyDefenderDamageCurves(kind, 40), 40);
		// and the shared helper is Java's exact expression, its inner truncation included
		assert.equal(heavyDamageCurve(36, 14, 15), 20);
		assert.equal(heavyDamageCurve(14, 14, 15), 14);
	});
	check('a marked boss/miniboss is halved by its own side, before the armor subtraction', () => {
		const { rollDamage } = require('./simulation/combat');
		// one deterministic draw for both the damage roll and the armor roll
		const zero = { float: () => 0, normalRange: (min, max) => min, range: (min) => min, int: (min) => min };
		const marked = (extra = {}) => base({ armor: [3, 3], hp: 50, maxHp: 50, buffs: { aggression: 5 }, ...extra });
		const mob = base({ damage: [10, 10], kind: 'rat' });
		const hero = base({ damage: [10, 10], isHero: true });
		const ally = base({ damage: [10, 10], isAlly: true, kind: 'rat' });
		// Char.attack 480-488: round(10 * 0.5) - 3 = 2. The `- 3` coming *after* the halving is the
		// part that pins the position: applying it post-armor would give (10-3) * 0.5 = 3.5 -> 4.
		assert.equal(rollDamage(mob, marked({ miniboss: true }), zero), 2);
		assert.equal(rollDamage(mob, marked({ boss: true }), zero), 2);
		// Yog-Dzewa takes a quarter: 10 * 0.25 = 2.5 -> round -> 3, against 0 armor
		assert.equal(rollDamage(mob, marked({ kind: 'yog', boss: true, armor: [0, 0] }), zero), 3);
		// the hero and a converted ally share the boss's own alignment in Java terms? No - they are
		// ALLY, the boss is ENEMY, so `enemy.alignment == alignment` is false and nothing is halved
		assert.equal(rollDamage(hero, marked({ miniboss: true }), zero), 7);
		assert.equal(rollDamage(ally, marked({ miniboss: true }), zero), 7);
		// an unmarked boss, and a marked *ordinary* mob, are both untouched: the damage rule keys
		// on the BOSS/MINIBOSS property, not on the mark alone
		assert.equal(rollDamage(mob, base({ armor: [3, 3], hp: 50, maxHp: 50, miniboss: true }), zero), 7);
		assert.equal(rollDamage(mob, marked(), zero), 7);
	});
	check('the authored MINIBOSS/BOSS flag sets match Java and stay disjoint', () => {
		// Source-level rather than through `monsters.ts`, which needs Pixi's `SpriteSheet` and so
		// cannot load in this harness. Java's own `properties().add(Property.MINIBOSS)` sites at
		// tag v3.3.8, minus the one class this port does not spawn (FungalSentry).
		const mwl = readFileSync(new URL('../src/content/actor-rules.mwl', import.meta.url), 'utf8');
		const flagSet = (flag) => {
			const match = new RegExp(`apply_to:\\s*"${flag}"[^}]*?set:\\s*"([^"\\r\\n]+)"`).exec(mwl);
			assert.ok(match, `no ${flag} flag effect in actor-rules.mwl`);
			return match[1].split(',').map((k) => k.trim()).sort();
		};
		assert.deepEqual(flagSet('miniboss'),
			['crystalGuardian', 'demonSpawner', 'fetidRat', 'gnollSapper', 'gnollTrickster', 'greatCrab', 'newbornElemental', 'pylon', 'rotHeart', 'rotLasher']);
		// Java checks the two properties separately (`BOSS || MINIBOSS` in the stone's duration
		// rule, `!BOSS && !MINIBOSS` in CombinedLethality), so a kind in both would double-apply
		for (const kind of flagSet('miniboss')) assert.ok(!flagSet('boss').includes(kind), `${kind} is both BOSS and MINIBOSS`);
	});
	check('only the floor-roster spawn is champion-eligible, matching Java\'s createMob path', () => {
		// Java calls ChampionEnemy.rollForChampion from Level.createMob() alone - the path drawing
		// from the floor's mob rotation - so every other mob (a quest miniboss, a mimic, a pylon, a
		// summon, an ally) is never championed. This port carries that as the `championEligible`
		// argument, true at exactly one call site.
		const source = readSceneSource();
		const calls = [...source.matchAll(/this\.spawnMonster\([^;]*?\);/g)].map((match) => match[0]);
		const rosterCall = calls.filter((call) => call.includes('roster['));
		assert.equal(rosterCall.length, 1, `expected one rotated-roster spawn, found ${rosterCall.length}`);
		assert.match(rosterCall[0], /undefined,\s*true\);\s*$/, 'the roster spawn must pass championEligible');
	});
	check('the authored UNDEAD/DEMONIC flag sets match Java, and RipperDemon carries both', () => {
		const mwl = readFileSync(new URL('../src/content/actor-rules.mwl', import.meta.url), 'utf8');
		const flagSet = (flag) => {
			const match = new RegExp(`apply_to:\\s*"${flag}"[^}]*?set:\\s*"([^"\\r\\n]+)"`).exec(mwl);
			assert.ok(match, `no ${flag} flag effect in actor-rules.mwl`);
			return match[1].split(',').map((k) => k.trim()).sort();
		};
		// Java's `Property.UNDEAD` declarations at tag v3.3.8 (DwarfKing/Ghoul/Guard/Monk/
		// Necromancer/RipperDemon/Skeleton/Thief/Warlock/Wraith), subclasses folded onto this
		// port's own ids, `DustWraith` inheriting the base wraith's membership the way Java's
		// `extends` does.
		assert.deepEqual(flagSet('undead'),
			['bandit', 'dustWraith', 'ghoul', 'guard', 'king', 'monk', 'necroSkeleton', 'necromancer', 'ripperDemon', 'senior', 'skeleton', 'spectralNecromancer', 'thief', 'warlock', 'wraith']);
		// Java's `Property.DEMONIC` declarations (DemonSpawner/Eye/FetidRat/Goo/Mimic/RipperDemon/
		// Scorpio/Succubus/YogDzewa/YogFist), with CrystalMimic and Acidic inheriting
		//11th matrix: larva joined the MWL set.
		assert.deepEqual(flagSet('demonic'),
			['acidic', 'crystalMimic', 'demonSpawner', 'eye', 'fetidRat', 'goo', 'larva', 'mimic', 'ripperDemon', 'scorpio', 'succubus', 'yog', 'yogFist']);
		// the ripper demon is the one mob Java marks with both, and the union's consumers rely on it
		assert.ok(flagSet('undead').includes('ripperDemon') && flagSet('demonic').includes('ripperDemon'));
	});
	check('Preparation\'s levels, KO table, blink ranges and damage roll match Java exactly', () => {
		const prep = require('./simulation/preparation');
		// AttackLevel's own declarations: turnsReq / baseDmgBonus / damageRolls
		assert.deepEqual(prep.PREPARATION_LEVELS.map((l) => [l.level, l.turnsReq, l.damageBonus, l.damageRolls]),
			[[1, 1, 0.1, 1], [2, 3, 0.2, 1], [3, 5, 0.35, 2], [4, 9, 0.5, 3]]);
		// getLvl walks the levels in reverse, so the boundary turns matter more than the middle
		assert.deepEqual([0, 1, 2, 3, 4, 5, 8, 9, 40].map((t) => prep.preparationLevel(t).level), [1, 1, 1, 2, 2, 3, 3, 4, 4]);
		// KOThresholds[prepLevel][enhanced_lethality rank], verbatim
		assert.deepEqual([1, 2, 3, 4].map((l) => [0, 1, 2, 3].map((r) => prep.preparationKoThreshold(l, r))), [
			[0.03, 0.04, 0.05, 0.06],
			[0.10, 0.13, 0.17, 0.20],
			[0.20, 0.27, 0.33, 0.40],
			[0.50, 0.67, 0.83, 1.0],
		]);
		// canKO is a strict `<` on the HP *fraction*, and a boss/miniboss only dies at a fifth
		const cases = [
			[2, 100, 1, 0, false, 0.03],   // 0.02 < 0.03
			[3, 100, 1, 0, false, 0.03],   // 0.03 is not < 0.03
			[99, 100, 4, 3, false, 1.0],   // 0.99 < 1.0
			[100, 100, 4, 3, false, 1.0],  // exactly at full HP is not <
		];
		for (const [hp, maxHp, level, rank, boss, threshold] of cases) {
			assert.equal(prep.preparationCanKo(hp, maxHp, level, rank, boss), hp / maxHp < threshold, `${hp}/${maxHp} at threshold ${threshold}`);
		}
		// the fifth for bosses: level 4 rank 3 on a boss needs under 0.2 of maximum
		assert.equal(prep.preparationCanKo(19, 100, 4, 3, true), true);
		assert.equal(prep.preparationCanKo(20, 100, 4, 3, true), false);
		// blinkRanges[prepLevel][assassins_reach rank], verbatim
		assert.deepEqual([1, 2, 3, 4].map((l) => [0, 1, 2, 3].map((r) => prep.preparationBlinkDistance(l, r))), [
			[1, 1, 2, 2], [2, 3, 4, 5], [3, 4, 6, 7], [4, 6, 8, 10],
		]);
		// damageRoll: the best of `damageRolls` rolls, plus the level's own percentage, rounded
		const level1 = prep.preparationLevel(1);
		const level4 = prep.preparationLevel(10);
		assert.equal(prep.preparationDamageRoll(level1, () => 10), 11);          // 10 * 1.10
		assert.equal(prep.preparationDamageRoll(level4, () => 10), 15);          // 10 * 1.50, one roll
		let rolls = 0;
		const sequence = [4, 9, 5];
		assert.equal(prep.preparationDamageRoll(level4, () => { rolls++; return sequence[rolls - 1]; }), 14); // max(4,9,5) = 9 -> 13.5 -> 14
		assert.equal(rolls, 3, 'level 4 must roll three times');
		// and reading a level *number* must not be confused with reading turns of invisibility -
		// `rollDamage` holds the number, and passing it to `preparationLevel` shifts every level
		// by one (a real bug caught by the live probe: level 2 rolled level 1's +10%)
		assert.deepEqual([1, 2, 3, 4, 7].map((n) => prep.preparationLevelByNumber(n).level), [1, 2, 3, 4, 4]);
		assert.deepEqual([1, 2, 3, 4].map((n) => prep.preparationLevelByNumber(n).damageBonus), [0.1, 0.2, 0.35, 0.5]);
		assert.deepEqual([1, 3, 5, 9].map((t) => prep.preparationLevel(t).level), [1, 2, 3, 4]);
	});
	// `MissileWeapon.accuracyFactor` = `Weapon.accuracyFactor * adjacentAccFactor`, and
	// `Hero.attackSkill()` folds it into the *stat*: `max(1, round(attackSkill * accuracy * factor))`.
	// `Random.Float(max)` is `Float() * max` (verified against mwg's own `float(min, max)`), so a
	// 1.5 factor on a 10-accuracy attacker must be indistinguishable - draw for draw, and bit for
	// bit in the stream - from an accuracy-15 attacker with no factor. That equivalence is the
	// whole point of `rollHit`'s sixth parameter; a roll-side multiply would not reproduce it.
	check('the ranged accuracy factor scales the accuracy stat exactly as Hero.attackSkill does', () => {
		const defender = base({ buffs: {} });
		const attacker = base({ accuracy: 10 });
		const run = (seed, a, factor) => {
			const generator = Random.push(seed);
			try {
				return { hit: rollHit(a, defender, Random, false, false, factor), rng: generator.getState() };
			} finally { Random.pop(); }
		};
		let flips = 0;
		for (const seed of [1, 2, 3, 7, 42, 99, 1234, 31337]) {
			assert.deepEqual(run(seed, attacker, 1.5), run(seed, base({ accuracy: 15 }), 1),
				`seed ${seed}: +50% accuracy is the 1.5x stat, consuming the same stream`);
			assert.deepEqual(run(seed, attacker, 0.5), run(seed, base({ accuracy: 5 }), 1),
				`seed ${seed}: -50% accuracy is the 0.5x stat, consuming the same stream`);
			// and the factor genuinely changes outcomes, not just the stat object
			if (run(seed, attacker, 1).hit !== run(seed, attacker, 1.5).hit) flips++;
		}
		assert.ok(flips > 0, 'the +50% ranged factor must flip at least one of these rolls to a hit');
		// `Math.max(1, round(...))`: the factor can never drive a live attacker below 1 accuracy
		assert.deepEqual(run(5, base({ accuracy: 1 }), 0.5), run(5, base({ accuracy: 1 }), 1),
			'a factor that would round accuracy below 1 is floored back to 1, as Hero.attackSkill does');
	});
	check('Stone converts dodge chance to damage reduction: ceil(damage x hitChance), clamped [0.25, 1]', () => {
		// accuracy 10 vs evasion 5: 1 - (5/10)/2 = 0.75 -> (1 + 3x0.75)/4 = 0.8125
		assert.equal(stoneGlyphReduction(10, 5, 1), 0.8125);
		// evasion above accuracy: (10/20)/2 = 0.25 -> (1 + 0.75)/4 = 0.4375
		assert.equal(stoneGlyphReduction(10, 20, 1), 0.4375);
		// zero evasion dodges nothing: full damage
		assert.equal(stoneGlyphReduction(10, 0, 1), 1);
		// the proc multiplier scales evasion first: 5x2 = 10 meets 10 -> 0.5 -> 0.625
		assert.equal(stoneGlyphReduction(10, 5, 2), 0.625);
		// a zero accuracy never divides: full damage
		assert.equal(stoneGlyphReduction(0, 5, 1), 1);
		// the clamp holds at both ends over a wide sweep
		for (const [acc, eva, multi] of [[10, 5, 1], [10, 20, 1], [30, 8, 1.175], [12, 40, 2], [100, 1, 1], [1, 100, 1]]) {
			const factor = stoneGlyphReduction(acc, eva, multi);
			assert.ok(factor >= 0.25 && factor <= 1, "acc " + acc + " eva " + eva + " multi " + multi + ": " + factor + " inside [0.25, 1]");
		}
	});
	check('YogFist immunities match Java: rotting/ooze, burning/burning, rusted/bleeding+poison, bright/none', () => {
		// YogFist.java (tag v3.3.8): ACIDIC gives rotting ooze, FIERY gives burning its
		// burning refusal, INORGANIC gives rusted bleeding+poison, and bright declares no
		// immunities at all (its ELECTRIC property only halves lightning damage). An earlier
		// pass carried a bright/frost row that Java has nowhere.
		const fist = (yogFistType) => ({ kind: 'yogFist', yogFistType, buffs: {} });
		const refused = (type, id) => {
			const c = fist(type);
			facade.addBuff(c, id);
			return c.buffs[id] === undefined;
		};
		assert.ok(refused('rotting', 'ooze'), 'rotting refuses ooze');
		assert.ok(refused('burning', 'burning'), 'burning refuses burning');
		assert.ok(refused('rusted', 'bleeding'), 'rusted refuses bleeding');
		assert.ok(refused('rusted', 'poison'), 'rusted refuses poison');
		const bright = fist('bright');
		facade.addBuff(bright, 'frost');
		assert.equal(bright.buffs.frost, facade.BUFF_DURATION.frost, 'bright accepts frost');
		// the zap riders: Ooze 20 and Daze 5 are the table's own; the soiled zap passes Roots 3 explicitly (YogFist.java 352), the table default is Roots.DURATION = 5
		assert.equal(facade.BUFF_DURATION.roots, 5, 'Roots.DURATION is the table default (the soiled zap passes its own 3)');
		assert.equal(facade.BUFF_DURATION.ooze, 20, 'rotting contact oozes for 20');
		assert.equal(facade.BUFF_DURATION.daze, 5, 'bright zap dazes for 5');
		// structural pins on the scene half, which this harness cannot execute: the
		// cooldown gate/decrement/increment, the rotting conversion shared by both damage
		// paths, and the bright-only death daze (dark only detaches Light, unmodeled).
		const scene = readSceneSource();
		assert.ok(scene.includes('fistZapCd ?? 0) > 0) return false'), 'cooling elemental fists step closer');
		assert.ok(scene.includes("monster.buffs['paralysis'] === undefined && (monster.fistZapCd ?? 0) > 0"),
			'cooldown ticks down on unparalysed fist turns');
		assert.ok(scene.includes('fistZapCd: creature.fistZapCd') && scene.includes('fistZapCd: saved.fistZapCd'),
			'cooldown persists through save/restore');
		assert.ok(scene.includes('this.rottingBleedConvert(c, damage, false)'),
			'blast seam converts rotting hits like attack() does');
		assert.ok(!scene.includes("case 'burning': addBuff(defender, 'burning')"),
			'no invented burning contact rider');
		assert.ok(scene.includes("creature.yogFistType === 'bright' && !buffBlocked(this.hero, 'daze')"),
			'death daze is bright-only and honors the shared immunity gate');
	});
	check('DM300 halves its eight resisted buff durations (T63/R001)', () => {
		// `Char.resist()` (Char.java 1306-1326, tag `v3.3.8`) halves each matching class's
		// buff duration; DM300.java 676-683 is the one v3.3.8 mob with buff-class
		// resistances. The clause rides the shared resistedBuffDuration boundary.
		const psu = readFileSync(new URL('../src/scenes/dungeon/panelsSingleUse.ts', import.meta.url), 'utf8');
		assert.ok(psu.includes("creature.kind === 'dm300' && DM300_RESISTED_BUFFS.has(effect)"),
			'the DM300 duration clause is installed in the buff-duration modifier');
		assert.ok(psu.includes("'terror', 'charm', 'vertigo', 'cripple', 'chill', 'frost', 'roots', 'slow'"),
			'all eight of DM300.java 676-683 resisted classes are listed');
	});
	
	check("Cudgel's 1.4 accuracy is the class's weapon row, applied per swing (R160)", () => {
		// `Cudgel.ACC = 1.40` (Cudgel.java, tag v3.3.8) is a weapon factor applied in
		// `Hero.attackSkill()` - a Cleric wielding anything else attacks at unmodified
		// skill. Since R160 the cudgel is a first-class weapon: its `weaponCombatRules`
		// row carries 1.4, the swing path's shared `weaponCombat(...).accuracy` factor
		// applies it (`weaponSpellsGear`), and the old `syncHeroFromStats` hard-code is
		// gone - or a cudgel swing would pay the factor twice.
		const scene = readSceneSource();
		const rules = readFileSync(new URL('../src/content/item-rules.mwl', import.meta.url), 'utf8');
		const gear = readFileSync(new URL('../src/scenes/dungeon/hero/weaponSpellsGear.ts', import.meta.url), 'utf8');
		assert.ok(!scene.includes("? 1.4 : 1"), 'no hard-coded cleric accuracy stand-in remains');
		assert.ok(rules.includes('weapon: "cudgel", maxFormula: "4*(tier+1)+level*(tier+1)", accuracy: 1.4'),
			'the cudgel weaponCombatRules row carries the real ACC');
		assert.ok(gear.includes('acc *= weaponCombat(this.weaponMeleeKey(), this.weaponTier, 0).accuracy'),
			'the swing path applies the class accuracy factor');
	});
	check('ShockElemental arcs round(dmg*0.4) with no armor, keeping the defender off dry ground', () => {
		// `ShockElemental.meleeProc` (Elemental.java, tag v3.3.8): `Shocking.arc` gathers
		// the chars around the melee target, then `ch.damage(round(damage*0.4))` per hit -
		// `Char.damage` never rolls armor, so the arc pierces. A dry-land defender is
		// removed from the set; standing water keeps them in.
		const { planShockElementalArc } = require('./simulation/shockArc');
		const creatures = [
			{ id: 'shock', x: 0, y: 0, hp: 30 },
			{ id: 'defender', x: 1, y: 0, hp: 30 },
			{ id: 'nearby', x: 2, y: 0, hp: 30 },
		];
		const distanceMap = (origin) => {
			const width = 5;
			const map = new Array(25).fill(-1);
			for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++)
				map[y * width + x] = Math.abs(x - origin.x) + Math.abs(y - origin.y);
			return map;
		};
		const dry = planShockElementalArc('shock', creatures[1], 10, creatures,
			distanceMap, (x, y) => y * 5 + x, () => false, () => false);
		assert.equal(dry.damage, 4, 'round(10*0.4)');
		assert.deepEqual(dry.targetIds, ['nearby'], 'a dry defender takes no arc hit themselves');
		const wet = planShockElementalArc('shock', creatures[1], 10, creatures,
			distanceMap, (x, y) => y * 5 + x, () => false, () => true);
		assert.ok(wet.targetIds.includes('defender'), 'standing water keeps the defender in the arc');
		assert.equal(wet.damage, 4);
		const scene = readSceneSource();
		assert.ok(scene.includes('this.applyBlastDamage(target,'),
			'the scene lands arc hits through the armor-piercing blast seam');
		//2026-09-22: the call now halves per target for ELECTRIC holders
		//(`Char.Property.ELECTRIC`, tag `v3.3.8`) instead of passing raw damage.
		assert.ok(scene.includes("runOnHitDamage({ rule: 'shockArc', arcDamage: arc.damage,"),
			'ELECTRIC holders take the Math.round half of the shock arc');
	});
	check('Grim execute halves against statues and bosses (BOSS resists Grim); Lucky pays consumables-or-gold only', () => {
		// `Grim.proc()` returns early only when the defender `isImmune(Grim.class)` (`Grim.java`, tag `v3.3.8`); `Char.Property.BOSS`
		// lists `Grim` in its RESISTANCES (`Property(resistances, immunities)`, `Char.java:1364`), so a boss takes the execute at half:
		// `round(HP*resist(Grim.class))` (`Char.damage()`), like `Statue`'s own resistance (`Statue.java`, inherited by `ArmoredStatue`).
		// `Lucky.genLoot()` is `RingOfWealth.genConsumableDrop(-5)` (`Lucky.java`/
		// `RingOfWealth.java`): 80% low (half-gold/stone/potion/scroll) + 20% mid, 0% high -
		// consumables and gold only, never equipment. Keep these source-level pins beside
		// the pure combat checks because the scene owns the actual HP writes and heap spawns.
		const scene = readSceneSource();
		assert.ok(scene.includes("this.unstableDelegated === 'grim') && defender.hp > 0 && defender.rageShield === undefined && !defender.magicImmune) {"),
			'grim execute no longer refuses bosses (BOSS resists, does not resist-immune)');
		assert.ok(scene.includes("|| defender.boss === true;"), 'a boss halves the execute');
		assert.ok(scene.includes("Math.round(defender.hp * 0.5)"),
			'grim execute halves against statues (Grim resistance)');
		assert.ok(!scene.includes("['potion', 'scroll', 'stone', 'potion', 'armor']"),
			'lucky never drops armor (genConsumableDrop has no equipment tier at -5)');
		assert.ok(scene.includes('runDrawFloat(1) < 0.8'),
			'lucky keeps the 80/20 low/mid tier split');
		assert.ok(scene.includes("runPickElement(['gold', 'stone', 'potion', 'scroll']"),
			'lucky low tier is half-gold/stone/potion/scroll');
		assert.ok(scene.includes("luckyKind('bomb')") && scene.includes("luckyKind('honeypot')"),
			'lucky mid tier reaches bomb and honeypot, never equipment');
		assert.ok(scene.includes('Math.floor(full / 2)'),
			'lucky gold is halved at the low tier');
	});
	check('FireElemental reignites at 4 and Acidic oozes adjacent attackers', () => {
		// `FireElemental.rangedProc()` reignites Burning with an explicit 4f, not the
		// table-default 8 (`Elemental.java`, tag `v3.3.8`); `Acidic.defenseProc()`
		// (`Acidic.java`) oozes adjacent (Chebyshev-1) attackers. Keep these
		// source-level pins beside the pure combat checks because the scene and
		// the mob-hit seam own the actual buff writes.
		const scene = readSceneSource();
		assert.ok(scene.includes("reigniteBuff(target, 'burning', 4)"),
			'fire elemental ranged reignite is the explicit 4');
		const mobOnHit = readFileSync(new URL('../src/scenes/mobOnHit.ts', import.meta.url), 'utf8');
		assert.ok(mobOnHit.includes("defender.kind === 'acidic'") && mobOnHit.includes('Roguelike.chebyshevDistance(defender, attacker) === 1'),
			'acidic oozes adjacent attackers on the defender seam');
	});
	check('GrimTrap mixes half max with half current HP, and the stock-bomb blast is 4+d..12+3d with no falloff', () => {
		// round(HT/2 + HP/2): full-health 100 -> 100 (hero-capped to 90 at the call site)
		assert.equal(grimTrapDamage(100, 100), 100);
		// hurt target: round(60/2 + 20/2) = 40, not the old quarter-max mix (25)
		assert.equal(grimTrapDamage(20, 60), 40);
		assert.equal(grimTrapDamage(0, 60), 30);
		// Bomb.explode bounds, depth 1 and 20
		assert.deepEqual(explosiveTrapBounds(1), [5, 15]);
		assert.deepEqual(explosiveTrapBounds(20), [24, 72]);
	});
	check('Burning chars ignite flammable ground at Fire volume 4', () => {
		// `Burning.act()`'s ground-ignition tail (`actors/buffs/Burning.java`, tag
		// `v3.3.8`): a flammable cell with zero fire volume seeds `Fire` at volume 4,
		// even on the tick the buff detaches - so both tick sites gate on their
		// pre-tick flag, not the current buff map. Keep these source-level pins beside
		// the pure combat checks because the scene owns the actual blob writes.
		const heroTurn = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.ok(heroTurn.includes("if (burning && (this.isFireFlammableTerrain(this.hero.x, this.hero.y)"),
			'hero ignition gates on the pre-tick burning flag and the flammable predicate');
		assert.ok(heroTurn.includes('this.fire.volumeAt(this.hero.x, this.hero.y) === 0'),
			'hero ignition requires zero existing fire volume');
		assert.ok(heroTurn.includes('this.fire.seed(this.hero.x, this.hero.y, 4)'),
			'hero ignition seeds Fire at volume 4');
		const mobTurn = readFileSync(new URL('../src/scenes/dungeon/actorTurnsHazards.ts', import.meta.url), 'utf8');
		assert.ok(mobTurn.includes("if (monsterWasBurning && (this.isFireFlammableTerrain(monster.x, monster.y)"),
			'monster ignition gates on the pre-tick burning flag and the flammable predicate');
		assert.ok(mobTurn.includes('this.fire.volumeAt(monster.x, monster.y) === 0'),
			'monster ignition requires zero existing fire volume');
		assert.ok(mobTurn.includes('this.fire.seed(monster.x, monster.y, 4)'),
			'monster ignition seeds Fire at volume 4');
	});

	check('fireWandShot tells creatures from cells without the in operator', () => {
		//Creature flag fields are sparse (the hero carries `isHero: true`, ordinary
		//monsters omit every false-valued flag), so `'isHero' in target` is false for
		//every mob and every zap aimed at one would fizzle with an empty victim list.
		//A `Step` is only `{x, y}`; a creature always carries numeric HP.
		const aiming = readFileSync(new URL('../src/scenes/dungeon/turnLoopAiming.ts', import.meta.url), 'utf8');
		assert.ok(aiming.includes("typeof (target as Creature).hp === 'number'"),
			'the zap target discriminant reads numeric HP, not flag presence');
		assert.ok(!aiming.includes("'isHero' in target ? target"),
			'no presence check on sparse flag fields remains in the zap path');
	});
}
