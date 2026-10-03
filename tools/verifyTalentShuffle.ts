import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distributeRandomTalentPoints } from '../src/simulation/talentShuffle';

type Talent = { id: string; maxRank: number };
const talents: Talent[] = [
	{ id: 'first', maxRank: 1 },
	{ id: 'second', maxRank: 2 },
	{ id: 'third', maxRank: 1 },
];

function shuffled(sequence: number[], startingRanks: Record<string, number>, points: number, onlyOne: boolean) {
	const ranks = { ...startingRanks };
	let draws = 0;
	let upgrades = 0;
	const spent = distributeRandomTalentPoints(
		talents,
		points,
		(talent) => ranks[talent.id] ?? 0,
		(items) => items[sequence[draws++]!] ?? null,
		(talent) => {
			ranks[talent.id] = (ranks[talent.id] ?? 0) + 1;
			upgrades++;
			return true;
		},
		onlyOne,
	);
	return { ranks, draws, upgrades, spent };
}

const all = shuffled([0, 1, 1], { first: 1, second: 0, third: 0 }, 2, false);
assert.equal(all.spent, 2, 'all mode must spend every available point');
assert.deepEqual(all.ranks, { first: 1, second: 2, third: 0 });
assert.equal(all.draws, 3, 'selection keeps maxed talents in the random pool and skips them');

const one = shuffled([1, 0], { first: 0, second: 0 }, 3, true);
assert.equal(one.spent, 1, 'one mode spends only one point');
assert.equal(one.draws, 1);

let impossibleDraws = 0;
const maxed = distributeRandomTalentPoints(
	talents,
	1,
	(talent) => talent.maxRank,
	() => { impossibleDraws++; return talents[0]!; },
	() => true,
	false,
);
assert.equal(maxed, 0, 'inconsistent open points with every talent maxed terminate safely');
assert.equal(impossibleDraws, 0);

const pane = readFileSync('src/ui/talentPane.ts', 'utf8');
const scene = readFileSync('src/scenes/dungeon/panelsSingleUse.ts', 'utf8');
assert.match(pane, /cut\(runState\.sprites\.uiIconsSpd338, 240, 32, 15, 12\)/, 'tier panes use the Java shuffle icon');
for (const key of ['random_title', 'random_sure', 'random_yes', 'random_one', 'random_no']) {
	assert.ok(scene.includes(`ui.talentspane.${key}`), `shuffle chooser uses translated ${key}`);
}

console.log('talent shuffle verification passed (all, one, maxed-safety, Java icon, and translated choices)');
