import type { DungeonScene } from '../../dungeonScene';
import { potDestroyed, potDropped } from '../shatteredPot';
import { Roguelike } from 'mwg';
import { runState } from '../../../runState';
import { cureHeroBuffs } from '../../../items/potionEffects';
import { t } from '../../../i18n/index';
import type { GroundItem } from '../../../combat';
import { survivesHeapExplosion } from '../../../items/heapBlastProof';
import { Terrain } from '../../../spdLevelGen/paintLevel';
import { groundKindForItem } from '../../../items/itemKinds';
import { showChoiceWindow } from '../../../ui/portWindows';
import { AREA_SHATTER_POTION_IDS, shatterPotionAt } from '../../../items/potionEffects';
import { Char } from '../../../simulation/charState';
import { CAN_CHOOSE_THROW_FRUIT_POTION_IDS, FRUIT_NAME_KEYS, VOLATILE_FRUIT_POTION_IDS, findFruitStack, fruitDescBody, removeFruitUnits } from '../../../items/blandfruit';
import { runThrowLanding } from '../../../adapters/gameSimulation';
import { canDropBagItem, canThrowBagItem, potionThrowsByDefault, shatterHasEffect, snuffBombFuseOnFreeze, throwNeedsConfirm, MUST_THROW_POTIONS } from '../../../items/dropThrow';
import { applyLiquidWillpower } from '../../../items/consumables';

/**
 * Scene side of the generic `Item.AC_DROP`/`AC_THROW` verbs (`items/dropThrow.ts`, tag `v3.3.8`): the
 * bag, the heap an item lands on (`Level.drop`, see `spawnGroundItem`), the aim and the turn clock.
 */
export const dropThrowMethods = {
	/** `Blandfruit.defaultAction()` -> `Potion.AC_CHOOSE` -> `WndUseItem` (tag `v3.3.8`):
	 * the port's compact action picker offers the same implemented Eat, Throw and Drop verbs. */
	chooseFruitAction(this: DungeonScene, id: string, instanceId?: string): void {
		const item = id === 'blandfruit' ? findFruitStack(this.bag, instanceId) : undefined;
		const potion = (item as (typeof item & { potionAttrib?: string }) | undefined)?.potionAttrib;
		if (!item || !potion || !CAN_CHOOSE_THROW_FRUIT_POTION_IDS.has(potion)) return;
		showChoiceWindow(this.gameWindows, t(FRUIT_NAME_KEYS[potion]!), fruitDescBody(potion), [
			{ label: t('items.food.food.ac_eat'), onPick: () => { this.requestedItemId = id; this.requestedItemInstanceId = instanceId; this.onAction('eat'); } },
			{ label: t('items.item.ac_throw'), onPick: () => this.throwBagItem(id, instanceId) },
			{ label: t('items.item.ac_drop'), onPick: () => this.dropBagItem(id, instanceId) },
		]);
	},

	/** What the item window offers for a bag entry: Drop, Throw, and Drink for a known malevolent flask. */
	itemVerbs(this: DungeonScene, id: string, known: boolean): { drop: boolean; throw: boolean; drink: boolean } {
		return { drop: canDropBagItem(id), throw: canThrowBagItem(id), drink: potionThrowsByDefault(id, known) };
	},

	/**
	 * `Item.doDrop`: the WHOLE stack (`detachAll`) goes onto the hero's cell as a heap (stacking onto whatever
	 * lies there) and the action costs one turn (`TIME_TO_DROP`).
	 */
	dropBagItem(this: DungeonScene, id: string, instanceId?: string): void {
		const item = id === 'blandfruit' ? findFruitStack(this.bag, instanceId) : this.bag.find(id, instanceId);
		if (!item || !canDropBagItem(id)) return;
		const payload = { ...item } as NonNullable<GroundItem['item']>;
		if (id === 'blandfruit') {
			if (!removeFruitUnits(this.bag, item, item.quantity)) return;
		} else this.bag.remove(id, item.quantity, item.instanceId);
		this.spawnGroundItem(groundKindForItem(payload, 'food'), this.hero.x, this.hero.y, payload);
		//`ShatteredPot.doDrop()` -> `dropPot(hero, hero.pos)`: the hero's bees guard the cell it now lies on.
		if (id === 'shatteredPot') potDropped(this, this.hero, this.hero, payload.quantity);
		this.refreshInventoryPanel();
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
	},

	/**
	 * `Item.doThrow`: aim (six cells - the port's throw range, `TIME_TO_THROW` one turn), then one unit leaves the
	 * bag and `onThrow`s at the landing cell. A known potion that is neither must-throw nor can-throw asks first
	 * (`Potion.doThrow`).
	 */
	throwBagItem(this: DungeonScene, id: string, instanceId?: string): void {
		const item = id === 'blandfruit' ? findFruitStack(this.bag, instanceId) : this.bag.find(id, instanceId);
		if (!item || !canThrowBagItem(id)) return;
		const aim = (): void => {
			this.beginAiming({
				range: 6,
				validate: (cell) => this.level.inside(cell.x, cell.y) && (this.fov.isVisible(cell.x, cell.y) || this.fov.isExplored(cell.x, cell.y)),
				onConfirm: (cell) => this.finishThrow(id, item.instanceId, cell),
			});
		};
		if (throwNeedsConfirm(id, item.identified === true)) {
			showChoiceWindow(this.gameWindows, t('items.potions.potion.beneficial'), t('items.potions.potion.sure_throw'), [
				{ label: t('items.potions.potion.yes'), onPick: aim },
				{ label: t('items.potions.potion.no'), onPick: () => undefined },
			]);
			return;
		}
		aim();
	},

	finishThrow(this: DungeonScene, id: string, instanceId: string | undefined, target: { x: number; y: number }): void {
		const item = id === 'blandfruit' ? findFruitStack(this.bag, instanceId) : this.bag.find(id, instanceId);
		if (!item) return;
		//`Item.throwPos`: the projectile line stops on the first creature or before the first blocking cell.
		const path = Roguelike.traceLine({ x: this.hero.x, y: this.hero.y }, target);
		//Where it lands is `throwLanding` (`items/dropThrow.ts`), dispatched through the shared runtime.
		const landing = runThrowLanding(path, {
			blocked: (x, y) => !this.level.inside(x, y) || (!this.level.passable(x, y) && !this.isChasmCell(x, y)),
			occupied: (x, y) => this.creatureAt(x, y) !== null,
		});
		//`Item.detach(backpack)`: exactly one unit leaves the stack.
		const payload = { ...item, quantity: 1 } as NonNullable<GroundItem['item']>;
		if (id === 'blandfruit') {
			if (!removeFruitUnits(this.bag, item, 1)) return;
		} else this.bag.remove(id, 1, item.instanceId);
		if (id.startsWith('potion')) this.shatterThrownPotion(id, landing);
		else if (id === 'blandfruit') this.shatterThrownFruit(payload, landing);
		else if (id === 'elixirHoneyedHealing') this.shatterHoneyedHealing(landing);
		else this.spawnGroundItem(groundKindForItem(payload, 'food'), landing.x, landing.y, payload);
		//`ShatteredPot.onThrow(cell)` -> `dropPot(curUser, cell)`.
		if (id === 'shatteredPot') potDropped(this, this.hero, landing, 1);
		this.refreshInventoryPanel();
		this.actionSpentTurn = true;
		this.spendHeroTurn(1);
	},

	/**
	 * `ElixirOfHoneyedHealing.shatter(cell)` (tag `v3.3.8`): the flask breaks where it lands (a pit takes it as an ordinary drop in Java; here the landing
	 * is never a pit), and whoever stands there is cured and healed like the potion; a hostile Bee also becomes an ally and forgets its pot. The mob heal
	 * is applied at once (`0.8 x HT + 14`, capped at max HP) instead of Java's `Healing` buff ticking 25% per turn, which this port only models for the hero.
	 */
	shatterHoneyedHealing(this: DungeonScene, at: { x: number; y: number }): void {
		runState.audio.cue('shatter', 0.7);
		const ch = this.creatureAt(at.x, at.y);
		if (!ch) return;
		if (Char.isHero(ch)) {
			this.potionEffects.potionHealing();
		} else {
			cureHeroBuffs(ch);
			ch.hp = Math.min(ch.maxHp, ch.hp + Math.round(0.8 * ch.maxHp + 14));
		}
		if (ch.kind === 'bee' && !Char.isAlly(ch)) {
			ch.isAlly = true;
			ch.allyKind = 'mirror';
			ch.sleeping = false;
			ch.seesHero = false;
			delete ch.potPos;
			delete ch.potHolderId;
		}
	},

	/**
	 * `Potion.onThrow` -> `shatter(cell)`: the flask breaks where it lands (a well or a pit takes it as an
	 * ordinary drop instead). `Potion.splash` first clears Fire at the cell; a malevolent potion then runs its
	 * own shatter (`shatterPotionAt`), anything else "splashes harmlessly" with SPD's own line when in view.
	 * Not modeled: `Level.pressCell(cell)` (a thrown flask setting off or disarming a trap), the potion talent
	 * triggers, and the splash particles/sound.
	 */
	shatterThrownPotion(this: DungeonScene, id: string, at: { x: number; y: number }): void {
		const raw = this.portedPaint?.map[this.level.index(at.x, at.y)];
		if (this.isChasmCell(at.x, at.y) || raw === Terrain.WELL) {
			this.spawnGroundItem('potion', at.x, at.y, { id, quantity: 1, identified: false, instanceId: this.newItemInstanceId('potion') });
			return;
		}
		//`Potion.onThrow` hard-presses the landing cell before `shatter(cell)`
		//(tag `v3.3.8`) - a flask sets off or reveals whatever lies there.
		this.pressCellFromFlask(at.x, at.y);
		this.fire.clear(at.x, at.y);
		if (shatterHasEffect(id)) {
			shatterPotionAt(this.potionEffectsContext(), id, at.x, at.y);
			//`Potion.onThrow()`'s tail (tag `v3.3.8`): the second `Talent.onPotionUsed`
			//call site after the quaff path - the Liquid Willpower shield. The
			//well/chasm early return above is Java's own `super.onThrow` branch and
			//never hooks; Strength/Experience carry talentFactor 2 like a drink.
			applyLiquidWillpower(this.consumableContext(), id === 'potionStrength' || id === 'potionExperience' ? 2 : 1);
			return;
		}
		if (this.fov.isVisible(at.x, at.y)) this.say(t('items.potions.potion.shatter'));
		//`Potion.onThrow()`'s tail (tag `v3.3.8`): the second `Talent.onPotionUsed`
		//call site after the quaff path - the Liquid Willpower shield. The
		//well/chasm early return above is Java's own `super.onThrow` branch and
		//never hooks; Strength/Experience carry talentFactor 2 like a drink.
		applyLiquidWillpower(this.consumableContext(), id === 'potionStrength' || id === 'potionExperience' ? 2 : 1);
	},

	/**
	 * `Blandfruit.onThrow()` (tag `v3.3.8`): a well or a pit takes the fruit as an
	 * ordinary drop; a volatile brew (fire, frost, toxic, paralytic, levitation,
	 * purity) breaks into its potion's own shatter and leaves a `Chunks` heap
	 * behind; every other fruit - plain or cooked - drops plainly like one.
	 * Unlike a flask, the fruit never hard-presses the cell or clears fire first:
	 * Java calls `potionAttrib.shatter(cell)` directly, not `Potion.onThrow`.
	 */
	shatterThrownFruit(this: DungeonScene, payload: NonNullable<GroundItem['item']>, at: { x: number; y: number }): void {
		const raw = this.portedPaint?.map[this.level.index(at.x, at.y)];
		const brewed = (payload as typeof payload & { potionAttrib?: string }).potionAttrib;
		if (this.isChasmCell(at.x, at.y) || raw === Terrain.WELL || brewed === undefined || !VOLATILE_FRUIT_POTION_IDS.has(brewed)) {
			this.spawnGroundItem('food', at.x, at.y, payload);
			return;
		}
		// `Blandfruit.imbuePotion()` anonymizes the embedded potion (v3.3.8), so
		// visible shattering must not reveal its regular potion class.
		shatterPotionAt(this.potionEffectsContext(), brewed, at.x, at.y, { anonymous: true });
		this.spawnGroundItem('food', at.x, at.y, { id: 'chunks', quantity: 1, identified: true });
	},

	/**
	 * `Heap.explode()` for one entry of a blasted heap: a plain chest breaks open (flag
	 * cleared, contents stay) while locked/crystal chests and shop stands are left untouched;
	 * a bomb detonates, a potion is removed and SHATTERS where it lay (`Potion.shatter(pos)`,
	 * so a Toxic flask in the blast spills its gas), unique/equipment stand-ins survive and
	 * everything else is destroyed. The one place the three blast paths share.
	 * @returns whether the hero died (a chained bomb).
	 */
	explodeHeapEntry(this: DungeonScene, ground: GroundItem, chained: Set<string>): boolean {
		if (!this.groundItems.includes(ground)) return false;
		//`Heap.explode()` breaks open plain chests and skeletons (`type == CHEST || SKELETON`; both are heap kinds here now)
		//instead of destroying them, and leaves every other non-HEAP container - locked/crystal chests, remains piles,
		//shop stands, tombs -
		//untouched (tag `v3.3.8`). Clearing the flag is the open: contents stay on
		//the cell. Tomb-marked levelgen drops carry the marker onto the scene heap
		//at floor build, so a blast meets the same early return Java's non-`HEAP`
		//branch takes.
		//The heap-sprite drop/link has no port equivalent (see PORT_COVERAGE.md).
		if ((ground.chest === 'normal' || ground.chest === 'skeleton') && !ground.forSale) {
			ground.chest = undefined;
			return false;
		}
		if (ground.chest !== undefined || ground.forSale || ground.tomb) return false;
		//`unique || isUpgradable() || EquipableItem` entries are skipped before any shatter/detonate
		//branch (Heap.explode()); see `survivesHeapExplosion` for the Java-to-port kind mapping.
		if (survivesHeapExplosion(ground.kind, ground.item?.id)) return false;
		if (ground.kind === 'bomb' && ground.item) return this.detonateGroundBomb(ground, chained);
		if (ground.kind === 'potion' && ground.item?.id.startsWith('potion')) {
			this.removeGroundItem(ground);
			shatterPotionAt(this.potionEffectsContext(), ground.item.id, ground.x, ground.y);
			return false;
		}
		//`Heap.explode()`'s `Honeypot.ShatteredPot` branch: `destroyPot(pos)` strips the pot from its bees before the heap entry goes.
		if (ground.item?.id === 'shatteredPot') potDestroyed(this, ground, ground.item.quantity);
		this.removeGroundItem(ground);
		return false;
	},

	/**
	 * `Heap.freeze()` (called by `Freezing.freeze(cell)`): every plain-heap entry that is MysteryMeat becomes
	 * FrozenCarpaccio, every non-unique potion shatters where it lies (through `shatterPotionAt`, so a frozen
	 * Toxic flask spills), and represented active bomb fuses are snuffed. Java's triggered NoisemakerFuse refuses
	 * to freeze; `noisemakerArmed` preserves that state here. The port has no DoubleBomb triggered phase. Chests
	 * and shop shelves - plus tomb-marked heaps - are not plain heaps and are left alone.
	 */
	freezeHeapAt(this: DungeonScene, x: number, y: number): void {
		for (const entry of [...this.heapItemsAt(x, y)].reverse()) {
			if (entry.chest || entry.forSale || entry.tomb || !this.groundItems.includes(entry)) continue;
			if (entry.kind === 'meat' && (entry.item === undefined || entry.item.id === 'meat')) {
				//`FrozenCarpaccio.cook(meat)` keeps the quantity; a payload-less meat heap is one MysteryMeat
				entry.item = { id: 'frozenCarpaccio', quantity: Math.max(1, entry.item?.quantity ?? 1), identified: true, sourceClass: 'FrozenCarpaccio' };
			} else if (entry.kind === 'bomb' && entry.item && snuffBombFuseOnFreeze(entry.item)) {
				//`Bomb.Fuse.freeze()` snuffs the fuse but keeps the bomb. Re-render its glow state;
				//the port does not persist `DoubleBomb.triggered`, so that subtype remains a stated reduction.
				const sprite = this.spriteFor.get(entry.id);
				if (sprite) sprite.tint = 0xffffff;
			} else if (entry.kind === 'potion' && entry.item?.id.startsWith('potion')) {
				this.removeGroundItem(entry);
				shatterPotionAt(this.potionEffectsContext(), entry.item.id, x, y);
			}
		}
	},

	/** Drinking a known malevolent potion asks first (`Potion.execute(AC_DRINK)`'s `harmful` window). */
	drinkBagPotion(this: DungeonScene, id: string, instanceId?: string): void {
		if (!MUST_THROW_POTIONS.has(id) || !AREA_SHATTER_POTION_IDS.has(id)) {
			this.useItemById(id, instanceId);
			return;
		}
		showChoiceWindow(this.gameWindows, t('items.potions.potion.harmful'), t('items.potions.potion.sure_drink'), [
			{ label: t('items.potions.potion.yes'), onPick: () => this.useItemById(id, instanceId) },
			{ label: t('items.potions.potion.no'), onPick: () => undefined },
		]);
	},
};
