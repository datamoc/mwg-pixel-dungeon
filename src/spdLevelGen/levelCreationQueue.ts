import { Cat, randomCategory, setGeneratorDepth } from '../items/generator';
import { SpdRandom } from '../spdRng';

/** Run-scoped `Dungeon.LimitedDrops` fields read by `Level.create()` while it builds `itemsToSpawn`. */
export interface LevelCreationDropState {
	strengthPotions: number;
	upgradeScrolls: number;
	arcaneStyli: number;
	enchantmentStoneDropped: boolean;
	intuitionStoneDropped: boolean;
	trinketCatalystDropped: boolean;
}

export function freshLevelCreationDropState(): LevelCreationDropState {
	return {
		strengthPotions: 0,
		upgradeScrolls: 0,
		arcaneStyli: 0,
		enchantmentStoneDropped: false,
		intuitionStoneDropped: false,
		trinketCatalystDropped: false,
	};
}

/**
 * `Level.create()`'s leading item queue (`levels/Level.java`, tag `v3.3.8`) and its run gates
 * (`Dungeon.java:posNeeded`, `souNeeded`, `asNeeded`, `enchStoneNeeded`, `intStoneNeeded`,
 * `trinketCataNeeded`, same tag). This runs on the current floor stream before
 * `rollLevelFeeling()` and room painting, and mutates the same LimitedDrops counts that the Java
 * run carries between floors. Boss levels skip this block.
 */
export function queueLevelCreationItems(depth: number, bossLevel: boolean, noScrolls: boolean, state: LevelCreationDropState): string[] {
	if (bossLevel) return [];
	setGeneratorDepth(depth);
	const queue = ['food'];
	// Java keeps the concrete Food subclass selected by Generator.random(FOOD). This port's live
	// inventory has one generic Food payload, so retain the deck/RNG draw but collapse that queued
	// subclass to `food` for room matching and eventual placement.
	randomCategory(Cat.FOOD);

	const floorThisSet = depth % 5;
	const strengthLeft = 2 - (state.strengthPotions - Math.floor(depth / 5) * 2);
	let strengthTargetLeft = 2 - Math.floor(floorThisSet / 2);
	if (strengthLeft > 0 && floorThisSet % 2 === 1 && SpdRandom.int(2) === 0) strengthTargetLeft--;
	if (strengthLeft > 0 && strengthTargetLeft < strengthLeft) {
		state.strengthPotions++;
		queue.push('PotionOfStrength');
	}

	const upgradesLeft = 3 - (state.upgradeScrolls - Math.floor(depth / 5) * 3);
	if (upgradesLeft > 0 && SpdRandom.int(5 - floorThisSet) < upgradesLeft) {
		state.upgradeScrolls++;
		// Java increments LimitedDrops.UPGRADE_SCROLLS before NO_SCROLLS suppresses every second item.
		if (!noScrolls || state.upgradeScrolls % 2 !== 0) queue.push('ScrollOfUpgrade');
	}

	const styliLeft = 1 - (state.arcaneStyli - Math.floor(depth / 5));
	if (styliLeft > 0 && SpdRandom.int(5 - floorThisSet) < styliLeft) {
		state.arcaneStyli++;
		queue.push('Stylus');
	}

	if (!state.enchantmentStoneDropped) {
		const region = 1 + Math.floor(depth / 5);
		if (region > 1) {
			let floorsVisited = depth - 5;
			if (floorsVisited > 4) floorsVisited--;
			if (SpdRandom.int(9 - floorsVisited) === 0) {
				state.enchantmentStoneDropped = true;
				queue.push('StoneOfEnchantment');
			}
		}
	}

	if (depth < 5 && !state.intuitionStoneDropped && SpdRandom.int(4 - depth) === 0) {
		state.intuitionStoneDropped = true;
		queue.push('StoneOfIntuition');
	}
	if (depth < 5 && !state.trinketCatalystDropped && SpdRandom.int(4 - depth) === 0) {
		state.trinketCatalystDropped = true;
		queue.push('TrinketCatalyst');
	}
	return queue;
}
