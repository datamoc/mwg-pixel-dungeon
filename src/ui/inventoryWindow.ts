import { itemCropOffset, itemTexture } from './itemSpriteCrop';
import { SpriteSheet } from 'mwg';
import { Container2D, Rectangle2D, Shape2D, Sprite2D, TintedSprite } from 'mwg/two-d/render';
import { IconGrid, TabbedList } from 'mwg/two-d/ui';
import { SpdLabel as Label } from './spdLabel';
import { SpdButton } from './spdButton';
import { spdPanel } from './spdPanel';
import { addLongPress } from './longPress';
import { bagGridLayout } from './bagLayout';
import { t } from '../i18n';
import { runState } from '../runState';
import { titleIcon } from './titleIcons';
import { getAllArtifactIds } from '../items/artifacts';

/** Same derived id set `inventoryPanel.ts`'s `ARTIFACT_SLOT_IDS` uses, lower-cased to match
 * this file's own already-lower-cased `category()` comparison - see that constant's doc
 * comment for the bug this replaces (the "equipment" tab used to recognize only
 * `cloak`/`hourglass`/`holytome` by hand, so a carried Chalice/Cape/Toolkit/Beacon never
 * appeared under the Gear tab, only under Quest). */
const ARTIFACT_CATEGORY_IDS = new Set(getAllArtifactIds().map((id) => id.toLowerCase()));

export interface InventoryEntry {
	id: string;
	instanceId?: string;
	name: string;
	frame: number;
	/** Java `ItemSprite.Glowing` color for brewed Blandfruit; static tint is a stated pulse reduction. */
	glowColor?: number;
	quantity: number;
	/** `Item.status()` shown in `ItemSlot`'s top-left text instead of the quantity (the Waterskin's `volume/MAX`). */
	status?: string;
	description?: string;
	level?: number;
	wealthDropTier?: 1 | 2 | 3 | 4;
	identified?: boolean;
	cursed?: boolean;
	equipped?: boolean;
	action?: string;
	sourceClass?: string;
	/** `ItemSlot.extra`: the strength requirement (`:10`) and its colour, shown by the docked pane. */
	extra?: string;
	extraColor?: number;
	/** `Item.AC_DROP`/`AC_THROW` and, for a known malevolent potion, a guarded Drink - shown as a second row of buttons. */
	verbs?: { drop: boolean; throw: boolean; drink: boolean };
}

export type InventoryFilter = 'all' | 'consumables' | 'equipment' | 'quest'
	| 'pouch_seed' | 'holder_scroll' | 'bag_potion' | 'holster_wand' | 'pouch_stone';

/**
 * Java's `Bag.canHold()` per sub-bag (`SeedPouch` holds seeds, `ScrollHolder` scrolls,
 * `PotionBag` potions, `MagicalHolster` wands, `VelvetPouch` runestones). The id tests are
 * this port's compact-id shapes for those families.
 */
export function subBagFor(item: { id: string }): string | null {
	const id = item.id.toLowerCase();
	if (id.startsWith('seed')) return 'pouch_seed';
	if (id.startsWith('scroll')) return 'holder_scroll';
	if (id.startsWith('potion')) return 'bag_potion';
	if (id === 'wand') return 'holster_wand';
	if (id.startsWith('stoneof')) return 'pouch_stone';
	return null;
}

const SUB_BAG_LABEL: Record<string, string> = {
	pouch_seed: 'port.ui.bag.seedpouch',
	holder_scroll: 'port.ui.bag.scrollholder',
	bag_potion: 'port.ui.bag.potionbag',
	holster_wand: 'port.ui.bag.holster',
	pouch_stone: 'port.ui.bag.velvetpouch',
};

/** Shared `items.png` sheet for the row icons above; built lazily so module load never touches
 * sprite state, and shared so `icon()` reuses cached frame textures across redraws. */

/** WndBag/InventorySlot: 5 columns, 28px cells, 1px gutters, 14px title.
 * The root bag has Java-shaped category tabs and pages; the five sub-bags
 * (`SeedPouch`/`ScrollHolder`/`PotionBag`/`MagicalHolster`/`VelvetPouch`) are live as
 * filtered bag views over the same compact payload - each item's `subBagFor` test is
 * Java's own `Bag.canHold()` shape (seeds, scrolls, potions, wands, runestones), so the
 * pouch tabs show exactly what Java's pouches would hold. Moving items between bags has
 * no expression (the bag has no capacity limit here, so there is nothing to move for).
 * WndUseItem shows the actions actually implemented here.
 */
export class InventoryWindow extends Container2D {
	private readonly dim = new Shape2D();
	private readonly panel = new Container2D();
	private readonly detail = new Container2D();
	private entries: (InventoryEntry | null)[] = [];
	private equipment: (InventoryEntry | null)[] = [];
	private carried: InventoryEntry[] = [];
	private selection = 5;
	private list!: TabbedList<InventoryEntry>;
	private grid: IconGrid | null = null;
	private gold = 0;
	private vw = 0;
	private vh = 0;
	private chosen: InventoryEntry | null = null;
	private wide = false;
	/** Opened from the docked pane: only the item's detail card shows, and dismissing it closes. */
	private detailOnly = false;
	/** Height of the open detail card, for centring (`showItem` grows it past 120 for long descriptions). */
	private detailHeight = 120;
	/** Set while the toolbar waits for a slot's item (`ui.quickslotbutton.select_item`):
	 * cell taps assign to that slot instead of opening the detail card. */
	pickHandler: ((id: string, instanceId?: string) => void) | null = null;
	private width_ = 156;
	private height_ = 226;

	/**
	 * `SPDSettings.interfaceSize()`: large mode switches the grid to `InventoryPane`'s
	 * wide 10-column arrangement (see `bagLayout.ts`) instead of the fixed 5-column one.
	 * Called on every refresh ahead of `setItems`, so toggling the interface size while
	 * the bag is open rearranges it in place; redraws only once entries exist.
	 */
	setWide(wide: boolean): void {
		this.wide = wide;
		const layout = bagGridLayout(wide);
		this.width_ = layout.windowWidth;
		this.height_ = layout.windowHeight;
		if (this.entries.length > 0) this.draw();
	}

	/**
	 * The bag open action (`bags.ts`'s `bagTab`): show the window on the bag's own
	 * filtered tab. Same two calls as tapping a tab button, so the open path and the
	 * manual path can never disagree about what a tab shows.
	 */
	openOnTab(filter: InventoryFilter): void {
		this.list.selectTab(filter);
		this.draw();
	}

	constructor(
		private use: (id: string, instanceId?: string) => void,
		private close: () => void,
		private verbs: { drop(id: string, instanceId?: string): void; throw(id: string, instanceId?: string): void; drink(id: string, instanceId?: string): void } | null = null,
		private hooks: { assignToFree(id: string, instanceId?: string): void } | null = null,
	) {
		super();
		this.list = this.createList();
		this.addChild(this.dim, this.panel, this.detail);
		this.dim.eventMode = 'static';
		this.dim.on('pointerdown', () => this.chosen ? this.dismissDetail() : this.close());
		this.panel.eventMode = 'static';
		this.panel.hitArea = new Rectangle2D(0, 0, this.width_, this.height_);
		this.detail.eventMode = 'static';
	}

	setItems(equipment: (InventoryEntry | null)[], carried: InventoryEntry[], gold: number): void {
		this.equipment = equipment;
		this.carried = carried;
		this.gold = gold;
		const tab = this.list?.tab.id ?? 'all';
		const page = this.list?.page ?? 0;
		this.list = this.createList();
		this.list.selectTab(tab);
		this.list.setPage(page);
		this.draw();
	}

	private filteredCarried(): InventoryEntry[] {
		return [...this.list.rows];
	}

	private createList(): TabbedList<InventoryEntry> {
		const category = (item: InventoryEntry): InventoryFilter => {
			const id = item.id.toLowerCase();
			//`holytome` is already correctly lower-cased here (the Cleric's equip-slot item is
			//stored as `holyTome`, and `id` above is already `.toLowerCase()`'d) - the casing looked
			//inconsistent against `inventoryPanel.ts`'s exact-case `'holyTome'` check, but each file
			//compares against its own already-established case convention, so neither was a bug.
			const equipment = id.startsWith('weapon') || id.startsWith('armor') || id.startsWith('ring_')
				|| id === 'wand' || ARTIFACT_CATEGORY_IDS.has(id) || id === 'holytome';
			const consumable = id.startsWith('potion') || id.startsWith('scroll') || id.startsWith('stoneof')
				|| id.startsWith('seed') || ['food', 'meat', 'chargrilledmeat', 'bomb', 'doublebomb'].includes(id);
			return equipment ? 'equipment' : consumable ? 'consumables' : 'quest';
		};
		return new TabbedList<InventoryEntry>({
			tabs: [
				{ id: 'all', label: t('port.ui.bag.all') }, { id: 'consumables', label: t('port.ui.bag.use') },
				{ id: 'equipment', label: t('port.ui.bag.gear') }, { id: 'quest', label: t('port.ui.bag.quest') },
				{ id: 'pouch_seed', label: t('port.ui.bag.seedpouch') }, { id: 'holder_scroll', label: t('port.ui.bag.scrollholder') },
				{ id: 'bag_potion', label: t('port.ui.bag.potionbag') }, { id: 'holster_wand', label: t('port.ui.bag.holster') },
				{ id: 'pouch_stone', label: t('port.ui.bag.velvetpouch') },
			],
			rowsFor: (tab) => {
				if (tab === 'all') return this.carried;
				if (tab === 'pouch_seed' || tab === 'holder_scroll' || tab === 'bag_potion'
					|| tab === 'holster_wand' || tab === 'pouch_stone') {
					return this.carried.filter((item) => subBagFor(item) === tab);
				}
				return this.carried.filter((item) => category(item) === tab);
			},
			pageSize: 20,
			label: (item) => item.name,
		});
	}

	private icon(frame: number, glowColor?: number): Sprite2D | TintedSprite {
		//`itemTexture` caches each cut frame (cropped like `assignItemRect`), so every redraw shares the textures.
		const texture = itemTexture(frame);
		if (glowColor === undefined) return new Sprite2D(texture);
		// Java pulses a color-add from 0 to 0.6 (`ItemSprite.update`, `ItemSprite.Glowing`, tag
		// `v3.3.8`). The inventory window has no per-row update clock, so preserve its hue with
		// a steady 0.3 tint; the reduced pulse is documented in R008 and the food coverage row.
		const sprite = new TintedSprite(texture);
		sprite.lerpTint(glowColor, 0.3);
		return sprite;
	}

	private slotIcon(item: InventoryEntry | null, index: number): Container2D {
		const slot = new Container2D();
		const equipped = index < 5;
		const color = item?.cursed ? 0x9f394d : item && item.identified === false ? 0x995399 : equipped ? 0x91938c : 0x53564d;
		slot.addChild(new Shape2D().rect(0, 0, 28, 28).fill({ color, alpha: 0.6 }));
		if (item || equipped) {
			const frame = item?.frame ?? [1, 2, 6, 0, 5][index]!;
			const sprite = this.icon(frame, item?.glowColor);
			// `assignItemRect` crops, `ItemSlot` centres the cropped sprite in the 28x28 cell
			const offset = itemCropOffset(frame, 28, 28);
			sprite.position.set(offset.x, offset.y);
			if (!item) sprite.alpha = 0.3;
			slot.addChild(sprite);
		}
		//`ItemSlot.updateText()`: `Item.status()` (the Waterskin's `volume/MAX_VOLUME`) replaces the quantity, top-left.
		if (item?.status) {
			const status = new Label({ text: item.status, size: 6, color: 0xffffff });
			status.position.set(1, 1); slot.addChild(status);
		}
		if (item?.level && item.identified !== false) {
			const level = new Label({ text: `${item.level > 0 ? '+' : ''}${item.level}`, size: 6, color: item.level > 0 ? 0x44ff44 : 0xff4444 });
			level.anchor.set(1, 1); level.position.set(27, 27); slot.addChild(level);
		}
		if (item) {
			// IconGrid's built-in tap is intentionally a reorder gesture. Inventory selection is
			// an inspect gesture instead, so the adapter keeps this one semantic difference at
			// the item cell while keyboard confirm still goes through IconGrid.confirm().
			// A hold assigns the item to the toolbar's first free quickslot instead.
			slot.eventMode = 'static';
			addLongPress(slot, {
				onTap: () => { this.selection = index; this.activateCell(item); },
				onLongPress: () => {
					if (this.pickHandler) this.activateCell(item);
					else this.hooks?.assignToFree(item.id, item.instanceId);
				},
			});
		}
		return slot;
	}

	/** A cell's tap/confirm: in pick mode it assigns to the waiting slot, otherwise it
	 * opens the detail card like before. */
	private activateCell(item: InventoryEntry): void {
		const pick = this.pickHandler;
		if (pick) pick(item.id, item.instanceId);
		else this.showItem(item);
	}

	private draw(): void {
		const layout = bagGridLayout(this.wide);
		this.panel.removeChildren().forEach(c => c.destroy({ children: true }));
		this.panel.addChild(spdPanel(this.width_, this.height_));
		const title = new Label({ text: this.pickHandler ? t('ui.quickslotbutton.select_item') : t('port.action.bag'), size: 8, color: 0xffff44 });
		title.position.set(7, 7);
		const money = new Label({ text: String(this.gold), size: 8, color: 0xffff44 });
		money.anchor.set(1, 0); money.position.set(this.width_ - 26, 7);
		const coin = this.icon(18); coin.position.set(this.width_ - 24, 5);
		this.panel.addChild(title, money, coin);
		const carried = this.filteredCarried();
		this.entries = [...this.equipment, ...this.list.pageRows];
		while (this.entries.length < layout.padTotal) this.entries.push(null);
		//SPD v3.3.8's `WndBag` pages by `Bag` subclass rather than by filter, so these four
		//compact categories are this port's own labels (and its own category tests in
		//`filteredCarried`) - translated, not hardcoded English. The second row is Java's
		//own five sub-bags (`SeedPouch`/`ScrollHolder`/`PotionBag`/`MagicalHolster`/
		//`VelvetPouch`), filtered by `subBagFor` above.
		const filters: [InventoryFilter, string][] = [
			['all', t('port.ui.bag.all')], ['consumables', t('port.ui.bag.use')],
			['equipment', t('port.ui.bag.gear')], ['quest', t('port.ui.bag.quest')],
		];
		filters.forEach(([filter, text], index) => {
			const tab = new SpdButton({ width: 35, height: 17, text, onClick: () => {
				this.list.selectTab(filter); this.draw();
			} });
			tab.position.set(5 + index * 37, 20);
			this.panel.addChild(tab);
		});
		(['pouch_seed', 'holder_scroll', 'bag_potion', 'holster_wand', 'pouch_stone'] as const).forEach((filter, index) => {
			const tab = new SpdButton({ width: 28, height: 14, text: t(SUB_BAG_LABEL[filter]), label: { size: 5 }, onClick: () => {
				this.list.selectTab(filter); this.draw();
			} });
			tab.position.set(5 + index * 30, 38);
			this.panel.addChild(tab);
		});
		this.grid = new IconGrid({
			width: layout.gridWidth, height: layout.gridHeight, columns: layout.columns, cellSize: 29,
			items: this.entries.map((item, index) => ({
				icon: this.slotIcon(item, index), disabled: !item, quantity: item?.status ? undefined : item?.quantity,
				value: item,
			})),
			onHighlight: (cell) => { const item = cell.value as InventoryEntry | null; if (item) this.selection = this.entries.indexOf(item); },
			onSelect: (cell) => { const item = cell.value as InventoryEntry | null; if (item) { this.selection = this.entries.indexOf(item); this.activateCell(item); } },
		});
		this.grid.position.set(5, layout.gridY);
		this.panel.addChild(this.grid);
		const close = new SpdButton({ width: 20, height: 17, icon: titleIcon(runState.sprites.uiIcons, 'exit', 1), onClick: this.close });
		close.position.set(this.width_ - 26, layout.footerY); this.panel.addChild(close);
		if (carried.length > 20) {
			const pages = Math.ceil(carried.length / 20);
			for (const [step, x, text] of [[-1, 6, '<'], [1, this.width_ - 66, '>']] as const) {
				const button = new SpdButton({ width: 20, height: 17, text, onClick: () => { this.list.nextPage(step); this.draw(); } });
				button.position.set(x, layout.footerY); this.panel.addChild(button);
			}
			const count = new Label({ text: `${this.list.page + 1}/${pages}`, size: 7 }); count.position.set(40, layout.footerY + 4); this.panel.addChild(count);
		} else {
			const bag = titleIcon(runState.sprites.uiIcons, 'bag', 1); bag.position.set(9, layout.footerY + 1); this.panel.addChild(bag);
		}
		this.layout(this.vw, this.vh);
	}

	private showItem(item: InventoryEntry): void {
		this.chosen = item;
		this.detail.removeChildren().forEach(c => c.destroy({ children: true }));
		this.detail.visible = true;
		this.panel.alpha = 0.35;
		this.panel.eventMode = 'none';
		const minHeight = 120 + (item.verbs && (item.verbs.drop || item.verbs.throw) ? 18 : 0);
		this.detail.addChild(spdPanel(140, minHeight));
		const sprite = this.icon(item.frame, item.glowColor); const detailOffset = itemCropOffset(item.frame, 16, 16); sprite.position.set(8 + detailOffset.x, 9 + detailOffset.y); this.detail.addChild(sprite);
		const name = new Label({ text: item.name, size: 8, color: 0xffff44, wrapWidth: 102 }); name.position.set(28, 9); this.detail.addChild(name);
		const tierRoman = item.wealthDropTier ? ({ 1: 'I', 2: 'II', 3: 'III', 4: 'IV' } as const)[item.wealthDropTier] : '';
		// Java `RingOfWealth.java:172-187` communicates this tier with a transient flare; retain it as a compact detail label so the port's dropped item remains inspectable after pickup.
		const tierText = item.wealthDropTier ? t('port.item.wealth_drop_tier', { tier: tierRoman }) : '';
		const statText = [item.quantity > 1 ? `${item.quantity}×` : '', item.identified !== false && item.level ? `+${item.level}` : '', tierText].filter(Boolean).join('  ');
		const tierColor = item.wealthDropTier ? ({ 1: 0x00ff00, 2: 0x00aaff, 3: 0xaa00ff, 4: 0xffaa00 } as const)[item.wealthDropTier] : undefined;
		const stats = new Label({ text: statText, size: 7, ...(tierColor ? { color: tierColor } : {}) });
		stats.position.set(9, 35); this.detail.addChild(stats);
		const bag = subBagFor(item);
		let descriptionY = 46;
		if (bag) {
			const bagLabel = new Label({ text: t(SUB_BAG_LABEL[bag]), size: 6, color: 0x9999ff });
			bagLabel.position.set(9, 45); this.detail.addChild(bagLabel);
			descriptionY = 56;
		}
		let y = 46;
		if (item.description) {
			const description = new Label({ text: item.description, size: 6, wrapWidth: 122, color: 0xd0d0c0 });
			description.position.set(9, descriptionY); this.detail.addChild(description);
			y = Math.max(84, descriptionY + description.height + 3);
		}
		//`Potion.defaultAction()`: a known malevolent flask's default is THROW; drinking it moves to the guarded second row.
		const throwsByDefault = !!(this.verbs && item.verbs?.drink && item.verbs.throw);
		if (item.action) {
			const use = new SpdButton({ width: 122, height: 18, text: throwsByDefault ? t('items.item.ac_throw').toUpperCase() : item.action,
				onClick: () => { this.dismissDetail(); this.close(); if (throwsByDefault) this.verbs!.throw(item.id, item.instanceId); else this.use(item.id, item.instanceId); } });
			use.position.set(9, y); this.detail.addChild(use);
			y += 20;
		}
		//`Item.actions()`'s AC_DROP/AC_THROW: two half-width buttons under the default action (a known
		//malevolent flask offers a guarded Drink in place of Throw, which is then its default).
		const verbs = this.verbs;
		if (verbs && item.verbs && (item.verbs.drop || item.verbs.throw)) {
			const run = (fn: (id: string, instanceId?: string) => void) => () => { this.dismissDetail(); this.close(); fn(item.id, item.instanceId); };
			const buttons: { text: string; onClick: () => void }[] = [];
			if (item.verbs.drink) buttons.push({ text: t('items.potions.potion.ac_drink'), onClick: run(verbs.drink) });
			if (item.verbs.throw && !item.verbs.drink) buttons.push({ text: t('items.item.ac_throw'), onClick: run(verbs.throw) });
			if (item.verbs.drop) buttons.push({ text: t('items.item.ac_drop'), onClick: run(verbs.drop) });
			const w = buttons.length === 1 ? 122 : 59;
			buttons.forEach((b, i) => {
				const button = new SpdButton({ width: w, height: 16, text: b.text.toUpperCase(), onClick: b.onClick });
				button.position.set(9 + i * 63, y); this.detail.addChild(button);
			});
			y += 18;
		}
		const back = new SpdButton({ width: 122, height: 16, text: t('port.window.close'), onClick: () => this.dismissDetail() });
		back.position.set(9, y + (item.action || item.verbs ? 1 : 21)); this.detail.addChild(back);
		//A long `Item.info()` (stats sentence, seal paragraph) must not spill out of the card: grow the frame to the close button.
		this.detailHeight = Math.max(minHeight, back.y + 16 + 8);
		if (this.detailHeight > minHeight) { this.detail.removeChildAt(0).destroy({ children: true }); this.detail.addChildAt(spdPanel(140, this.detailHeight), 0); }
		this.layout(this.vw, this.vh);
	}

	/** A docked-pane slot tap: the same detail card the bag grid opens, without the bag behind it. */
	inspect(item: InventoryEntry): void {
		this.showItem(item);
		this.detailOnly = true;
		this.panel.visible = false;
	}

	private dismissDetail(): void {
		const closing = this.detailOnly;
		this.chosen = null; this.detail.visible = false; this.panel.alpha = 1; this.panel.eventMode = 'static';
		this.detailOnly = false; this.panel.visible = true;
		if (closing) this.close(); else this.draw();
	}

	reset(): void { this.chosen = null; this.detail.visible = false; this.panel.alpha = 1; this.panel.eventMode = 'static'; this.detailOnly = false; this.panel.visible = true; }

	handleAction(action: string): boolean {
		if (this.chosen) {
			if (action === 'cancel') this.dismissDetail();
			else if (action === 'confirm' && this.chosen.action) { const chosen = this.chosen; const id = chosen.id; const instanceId = chosen.instanceId; this.dismissDetail(); this.close(); if (this.verbs && chosen.verbs?.drink && chosen.verbs.throw) this.verbs.throw(id, instanceId); else this.use(id, instanceId); }
			return true;
		}
		if (action === 'cancel') { this.close(); return true; }
		//Port-original keyboard-navigation accessibility work (ROADMAP.md section 8 - Java has
		//no such system), fourth and final slice after the title, class-select and settings
		//screens: `menu` (bound to Tab/KeyI, and otherwise unused while the bag is open, since
		//`IconGrid.handleAction` below only consumes up/down/left/right/confirm/cancel) cycles
		//through every tab - the four category tabs and the five sub-bag pouches, in the same
		//order `createList` declares them - reusing `TabbedList.nextTab`'s own disabled-tab
		//skip rather than a hand-rolled index walk.
		if (action === 'menu') { this.list.nextTab(1); this.draw(); return true; }
		if (!this.grid) return true;
		return this.grid.handleAction(action);
	}

	layout(width: number, height: number): void {
		this.vw = width; this.vh = height;
		const zoom = Math.max(1, Math.min(3, Math.floor(Math.min((width - 16) / this.width_, (height - 16) / this.height_))));
		this.dim.clear().rect(0, 0, width, height).fill({ color: 0x000000, alpha: 0.5 });
		this.panel.scale.set(zoom); this.panel.position.set(Math.floor((width - this.width_ * zoom) / 2), Math.floor((height - this.height_ * zoom) / 2));
		this.detail.scale.set(zoom); this.detail.position.set(Math.floor((width - 140 * zoom) / 2), Math.floor((height - this.detailHeight * zoom) / 2));
	}
}
