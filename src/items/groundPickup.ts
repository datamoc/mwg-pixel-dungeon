import { Random } from 'mwg';
import type { GroundItem } from '../combat';
import { type BagPickupStack } from './bags';
import { missileStackFields } from './missiles';
import { mwlItemEffectValue } from '../mwlContent';
import { GUIDE_ALCHEMY, GUIDE_IDING, docPageTitleKey, isPageRead } from '../journal/document';
import { flashForDocument, isJournalGroundKind, pickupGuidebook, pickupJournalPage, resolveJournalPage, type JournalFx } from '../journal/pageItems';

type ItemPayload = NonNullable<GroundItem['item']>;
type GroundKind = GroundItem['kind'];

export interface GroundPickupContext {
	item: GroundItem;
	depth: number;
	heroClass: string;
	gold: number;
	hasItem(id: string): boolean;
	removeItem(id: string, quantity: number): void;
	/** `Key.depth`/`isSimilar()` (tag `v3.3.8`): a key only counts toward its own finding depth -
	 *  `Notes.keyCount(new GoldenKey(Dungeon.depth))`/`CrystalKey` gate the two locked-chest opens
	 *  the same way `bumpDoor` gates a locked door. Used for `goldenKey`/`crystalKey` only; the
	 *  door-side `ironKey` check lives scene-side (`bumpDoor`) since it has no ground-pickup path. */
	hasKeyForDepth(id: string): boolean;
	removeKeyForDepth(id: string): void;
	/** Mints the per-key identity `Notes.KeyRecord` gets from the key object itself:
	 *  depth alone cannot tell two same-kind keys apart once both sit in the bag,
	 *  so removal targets the depth-matched entry by instance (tag `v3.3.8`). */
	mintKeyInstanceId(): string;
	/** `Heap.open()` (tag `v3.3.8`): opening any non-plain heap (every chest, a skeleton or remains pile) rolls `RingOfWealth.tryForBonusDrop`
	 *  once. Ordinary ground pickups never roll it - Java rolls in `open()`, which only the container heap types reach. */
	rollWealthBonusOnOpen(): void;
	/** `Heap.open()`'s type-specific half for a skeleton/remains pile: the BONES cue and the `haunted` Wraith (see `openBonesHeap` in the scene). */
	openBonesHeap?(heap: GroundPickupContext['item']): void;
	/** `Heap.open()` for a TOMB (crypt / grassy grave): the TOMB cue, a small screen shake and a Wraith on every free orthogonal neighbour of the hero. */
	openTombHeap?(heap: GroundPickupContext['item']): void;
	setGold(amount: number): void;
	shopPrice(item: ItemPayload): number;
	itemName(id: string, identified: boolean, instanceId?: string): string;
	/** `WndTradeItem`'s Buy button. Java never charges for a FOR_SALE heap on the spot: stepping
	 *  onto one (or picking it up) shows the window, whose single `buy` button is disabled while
	 *  the price exceeds the hero's gold, and only pressing it pays. The scene opens that window
	 *  and calls `buy` from the button's own callback, then re-runs the pickup - which now finds a
	 *  paid-for heap and takes it. A cancel simply never calls `buy`, so nothing is spent. */
	offerPurchase(name: string, price: number, buy: () => void): void;
	missilePickupValid(setId: string, level: number): boolean;
	removeGround(): void;
	playSound(kind: GroundKind): void;
	addItem(item: ItemPayload, stackable?: boolean): void;
	identify(item: ItemPayload): void;
	say(message: string, level?: 'info' | 'positive' | 'negative' | 'warning'): void;
	showStatus(message: string): void;
	/** Return false when Java's `Dewdrop.consumeDew(..., force=false)` refuses the pickup. */
	collectDewdrop(force: boolean): boolean;
	/** `DriedRose.Petal.doPickUp()`: with no rose the pickup is *refused* and the petal stays on
	 *  the floor; at the rose's level cap it is consumed and wasted; otherwise it levels the rose. */
	collectPetal(): 'no_rose' | 'no_room' | 'levelup' | 'maxlevel';
	/** Java forces a one-drop heal on entrance, exit, and unlocked-exit terrain. */
	forceDewdropPickup?(item: GroundItem): boolean;
	addSand(item: ItemPayload): void;
	addEnergy(amount: number): void;
	addLooseGold(amount: number): void;
	recoverStone(item: GroundItem): void;
	/** `Item.collect()`'s capacity gate over the flat bag (sub-bag `canHold` + 20/19
	 *  stack capacities): equipment stacks resolve inside their callbacks, so those gate
	 *  themselves through this and report back, while id-known paths call it directly.
	 *  A failed collect is silent in Java - no sound, the heap stays, no turn is spent. */
	bagFitsPickup(item: BagPickupStack): boolean;
	pickupArmor(): boolean;
	pickupWeapon(): boolean;
	pickupWand(): boolean;
	pickupAmulet(): boolean;
	pickupRing(): boolean;
	pickupCrystalKey(): boolean;
	/** `Hero.onOperateComplete`'s cursed-skeleton-key distraction: true when the unlock attempt is swallowed. */
	cursedKeyDistracts?(): boolean;
	/** `WornKey.doPickUp()`'s support nag: true once the prompt has shown (persisted
	 *  across runs, `SPDSettings.supportNagged()`). Absent in node harnesses, where
	 *  the prompt never shows. */
	supportNagged?(): boolean;
	/** Marks the nag shown and shows `WndSupportPrompt` (title/intro/close). */
	showSupportPrompt?(): void;
	/** `KeyReplacementTracker.process*LockOpened` for a real key's chest. */
	realKeyLockOpened?(kind: 'golden' | 'crystal'): void;
	/** SPD message lookup for journal keys (the scene's `t`); absent in node harnesses,
	 *  where the raw key stands in - journal heaps never appear in their fixtures. */
	translate?(key: string, args?: Record<string, string | number>): string;
	/** `SPDSettings.interfaceSize()`: 0 small, 1 large - the mobile/desktop tutorial. */
	interfaceSize?: 0 | 1;
	addSimpleGroundKind(kind: GroundKind): void;
	messages: {
		crystalChestLocked: string;
		unlockCrystalChest: string;
		lockedChestNeedsGoldenKey: string;
		unlockChest: string;
		cannotAfford: (item: string, price: number) => string;
		buy: (item: string, price: number) => string;
		missileDust: string;
		noHourglassSand: string;
		snuffFuse: string;
		freeDoubleBomb: string;
		pickup: (item: string) => string;
		pickupGold: (amount: number) => string;
		recoverStone: string;
		pickUpRing: (item: string) => string;
	};
}

/**
 * `GameScene.pickUp` plus the compact port's ground-kind conversions. Item rules stay under
 * `items/`; the scene supplies only persistence, rendering, and hero-specific effects.
 */
export function pickupGroundItem(context: GroundPickupContext): void {
	const { item } = context;
	if (item.chest === 'crystal') {
		if (!context.hasKeyForDepth('crystalKey')) {
			context.say(context.messages.crystalChestLocked, 'negative');
			return;
		}
		if (context.cursedKeyDistracts?.()) return;
		context.removeKeyForDepth('crystalKey');
		context.realKeyLockOpened?.('crystal');
		context.say(context.messages.unlockCrystalChest, 'positive');
		context.rollWealthBonusOnOpen();
	}
	if (item.chest === 'locked') {
		if (!context.hasKeyForDepth('goldenKey')) {
			context.say(context.messages.lockedChestNeedsGoldenKey, 'negative');
			return;
		}
		if (context.cursedKeyDistracts?.()) return;
		context.removeKeyForDepth('goldenKey');
		context.realKeyLockOpened?.('golden');
		context.say(context.messages.unlockChest, 'positive');
		context.rollWealthBonusOnOpen();
	}
	//`Heap.open()` for the heap types with no key: a plain CHEST, a SKELETON (1 in 20 random level items) and a REMAINS pile (the previous hero's bones). All three
	//roll the Wealth bonus; the last two also play BONES and may be haunted (`Hero.java` 2414, `Heap.java` open/`setHauntedIfCursed`).
	if (item.tomb) {
		context.openTombHeap?.(item);
		context.rollWealthBonusOnOpen();
	}
	if (item.chest === 'normal' || item.chest === 'skeleton' || item.chest === 'remains') {
		if (item.chest !== 'normal') context.openBonesHeap?.(item);
		context.rollWealthBonusOnOpen();
	}
	item.chest = undefined;
	if (item.forSale && item.item) {
		const price = context.shopPrice(item.item);
		if (price > 0) {
			const name = context.itemName(item.item.id, item.item.identified ?? false, item.item.instanceId);
			if (context.gold < price) {
				//Java *disables* the Buy button in this case; the line is this port's equivalent
				//notice, which it already had.
				context.say(context.messages.cannotAfford(name, price), 'negative');
				return;
			}
			//The purchase itself stays here, so the window only decides *whether* it happens.
			//The pickup stops at this point and resumes from the scene's confirmed path.
			context.offerPurchase(name, price, () => {
				context.setGold(context.gold - price);
				item.forSale = false;
				context.say(context.messages.buy(name, price), 'positive');
			});
			return;
		}
	}
	if (item.kind === 'stone' && item.missileSet !== undefined
		&& !context.missilePickupValid(item.missileSet, item.missileLevel ?? 0)) {
		context.playSound('stone');
		context.say(context.messages.missileDust, 'negative');
		context.removeGround();
		return;
	}

	if (item.kind === 'petal') {
		// `DriedRose.Petal.doPickUp()` refuses the pickup entirely with no rose (`no_rose`), which is
		// why this branch sits above the generic `removeGround()` - the petal has to stay on the floor.
		if (context.collectPetal() === 'no_rose') return;
		// Java plays the DEWDROP sample for a petal, so that is the cue here too.
		context.playSound('dewdrop');
		context.removeGround();
		return;
	}

	if (item.kind === 'dewdrop') {
		// `Dewdrop.doPickUp()` only removes the heap after `consumeDew` accepts it. Keeping
		// this check before `removeGround()` matters when a full, fully-healed Waterskin is
		// standing away from an entrance/exit: Java leaves the dewdrop on the floor.
		if (!context.collectDewdrop(context.forceDewdropPickup?.(item) ?? false)) return;
		context.playSound(item.kind);
		context.removeGround();
		return;
	}
	//Journal heaps (`items/journal/*.java`, tag `v3.3.8`): the Guidebook and the page
	//families resolve through the Document model and never enter the bag - Java's
	//`pickUpJournal` only plays the heap animation. A heap whose family is already
	//complete (a stale page-less legacy heap) is consumed silently all the same.
	if (isJournalGroundKind(item.kind)) {
		const ref = resolveJournalPage(item.kind, item.item?.sourceClass);
		const fx = journalFx(context);
		if (ref?.kind === 'guidebook') pickupGuidebook(fx);
		else if (ref !== null) pickupJournalPage(ref, fx);
		else { context.playSound(item.kind); context.removeGround(); }
		return;
	}
	// Equipment stacks resolve inside their callbacks (upgrade-in-place vs stash), so those
	// gate themselves and report back through pickupEquipment; every other stack is known
	// here and gates before sound and ground removal. A failed collect is silent in Java -
	// no sound, the heap stays, no turn is spent.
	//`DisarmingTrap` hero half (`DisarmingTrap.java:125-131`, tag `v3.3.8`): Java drops the
	//wielded weapon itself and the hero picks that same item back up. The port's ordinary
	//`weapon` heaps resolve through the +1-level `pickupWeapon` stand-in, so the marked
	//disarmed drop bypasses it and collects to the bag untouched - re-wielded through the
	//ordinary bag `equipWeapon` tap, which restores the payload's own level/tier/affix.
	if (item.kind === 'weapon' && item.item?.id === 'weaponReward'
		&& (item.item as typeof item.item & { disarmedWeapon?: boolean }).disarmedWeapon === true) {
		const incoming = incomingPickupStack(context, item, 'weaponReward');
		if (incoming !== null && !context.bagFitsPickup(incoming)) return;
		context.playSound(item.kind);
		context.removeGround();
		return pickupPayload(context, item.item);
	}
	if (item.kind === 'armor') return pickupEquipment(context, item.kind, () => context.pickupArmor());
	if (item.kind === 'weapon') return pickupEquipment(context, item.kind, () => context.pickupWeapon());
	if (item.kind === 'wand') return pickupEquipment(context, item.kind, () => context.pickupWand());
	if (item.kind === 'amulet') return pickupEquipment(context, item.kind, () => context.pickupAmulet());
	if (item.kind === 'ring') return pickupEquipment(context, item.kind, () => context.pickupRing());
	if (item.kind === 'crystalKey') return pickupEquipment(context, item.kind, () => context.pickupCrystalKey());
	const groundId = item.kind === 'potion' ? 'potion'
		: item.kind === 'scroll' ? Random.chance(0.25) ? 'scrollUpgrade' : 'scrollIdentify' : item.kind;
	const incoming = incomingPickupStack(context, item, groundId);
	if (incoming !== null && !context.bagFitsPickup(incoming)) return;
	//`TrinketCatalyst.doPickUp()`: a collected catalyst flashes the alchemy guide page
	//while it is unread - placed past the bag gate so a refused pickup stays silent.
	if (item.kind === 'trinketCatalyst' && !isPageRead('adventurersGuide', GUIDE_ALCHEMY)) {
		flashForDocument('adventurersGuide', GUIDE_ALCHEMY, journalFx(context));
	}
	context.playSound(item.kind);
	context.removeGround();
	if (item.item?.id === 'sandBag') return context.addSand(item.item);
	if (item.item) return pickupPayload(context, item.item);
	if (item.kind === 'gold') return context.addLooseGold(Random.range(30 + context.depth * 10, 60 + context.depth * 20));
	if (item.kind === 'stone' && ['warrior', 'rogue', 'duelist'].includes(context.heroClass)) return context.recoverStone(item);
	//A scattered missile heap carries the set and level it was thrown at, and those have to
	//survive the pickup or the identity this heap belongs to is lost (see `src/missiles.ts`).
	//Java's heap *is* the stack; this port's heaps carry no class, so a heap picked up here
	//joins its own set at its own level and keeps the pile's class when it is next wielded.
	//A tipped heap additionally carries its seed, which makes the picked-up stack a real
	//`TippedDart` rather than an unknown-tipped pile.
	if (groundId === 'stone' && item.missileSet !== undefined) {
		context.addItem({ id: groundId, quantity: 1, identified: false,
			...(item.tippedSeed !== undefined ? { sourceClass: 'TippedDart', tippedSeed: item.tippedSeed } : {}),
			...missileStackFields(item.missileSet, item.missileLevel ?? 0, item.tippedSeed) }, true);
		context.say(context.messages.pickup(context.itemName(groundId, false)), 'positive');
		return;
	}
	context.addItem({ id: groundId, quantity: 1, identified: false }, true);
	context.say(context.messages.pickup(context.itemName(groundId, false)), 'positive');
}

/** Equipment stacks resolve inside their callbacks (upgrade-in-place vs stash), so a
 *  failed gate stays silent with the heap kept; success keeps the old sound + removal. */
function pickupEquipment(context: GroundPickupContext, kind: GroundKind, pick: () => boolean): void {
	//`EquipableItem.doPickUp()`: collecting unidentified gear flashes the identifying page
	//while it is unread. The payload carries the pre-pickup state Java's `isIdentified()`
	//reads; kind-only heaps (concrete armor/weapon rewards) skip the flash.
	const unidentified = context.item.item?.identified === false;
	if (!pick()) return;
	context.playSound(kind);
	context.removeGround();
	if (unidentified && !isPageRead('adventurersGuide', GUIDE_IDING)) {
		flashForDocument('adventurersGuide', GUIDE_IDING, journalFx(context));
	}
}

/** Builds the journal effects from the pickup context (see `src/journal/pageItems.ts`). */
function journalFx(context: GroundPickupContext): JournalFx {
	const translate = context.translate ?? ((key: string) => key);
	return {
		say: (key, level, args) => context.say(translate(key, args), level),
		sayText: (text, level) => context.say(text, level),
		showStatus: (key) => context.showStatus(translate(key)),
		playItemSound: () => context.playSound(context.item.kind),
		removeGround: () => context.removeGround(),
		interfaceSize: context.interfaceSize ?? 1,
		journalKeyName: translate('windows.wndkeybindings.journal'),
		guidebookLine: translate('actors.hero.hero.you_now_have', { '0': context.itemName('guidebook', true) }),
		pageTitle: (doc, page) => translate(docPageTitleKey(doc, page)),
	};
}

/** The bag stack an id-known heap will add, or null when the heap touches no bag stack
 *  (gold, energy, hourglass sand, an armed noisemaker, an ammo-counter stone recovery).
 *  Shapes mirror the add sites below exactly (effective stackable flag included), so the
 *  gate decides on what `addItem` will actually do. */
function incomingPickupStack(context: GroundPickupContext, item: GroundItem, groundId: string): BagPickupStack | null {
	if (item.item !== undefined) {
		const payload = item.item;
		if (payload.id === 'sandBag' || payload.id === 'gold' || payload.id === 'energyCrystal') return null;
		if (payload.id === 'noisemaker' && payload.noisemakerArmed) return null;
		if (payload.id === 'doubleBomb') return { id: 'bomb', quantity: 2, stackable: true };
		if (payload.id === 'ironKey' || payload.id === 'goldenKey' || payload.id === 'crystalKey' || payload.id === 'wornKey') {
			return { id: payload.id, quantity: payload.quantity, instanceId: payload.instanceId };
		}
		return { id: payload.id, quantity: payload.quantity, stackable: true, instanceId: payload.instanceId };
	}
	if (item.kind === 'gold') return null;
	if (item.kind === 'stone' && item.missileSet !== undefined) {
		return {
			id: 'stone', quantity: 1, stackable: true,
			...(item.tippedSeed !== undefined ? { sourceClass: 'TippedDart' } : {}),
			instanceId: missileStackFields(item.missileSet, item.missileLevel ?? 0, item.tippedSeed).instanceId,
		};
	}
	if (item.kind === 'stone' && ['warrior', 'rogue', 'duelist'].includes(context.heroClass)) return null;
	if (item.kind === 'armor' || item.kind === 'weapon' || item.kind === 'wand'
		|| item.kind === 'amulet' || item.kind === 'ring' || item.kind === 'crystalKey') return null;
	return { id: groundId, quantity: 1, stackable: true };
}

function pickupPayload(context: GroundPickupContext, item: ItemPayload): void {
	if (item.id === 'noisemaker' && item.noisemakerArmed) return;
	if (item.fuseTurns !== undefined) {
		const { fuseTurns: _snuffed, ...unlit } = item;
		context.addItem(unlit, true);
		context.say(context.messages.snuffFuse, 'positive');
		return;
	}
	if (item.id === 'doubleBomb') {
		context.addItem({ id: 'bomb', quantity: 2, identified: true, sourceClass: 'Bomb' }, true);
		context.showStatus(context.messages.freeDoubleBomb);
		context.say(context.messages.pickup(context.itemName('bomb', true)), 'positive');
		return;
	}
	const payload = { ...item, stackable: true };
	//`AlchemistsToolkit.doEquip()` (tag `v3.3.8`) starts `warmUpDelay` at 101 when
	//equipped. This port has no selectable artifact slot, so first pickup stands in
	//for equipping; do not restart an already-carried Toolkit's saved warm-up state.
	if (payload.id === 'toolkit' && payload.warmUpDelay === undefined) {
		payload.warmUpDelay = mwlItemEffectValue('toolkit', 'warmUpInitial');
	}
	if (payload.id === 'gold') {
		context.addLooseGold(payload.quantity);
		return;
	}
	if (payload.id === 'energyCrystal') {
		context.addEnergy(payload.quantity);
		return;
	}
	//`Key.depth`/`isSimilar()` (tag `v3.3.8`): every key is stamped with the depth it was found
	//on, and only ever unlocks that same depth's doors/chests - a key carried down or up a floor
	//goes stale (Java's `KeyDisplay` even shows a black icon for one). Stamped here, the single
	//pickup choke point every ground `ironKey`/`goldenKey`/`wornKey` (and, via the shop-purchase site
	//below, `crystalKey`) passes through.
	if (['ironKey', 'goldenKey', 'crystalKey', 'wornKey'].includes(payload.id)) {
		context.identify(payload);
		payload.depth = context.depth;
		//Per-key identity for depth-matched removal (`Notes.remove(Key)` takes a
		//depth-similar record, not the first stack of the kind): without it two
		//same-kind keys of different depths are indistinguishable at spend time.
		payload.instanceId ??= context.mintKeyInstanceId();
	}
	context.addItem(payload);
	context.say(context.messages.pickup(context.itemName(payload.id, payload.identified ?? false, payload.instanceId)), 'positive');
	//`WornKey.doPickUp()` (tag `v3.3.8`): the first pickup shows `WndSupportPrompt`
	//and records the nag (`SPDSettings.supportNagged()`); the prompt half lives
	//scene-side, so node harnesses (no callbacks) just take the key.
	if (payload.id === 'wornKey' && context.supportNagged && context.showSupportPrompt && !context.supportNagged()) {
		context.showSupportPrompt();
	}
}
