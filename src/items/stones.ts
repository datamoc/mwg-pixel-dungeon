import { Random, Roguelike, type Actors } from 'mwg';
import { addBuff, BUFF_DURATION, reigniteBuff, type Creature, type Step } from '../combat';
import { Char, NEIGHBOURS8 } from '../simulation/charState';
import { t } from '../i18n';
import { mwlItemEffectValue } from '../mwlContent';

export interface StonePickerEntry {
	id: string;
	instanceId?: string;
	quantity: number;
	identified?: boolean;
	level?: number;
	affix?: string;
	cursed?: boolean;
	cursedKnown?: boolean;
	/** Picker-row name / item-sheet frame for an equipped slot that is not a bag entry (`ItemPickerEntry`). */
	label?: string;
	frame?: number;
}

export interface StoneContext {
	readonly bag: Actors.Inventory;
	readonly hero: Creature;
	/**
	 * Arms the Cleric recall tracker for a just-used runestone class
	 * (`Talent.onRunestoneUsed()`'s Cleric half, tag `v3.3.8`) - the scene
	 * implementation no-ops unless the hero is a Cleric with the talent.
	 */
	readonly armRecallInscription: (sourceClass: string) => void;
	readonly level: { width: number; height: number; passable(x: number, y: number): boolean };
	readonly creatureAt: (x: number, y: number) => Creature | null;
	readonly nearestVisibleEnemy: (range: number) => Creature | null;
	readonly isChasmCell: (x: number, y: number) => boolean;
	readonly spawnSheep: (at: Step) => void;
	readonly beginAiming: (options: {
		range: number;
		shape?: { kind: 'burst'; radius: number };
		validate?: (cell: Step) => boolean;
		onConfirm: (cell: Step) => void;
	}) => void;
	/** `WndAugment` for one item; `target` names which of the Huntress's three augmentable items was picked (absent for the other classes' combined list). */
	readonly openAugmentChoice: (target?: 'bow' | 'weapon' | 'armor') => void;
	/** The Huntress's augmentable items (spirit bow, wielded melee weapon, worn armor) for the picker; `null` for every other class. */
	readonly huntressAugmentEntries: () => StonePickerEntry[] | null;
	readonly moveHero: (target: Step) => void;
	readonly playTeleportAppear: (from: Step, to: Step, entity: Creature) => void;
	readonly revealClairvoyance: (center: Step, distance: number) => void;
	readonly creatures: Creature[];
	readonly depth: number;
	readonly wandCharges: { refund(amount: number): void };
	/** A damage that reaches `Char.damage()` after this item's own source/target formula. */
	readonly applyCharacterDamage: (target: Creature, amount: number, pierceArmor: boolean) => boolean;
	readonly isFlammableTerrain: (x: number, y: number) => boolean;
	readonly burnFlammableTerrain: (x: number, y: number) => void;
	readonly explodeGroundItem: (x: number, y: number) => void;
	readonly openItemPicker: (title: string, items: StonePickerEntry[], onPick: (entry: StonePickerEntry) => void) => void;
	readonly rollAffix: (kind: 'weapon' | 'armor') => string | undefined;
	readonly curseOf: (affix: string) => string | undefined;
	readonly identify: (item: StonePickerEntry) => void;
	readonly potionKinds: string[];
	readonly scrollKinds: string[];
	readonly ringKinds: string[];
	get intuitionTracker(): boolean;
	set intuitionTracker(value: boolean);
	say(line: string, level?: 'info' | 'positive' | 'negative' | 'warning'): void;
}

const stoneValue = (effect: string): number => mwlItemEffectValue('runestones', effect);

/** `PathFinder.buildDistanceMap(center, explodable, radius)` with Java's 8-neighbour order.
 * The compact port's equivalent explodable predicate is `passable || flammable`. */
function blastCells(scene: StoneContext, center: Step, radius: number): Set<number> {
	const cells = new Set<number>();
	const queue: Step[] = [center];
	const distance = new Map<number, number>();
	const start = center.y * scene.level.width + center.x;
	distance.set(start, 0);
	while (queue.length > 0) {
		const current = queue.shift()!;
		const currentCell = current.y * scene.level.width + current.x;
		const currentDistance = distance.get(currentCell)!;
		cells.add(currentCell);
		if (currentDistance >= radius) continue;
		for (const [dx, dy] of NEIGHBOURS8) {
			const next = { x: current.x + dx, y: current.y + dy };
			if (next.x < 0 || next.y < 0 || next.x >= scene.level.width || next.y >= scene.level.height) continue;
			const nextCell = next.y * scene.level.width + next.x;
			if (distance.has(nextCell) || (!scene.level.passable(next.x, next.y) && !scene.isFlammableTerrain(next.x, next.y))) continue;
			distance.set(nextCell, currentDistance + 1);
			queue.push(next);
		}
	}
	return cells;
}

/** StoneOfFlock.activate(): fill the hero-centred radius used by this port's no-picker path. */
/**
 * `RecallInscription.onCast()`'s runestone half (`RecallInscription.java`, tag
 * `v3.3.8`): a fresh instance of the tracked class activates without being consumed
 * (`Reflection.newInstance`, anonymized). The caller supplies the free context - a
 * bag that drops the recalled stone's own consume and a no-op `armRecallInscription`
 * (the re-cast reports no class back) - so every path below runs untouched.
 * Returns false for a class this port has no stone for - paired with RECALLABLE_STONES in scrollEffects.ts, extend both. (Exotics can never be tracked,
 * but the cost table names them, so the dispatch stays total).
 */
export function recastStone(scene: StoneContext, stoneClass: string): boolean {
	switch (stoneClass) {
		case 'StoneOfFlock': useStoneOfFlock(scene); return true;
		case 'StoneOfAggression': useStoneOfAggression(scene); return true;
		case 'StoneOfAugmentation': useStoneOfAugmentation(scene); return true;
		case 'StoneOfFear': useStoneOfFear(scene); return true;
		case 'StoneOfDeepSleep': useStoneOfDeepSleep(scene); return true;
		case 'StoneOfBlink': useStoneOfBlink(scene); return true;
		case 'StoneOfClairvoyance': useStoneOfClairvoyance(scene); return true;
		case 'StoneOfShock': useStoneOfShock(scene); return true;
		case 'StoneOfBlast': useStoneOfBlast(scene); return true;
		case 'StoneOfEnchantment': useStoneOfEnchantment(scene); return true;
		case 'StoneOfDetectMagic': useStoneOfDetectMagic(scene); return true;
		case 'StoneOfIntuition': useStoneOfIntuition(scene); return true;
		default: return false;
	}
}

export function useStoneOfFlock(scene: StoneContext, instanceId?: string): void {
	scene.bag.remove('stoneOfFlock', 1, instanceId);
	scene.armRecallInscription('StoneOfFlock');
	let count = 0;
	const radius = stoneValue('flockRadius');
	for (let y = Math.max(0, scene.hero.y - radius); y <= Math.min(scene.level.height - 1, scene.hero.y + radius); y++) {
		for (let x = Math.max(0, scene.hero.x - radius); x <= Math.min(scene.level.width - 1, scene.hero.x + radius); x++) {
			const at = { x, y };
			if (Roguelike.chebyshevDistance(scene.hero, at) > radius || !scene.level.passable(x, y)
				|| scene.isChasmCell(x, y) || scene.creatureAt(x, y)) continue;
			scene.spawnSheep(at);
			count++;
		}
	}
	scene.say(t('port.log.stoneflock', { count }), 'positive');
}

/**
 * `Runestone.onThrow()`/`StoneOfAggression.activate(cell)` (tag `v3.3.8`): select a map cell,
 * consume the stone on confirmation, then `Buff.prolong()` Aggression on whichever character
 * occupies that cell. Java has no hostility/visibility filter here; only BOSS/MINIBOSS targets
 * use the quarter-duration. `Buff.prolong()` postpones to at least that duration, so use the
 * max-preserving buff seam rather than resetting a longer active mark. The localized log lines
 * below keep empty/occupied throws observable in this UI, where Java uses only cell specks and
 * the READ sample.
 */
export function useStoneOfAggression(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		onConfirm: (cell) => {
			scene.bag.remove('stoneOfAggression', 1, instanceId);
			scene.armRecallInscription('StoneOfAggression');
			const target = scene.creatureAt(cell.x, cell.y);
			if (!target) {
				scene.say(t('port.log.stonewasted'), 'negative');
				return;
			}
			const duration = target.boss === true || target.miniboss === true
				? stoneValue('aggressionBossDuration')
				: undefined;
			const requested = duration ?? BUFF_DURATION.aggression;
			//`Buff.prolong()` delegates to Actor.postpone(), so a fresh mark is applied only
			//when its requested end time exceeds the active one; never shorten a longer mark.
			if ((target.buffs.aggression ?? 0) < requested) addBuff(target, 'aggression', duration);
			scene.say(t('port.log.stoneaggression', { target: target.name }), 'positive');
		},
	});
}

/**
 * StoneOfAugmentation: `InventoryStone.execute` asks for the item first (`usableOnItem` = `ScrollOfEnchantment.enchantable`), then
 * `onItemSelected` opens `WndAugment` for it. The port's other classes keep one combined list over the wielded weapon and worn
 * armor; a Huntress has three augmentable items (her `SpiritBow` is a `Weapon` of its own, plus the melee weapon and armor), so she
 * gets the real picker first. The stone is spent when an item is chosen, so cancelling the picker costs nothing (Java's
 * `InventoryStone` detaches only in the apply step).
 */
export function useStoneOfAugmentation(scene: StoneContext, instanceId?: string): void {
	const entries = scene.huntressAugmentEntries();
	if (entries) {
		scene.openItemPicker(t('items.stones.stoneofaugmentation.inv_title'), entries, (pick) => {
			//The entries are always [spirit bow, melee weapon, armor], in that order.
			const index = entries.findIndex((entry) => entry.id === pick.id && (entry.instanceId ?? undefined) === (pick.instanceId ?? undefined));
			const target = (['bow', 'weapon', 'armor'] as const)[Math.max(0, index)];
			scene.bag.remove('stoneOfAugmentation', 1, instanceId);
			scene.armRecallInscription('StoneOfAugmentation');
			scene.openAugmentChoice(target);
		});
		return;
	}
	scene.bag.remove('stoneOfAugmentation', 1, instanceId);
	scene.armRecallInscription('StoneOfAugmentation');
	scene.openAugmentChoice();
}

/** StoneOfFear.activate(): aim at one hostile creature and apply Terror on confirmation. */
export function useStoneOfFear(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		onConfirm: (target) => {
			const hit = scene.creatureAt(target.x, target.y);
			scene.armRecallInscription('StoneOfFear');
			if (hit && !Char.isHero(hit) && !Char.isNPC(hit) && hit.hp > 0) {
				scene.bag.remove('stoneOfFear', 1, instanceId);
				addBuff(hit, 'terror');
				scene.say(t('port.log.stonefear', { target: hit.name }), 'positive');
			} else scene.say(t('port.log.stonewasted'), 'negative');
		},
	});
}

/** StoneOfDeepSleep.activate(): aim at one hostile creature and put it to sleep. */
export function useStoneOfDeepSleep(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		onConfirm: (target) => {
			const hit = scene.creatureAt(target.x, target.y);
			scene.armRecallInscription('StoneOfDeepSleep');
			if (hit && !Char.isHero(hit) && !Char.isNPC(hit) && hit.hp > 0) {
				scene.bag.remove('stoneOfDeepSleep', 1, instanceId);
				hit.sleeping = true;
				scene.say(t('port.log.stonesleep', { target: hit.name }), 'positive');
			} else scene.say(t('port.log.stonewasted'), 'negative');
		},
	});
}

/** StoneOfBlink.activate(): aim at a free cell and move the hero there. */
export function useStoneOfBlink(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		validate: (cell) => scene.level.passable(cell.x, cell.y) && !scene.creatureAt(cell.x, cell.y),
		onConfirm: (target) => {
			scene.bag.remove('stoneOfBlink', 1, instanceId);
			scene.armRecallInscription('StoneOfBlink');
			delete scene.hero.buffs['roots'];
			const blinkFrom = { x: scene.hero.x, y: scene.hero.y };
			scene.moveHero(target);
			scene.playTeleportAppear(blinkFrom, target, scene.hero);
			scene.say(t('items.scrolls.scrollofteleportation.tele'), 'positive');
		},
	});
}

/** StoneOfClairvoyance.activate(): reveal the aimed cell's local map and secrets. */
export function useStoneOfClairvoyance(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		onConfirm: (center) => {
			scene.bag.remove('stoneOfClairvoyance', 1, instanceId);
			scene.armRecallInscription('StoneOfClairvoyance');
		scene.revealClairvoyance(center, stoneValue('clairvoyanceDistance'));
		scene.say(t('port.log.stoneclairvoyance'), 'positive');
	},
	});
}

/** StoneOfShock.activate(): paralyze nearby creatures and refund one charge per hit. */
export function useStoneOfShock(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		shape: { kind: 'burst', radius: stoneValue('shockBurstRadius') },
		onConfirm: (center) => {
			scene.bag.remove('stoneOfShock', 1, instanceId);
			scene.armRecallInscription('StoneOfShock');
			let hits = 0;
			for (const creature of scene.creatures) {
				//`StoneOfShock.activate()` (`StoneOfShock.java`, tag `v3.3.8`) prolongs
				//`Paralysis` 1 on every `Actor.findChar` in the burst - including the
				//hero, with no exclusion. The old branch dealt the table-default 3
				//and skipped the hero outright. NPCs stay excluded by this port's
				//standing area-effect convention (same as every other blast here).
				if (Char.isNPC(creature) || Roguelike.chebyshevDistance(center, creature) > stoneValue('shockBurstRadius')) continue;
				reigniteBuff(creature, 'paralysis', 1);
				hits++;
			}
			if (hits > 0) {
				scene.wandCharges.refund(stoneValue('shockBaseRefund') + hits);
				scene.say(t('port.log.stoneshock', { count: hits }), 'positive');
			} else scene.say(t('port.log.stonewasted'), 'negative');
		},
	});
}

/** StoneOfBlast.activate(): apply the conjured-bomb blast to every nearby creature. */
export function useStoneOfBlast(scene: StoneContext, instanceId?: string): void {
	scene.beginAiming({
		range: stoneValue('targetRange'),
		shape: { kind: 'burst', radius: stoneValue('blastRadius') },
		onConfirm: (center) => {
			scene.bag.remove('stoneOfBlast', 1, instanceId);
			scene.armRecallInscription('StoneOfBlast');
			const radius = stoneValue('blastRadius');
			const affected = blastCells(scene, center, radius);
			// `StoneOfBlast` creates a destructive `ConjuredBomb`; Java destroys
			// every flammable cell in the affected path before applying damage.
			for (const cell of affected) {
				const x = cell % scene.level.width;
				const y = Math.floor(cell / scene.level.width);
				if (scene.isFlammableTerrain(x, y)) scene.burnFlammableTerrain(x, y);
				scene.explodeGroundItem(x, y);
			}
			let hits = 0;
			for (const creature of [...scene.creatures]) {
				const cell = creature.y * scene.level.width + creature.x;
				if (Char.isNPC(creature) || creature.hp <= 0 || !affected.has(cell)) continue;
				let damage = Math.max(0, Random.normalRange(
					stoneValue('blastMinBase') + stoneValue('blastMinPerDepth') * scene.depth,
					stoneValue('blastMaxBase') + stoneValue('blastMaxPerDepth') * scene.depth,
				));
				if (Char.isHero(creature)) {
					scene.applyCharacterDamage(creature, damage, true);
				} else {
					scene.applyCharacterDamage(creature, damage, false);
				}
				hits++;
			}
			scene.say(t('port.log.stoneblast', { count: hits }), hits > 0 ? 'positive' : 'negative');
		},
	});
}

/** StoneOfEnchantment.onItemSelected(): pick bag gear and apply a good affix. */
export function useStoneOfEnchantment(scene: StoneContext, instanceId?: string): void {
	const candidates = scene.bag.items.filter((item) => item.quantity > 0
		&& (item.id === 'weaponReward' || item.id === 'armorReward')) as StonePickerEntry[];
	if (candidates.length === 0) {
		scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
		return;
	}
	scene.openItemPicker(t('items.stones.stoneofenchantment.inv_title'), candidates, (pick) => {
		const live = scene.bag.items.find((item) => item.quantity > 0 && item.id === pick.id
			&& (item.instanceId ?? undefined) === (pick.instanceId ?? undefined)
			&& (item.id === 'weaponReward' || item.id === 'armorReward')) as StonePickerEntry | undefined;
		if (!live) {
			scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
			return;
		}
		const rolled = scene.rollAffix(live.id === 'weaponReward' ? 'weapon' : 'armor');
		if (!rolled) {
			scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
			return;
		}
		scene.bag.remove('stoneOfEnchantment', 1, instanceId);
		scene.armRecallInscription('StoneOfEnchantment');
		live.affix = rolled;
		scene.say(t(live.id === 'weaponReward' ? 'items.stones.stoneofenchantment.weapon' : 'items.stones.stoneofenchantment.armor'), 'positive');
	});
}

/** StoneOfDetectMagic.onItemSelected(): identify curse knowledge and report the item magic. */
export function useStoneOfDetectMagic(scene: StoneContext, instanceId?: string): void {
	const isGear = (item: StonePickerEntry): boolean =>
		item.id === 'weaponReward' || item.id === 'armorReward' || item.id.startsWith('ring_') || item.id === 'wand';
	const candidates = scene.bag.items.filter((item) => item.quantity > 0 && isGear(item as StonePickerEntry)
		&& (!(item as StonePickerEntry).identified || !(item as StonePickerEntry).cursedKnown)) as StonePickerEntry[];
	if (candidates.length === 0) {
		scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
		return;
	}
	scene.openItemPicker(t('port.stone.detectmagic.inv_title'), candidates, (pick) => {
		const live = scene.bag.items.find((item) => item.quantity > 0 && item.id === pick.id
			&& (item.instanceId ?? undefined) === (pick.instanceId ?? undefined)
			&& isGear(item as StonePickerEntry)
			&& (!(item as StonePickerEntry).identified || !(item as StonePickerEntry).cursedKnown)) as StonePickerEntry | undefined;
		if (!live) {
			scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
			return;
		}
		live.cursedKnown = true;
		const negative = !!live.cursed || scene.curseOf(live.affix ?? '') !== undefined;
		const positive = (live.level ?? 0) > 0 || (!!live.affix && scene.curseOf(live.affix) === undefined);
		scene.bag.remove('stoneOfDetectMagic', 1, instanceId);
		scene.armRecallInscription('StoneOfDetectMagic');
		scene.say(t(!positive && !negative ? 'port.stone.detectmagic.detected_none'
			: positive && negative ? 'port.stone.detectmagic.detected_both'
			: positive ? 'port.stone.detectmagic.detected_good'
			: 'port.stone.detectmagic.detected_bad'), 'positive');
	});
}

/** StoneOfIntuition: choose an unknown potion, scroll, or ring and guess its class. */
export function useStoneOfIntuition(scene: StoneContext, instanceId?: string): void {
	const isGuessable = (id: string): boolean =>
		(id.startsWith('potion') && id !== 'potion' && scene.potionKinds.includes(id))
		|| (id.startsWith('scroll') && id !== 'scroll') || id.startsWith('ring_');
	const candidates = scene.bag.items.filter((item) => item.quantity > 0 && !item.identified && isGuessable(item.id)) as StonePickerEntry[];
	if (candidates.length === 0) {
		scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
		return;
	}
		scene.openItemPicker(t('items.stones.stoneofintuition.inv_title'), candidates, (pick) => {
		const live = scene.bag.items.find((item) => item.quantity > 0 && !item.identified && item.id === pick.id
			&& (item.instanceId ?? undefined) === (pick.instanceId ?? undefined) && isGuessable(item.id)) as StonePickerEntry | undefined;
		if (!live) {
			scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
			return;
		}
		const known = new Set(scene.bag.items.filter((item) => item.identified).map((item) => item.id));
		const deck = live.id.startsWith('potion') ? scene.potionKinds
			: live.id.startsWith('scroll') ? scene.scrollKinds : scene.ringKinds;
		const unknown = deck.filter((id) => !known.has(id));
		if (unknown.length === 0) {
			scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
			return;
		}
		scene.openItemPicker(t('items.stones.stoneofintuition$wndguess.text'), unknown.map((id) => ({ id, identified: true, quantity: 1 })), (guess) => {
			const target = scene.bag.items.find((item) => item.quantity > 0 && !item.identified && item.id === live.id
				&& (item.instanceId ?? undefined) === (live.instanceId ?? undefined)) as StonePickerEntry | undefined;
			if (!target) {
				scene.say(t('items.scrolls.scrolloftransmutation.nothing'), 'negative');
				return;
			}
			if (guess.id === target.id) {
				for (const same of scene.bag.items.filter((item) => item.id === target.id) as StonePickerEntry[]) scene.identify(same);
				scene.say(t('items.stones.stoneofintuition$wndguess.correct'), 'positive');
			} else scene.say(t('items.stones.stoneofintuition$wndguess.incorrect'), 'negative');
			scene.armRecallInscription('StoneOfIntuition');
			if (!scene.intuitionTracker) scene.intuitionTracker = true;
			else {
				scene.bag.remove('stoneOfIntuition', 1, instanceId);
				scene.intuitionTracker = false;
			}
		});
	});
}
