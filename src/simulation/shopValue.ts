/**
 * `Item.value()` as the port's shop and score pricing reads it (tag `v3.3.8`): per-unit value times quantity, with the conditional modifiers Java's classes carry.
 * Pure over an explicit `ShopTables` (the MWL-authored unit values, missile tiers and the generated-gear pricing rule) so it can be tested without the content
 * module; `items/shopPricing.ts` supplies the tables and keeps the shelf/sell/buyback wrappers.
 */
export interface GeneratedGearValueRule {
	basePerTier: number;
	positiveAffixMultiplier: number;
	knownCurseMultiplier: number;
	identifiedLevelBase: number;
}

export interface ShopTables {
	unitValues: Readonly<Record<string, number>>;
	missileTiers: ReadonlyMap<string, number>;
	generatedGear: GeneratedGearValueRule | undefined;
}

export interface ShopItemMeta { tier?: number; level?: number; affix?: string; cursed?: boolean; cursedKnown?: boolean; seal?: boolean }

export function shopItemValue(tables: ShopTables, itemId: string, quantity = 1, identified = true, meta: ShopItemMeta = {}): number {
	if ((itemId === 'scrollUpgrade' || itemId === 'scrollTransmutation') && !identified) {
		return 30 * quantity;
	}
	if (meta.seal) return 0;
	if (itemId === 'weaponReward' || itemId === 'armorReward') {
		const rule = tables.generatedGear;
		if (!rule) throw new Error('MWL equipment value rule is missing: generatedGear');
		let price = rule.basePerTier * Math.max(1, meta.tier ?? 1);
		if (meta.affix && !meta.affix.toLowerCase().includes('curse')) price *= rule.positiveAffixMultiplier;
		if (meta.cursedKnown && (meta.cursed || meta.affix?.toLowerCase().includes('curse'))) price *= rule.knownCurseMultiplier;
		if (identified && (meta.level ?? 0) > 0) price *= (rule.identifiedLevelBase + meta.level!);
		return Math.max(1, Math.floor(price)) * quantity;
	}
	//`MissileWeapon.value()` (tag `v3.3.8`): `5 * tier * quantity`, x1.5 with a good enchant, halved when known cursed,
	//x(level+1) when the level is known, never below 1.
	const missileTier = tables.missileTiers.get(itemId);
	if (missileTier !== undefined) {
		let price = 5 * missileTier * quantity;
		if (meta.affix && !meta.affix.toLowerCase().includes('curse')) price *= 1.5;
		if (meta.cursedKnown && (meta.cursed || meta.affix?.toLowerCase().includes('curse'))) price /= 2;
		if (identified && (meta.level ?? 0) > 0) price *= meta.level! + 1;
		price = Math.max(1, Math.floor(price));
		//`ThrowingStone.value()` is `Math.round(super.value()/2f)` - half the normal missile value, rounded half up (v3.3.8). Java
		//halves the already-clamped total, so a lone +0 stone is round(5/2) = 3. The port priced it as a plain tier-1 missile (5)
		//until the R013 gear parity stage caught it.
		if (itemId === 'missile_throwingstone') price = Math.round(price / 2);
		return price;
	}
	// Ring/Wand ids are runtime-specific, so their family value is the authored fallback.
	const unitValue = itemId.startsWith('ring_') ? tables.unitValues.ring : tables.unitValues[itemId];
	return (unitValue ?? 0) * quantity;
}
