import {
	ALCHEMY_RECIPES, alchemyEnergyAvailable, alchemyEnergyFor, completeAlchemyRecipe, energizeCarriedToolkit, openTrinketCatalystFlow, toolkitCanEnergize,
	upgradeTrinketUnit, type AlchemyFlowContext, type AlchemyUnitRef,
} from './alchemy';
import { findAlchemyRecipes, recipeSlots, selectionFor, type AlchemyUnit, type FoundRecipe } from './alchemyFind';
import { isTrinketId, trinketUpgradeEnergyCost } from '../simulation/trinkets';
import { t } from '../i18n';
import type { AlchemyWindowView } from '../ui/alchemyWindow';

/**
 * The slot-window flow (`scenes/AlchemyScene.java`, tag `v3.3.8`): up to three carried units sit in input slots, `findAlchemyRecipes` lists
 * every recipe they satisfy as its own result row (Java's combine/output pairs), and crafting a row brews it through the same
 * `completeAlchemyRecipe` tail the old per-recipe pickers used, so energy, identification gates and result announcements are identical.
 *
 * State is just the slot refs; units stay in the bag until the craft consumes them (see `ui/alchemyWindow.ts` for the stated reductions).
 * Java's `Recipe.usableInRecipe()` keeps cursed items out of the window; here a unit is also offered only when some recipe slot could take it.
 */
export interface AlchemySlotsContext extends AlchemyFlowContext {
	/** Draws (replacing any previous draw of) the window for this view. */
	readonly showAlchemyWindow: (view: AlchemyWindowView) => void;
	readonly closeAlchemyWindow: () => void;
	/** The item-sheet frame for a bag id (appearance-aware), as the picker rows use. */
	readonly itemFrame: (id: string) => number | undefined;
	/** `AlchemyScene.showIdentify()` (`scenes/AlchemyScene.java`, tag v3.3.8): the scrapped
	 * item is identified as it goes - for potions that marks the CLASS run-wide, and the
	 * reveal is what the player reads (the port's log stands in for Java's fading name toast).
	 * Wired by the real scene so the record lands on the run's own potion set; a headless
	 * context may leave it off, in which case the log keeps the unidentified name. */
	readonly markIdentified?: (target: { id: string; instanceId?: string | undefined; identified?: boolean }) => void;
	/** `AlchemyScene.createEnergy()`'s `Assets.Sounds.LIGHTNING` (tag v3.3.8), played on every scrap. */
	readonly playSound?: (cue: string) => void;
}

const MAX_SLOTS = 3;

type BagUnit = AlchemyUnit & { quantity: number; cursed?: boolean };

/**
 * `WndEnergizeItem` (`windows/WndEnergizeItem.java`, tag `v3.3.8`) as opened from the alchemy window's `+` button: pick a carried item with
 * a positive `energyVal()`, then turn one - or the whole stack - into energy; a trinket asks for confirmation first (it is worth only 5).
 * Java's `onSelect` re-opens the selector behind its window so several stacks can be scrapped in one visit, and `AlchemyScene.showIdentify`
 * identifies an unidentified pick (fading the old name into the new); both are wired here.
 * Divergence (deliberate): Java re-opens the selector even when nothing scrappable is left (an empty bag offers nothing to pick), so this
 * port ends the visit once `some(scrappable)` fails instead of showing an empty picker.
 * Not ported: unequipping an equipped item (this port's picker only offers carried stacks - it has no equip-slot model to unequip from),
 * the fading identify *toast* (the log line names the revealed item instead), and `createEnergy()`'s bubble/spark emitter at the energy
 * count (the window simply redraws with the new total).
 */
function energizeItems(scene: AlchemySlotsContext, refresh: () => void): void {
	const energyOf = (item: { id: string; identified?: boolean }): number => alchemyEnergyFor(item.id, item.identified ?? false);
	const scrappable = (item: { id: string; quantity: number; identified?: boolean }): boolean => item.quantity > 0 && item.id !== 'alchemize' && energyOf(item) > 0;
	const rows = scene.bag.items.filter(scrappable);
	if (rows.length === 0) { scene.say(t('port.log.alchemize.nothing'), 'negative'); return; }
	const scrap = (id: string, instanceId: string | undefined, count: number): void => {
		const item = scene.bag.items.find((candidate) => candidate.quantity > 0 && candidate.id === id && (candidate.instanceId ?? undefined) === (instanceId ?? undefined));
		if (!item) return;
		const each = energyOf(item);
		const units = Math.min(count, item.quantity);
		//`showIdentify` guards on `!item.isIdentified()` before `item.identify()` - identifying
		//BEFORE the log is what Java's other branch does (`energize()` calls `item.identify()`
		//ahead of `GLog.h("You energized: " + item.name())`), so the player reads the reveal.
		scene.markIdentified?.(item);
		const name = scene.itemDisplayName(item.id, item.identified ?? false, item.instanceId);
		scene.bag.remove(item.id, units, item.instanceId);
		scene.alchemyEnergy += each * units;
		scene.playSound?.('lightning');
		scene.say(t('port.log.alchemize.energized', { item: name }), 'positive');
		scene.refreshInventoryPanel();
		refresh();
		//`WndEnergizeItem.onSelect` re-opens the item selector before it shows its window
		//(tag v3.3.8, WndEnergizeItem.java:199), so the visit continues; the port's picker
		//closes itself on a pick, so reopen here. Nothing scrappable left ends the visit
		//instead of reopening Java's now-empty selector.
		if (scene.bag.items.some(scrappable)) energizeItems(scene, refresh);
	};
	scene.openItemPicker(t('windows.wndenergizeitem.prompt'),
		rows.map((item) => ({ id: item.id, instanceId: item.instanceId, identified: item.identified, quantity: item.quantity })), (pick) => {
			const item = scene.bag.items.find((candidate) => candidate.id === pick.id && (candidate.instanceId ?? undefined) === (pick.instanceId ?? undefined));
			if (!item) return;
			const each = energyOf(item);
			if (isTrinketId(item.id)) {
				scene.openItemPicker(t('windows.wndenergizeitem.trinket_warn').replace(/_/g, ''), [
					{ id: item.id, instanceId: item.instanceId, identified: true, quantity: 1, note: t('windows.wndenergizeitem.trinket_yes') },
					{ id: 'energyCrystal', instanceId: 'no', identified: true, quantity: 1, note: t('windows.wndenergizeitem.trinket_no') },
				], (answer) => { if (answer.instanceId !== 'no') scrap(item.id, item.instanceId, item.quantity); });
				return;
			}
			if (item.quantity === 1) { scrap(item.id, item.instanceId, 1); return; }
			scene.openItemPicker(scene.itemDisplayName(item.id, item.identified ?? false, item.instanceId), [
				{ id: item.id, instanceId: `${item.instanceId ?? ''}|one`, identified: item.identified, quantity: 1, note: t('windows.wndenergizeitem.energize_1', { 0: each }) },
				{ id: item.id, instanceId: `${item.instanceId ?? ''}|all`, identified: item.identified, quantity: item.quantity, note: t('windows.wndenergizeitem.energize_all', { 0: each * item.quantity }) },
			], (choice) => scrap(item.id, item.instanceId, (choice.instanceId ?? '').endsWith('|all') ? item.quantity : 1));
		});
}

export function openAlchemySlots(scene: AlchemySlotsContext): void {
	let slots: AlchemyUnitRef[] = [];
	const sameStack = (a: AlchemyUnitRef, b: AlchemyUnitRef): boolean => a.id === b.id && (a.instanceId ?? undefined) === (b.instanceId ?? undefined);
	const bagUnit = (ref: AlchemyUnitRef): BagUnit | undefined => scene.bag.items.find((item) => item.quantity > 0 && sameStack(item, ref)) as BagUnit | undefined;
	const units = (): AlchemyUnit[] => slots.map((ref) => bagUnit(ref)).filter((unit): unit is BagUnit => unit !== undefined);
	const usedOf = (item: AlchemyUnitRef): number => slots.filter((slot) => sameStack(slot, item)).length;
	const acceptable = (unit: AlchemyUnit): boolean => ALCHEMY_RECIPES.some((recipe) => recipeSlots(recipe).some((accepts) => accepts(unit)));

	const found = (): FoundRecipe[] => {
		const current = units();
		//A slot whose stack vanished (a craft consumed it) drops out, like Java's emptied InputButton.
		if (current.length !== slots.length) slots = slots.filter((ref) => bagUnit(ref) !== undefined);
		return findAlchemyRecipes(current);
	};

	const costOf = (match: FoundRecipe): number => match.recipe.id === 'upgradeTrinket'
		? trinketUpgradeEnergyCost(match.slots[0]!.id, match.slots[0]!.level ?? 0)
		: match.recipe.energyCost;

	const render = (): void => {
		const matches = found();
		const energyRows = toolkitCanEnergize(scene);
		scene.showAlchemyWindow({
			energy: alchemyEnergyAvailable(scene),
			slots: Array.from({ length: MAX_SLOTS }, (_, index) => {
				const ref = slots[index];
				const unit = ref ? bagUnit(ref) : undefined;
				return unit ? { label: scene.itemDisplayName(unit.id, unit.identified ?? false, unit.instanceId), frame: scene.itemFrame(unit.id) } : {};
			}),
			results: [
				...matches.map((match) => ({
					label: scene.itemDisplayName(match.recipe.result.id, true) + (match.recipe.result.quantity > 1 ? ` x${match.recipe.result.quantity}` : ''),
					frame: scene.itemFrame(match.recipe.result.id),
					cost: costOf(match),
					affordable: costOf(match) <= alchemyEnergyAvailable(scene),
				})),
				...(energyRows && slots.length === 0 ? [{ label: t('scenes.alchemyscene.energize'), frame: scene.itemFrame('toolkit'), cost: 0, affordable: true }] : []),
			],
			onSlot: (index) => {
				if (slots[index]) { slots.splice(index, 1); render(); return; }
				const rows = scene.bag.items.filter((item) => item.quantity > 0 && !(item as BagUnit).cursed && usedOf(item) < item.quantity && acceptable(item as BagUnit));
				if (rows.length === 0) { scene.say(t('port.log.alchemy.noingredients'), 'negative'); return; }
				scene.openItemPicker(t('scenes.alchemyscene.select'), rows.map((item) => ({ id: item.id, instanceId: item.instanceId, identified: item.identified, quantity: item.quantity - usedOf(item) })), (pick) => {
					if (slots.length < MAX_SLOTS && bagUnit(pick)) slots.push({ id: pick.id, instanceId: pick.instanceId });
					render();
				});
			},
			onCraft: (index) => {
				const match = matches[index];
				if (!match) {
					if (energyRows) { energizeCarriedToolkit(scene); render(); }
					return;
				}
				if (match.recipe.id === 'trinketCatalyst') { scene.closeAlchemyWindow(); openTrinketCatalystFlow(scene); return; }
				if (match.recipe.id === 'upgradeTrinket') upgradeTrinketUnit(scene, { id: match.slots[0]!.id, instanceId: match.slots[0]!.instanceId });
				else completeAlchemyRecipe(scene, match.recipe, selectionFor(match));
				slots = [];
				render();
			},
			onEnergize: () => energizeItems(scene, render),
			onClose: () => scene.closeAlchemyWindow(),
		});
	};
	render();
}
