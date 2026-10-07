import type { DungeonScene } from '../../dungeonScene';
import { showChoiceWindow } from '../../../ui/portWindows';
import { t } from '../../../i18n/index';
import { findHolyTome, type TomeBagItem } from '../../../items/holyTome';
import { BODY_FORM_COST, MIND_FORM_COST, SPIRIT_FORM_COST, tomeCastGate, tomeChargeCap } from '../../../simulation/clericSpells';
import { MWL_ARMOR_GLYPHS, MWL_MISSILE_BY_CLASS, MWL_WEAPON_ENCHANTS } from '../../../mwlContent';
import { WAND_TYPES } from '../../../items/wands';
import { TIPPED_DART_BY_SEED, tippedDartNameKey } from '../../../items/missiles';
import { parseMindEffect, storeMindFormFlow } from '../../../items/mindForm';
import type { MindFormEffect } from '../../../simulation/mindFormCast';
import { mindFormDiscoveryKey, mindFormDiscoveriesFor, markMindFormItemsDiscovered } from '../../../items/mindFormDiscovery';
import { RING_DEFS } from '../../../items/ringModifiers';
import { TRINITY_BODY_GLYPH_CLASSES } from './armorAbilityUse';

/**
 * The three Trinity imbue spells - `actors/hero/spells/BodyForm.java`/`MindForm.java`/
 * `SpiritForm.java` plus `Trinity.WndItemtypeSelect`/`WndItemConfirm` (tag `v3.3.8`).
 * Each tome cast ASSIGNS an effect to the Trinity armor ability; it does not apply it.
 * Java's order: the spell opens the discovered-type picker (enchantments+glyphs /
 * wands+thrown+tipped darts / rings+artifacts), the confirm stores the effect on the
 * Trinity instance, then `spell.onSpellCast()` runs the shared tail (invisibility
 * dispel, Satiated consume, the 2/3/4 tome charge with exp, Paladin extends, Ascended
 * counts) - no turn is spent. The apply stays the armor ability's own window
 * (`armorAbilityUse.ts`'s commit flows, which the stored options now reach from
 * `activateTrinity`'s pickers, Java's `WndUseTrinity`).
 *
 * MindForm needs no new storage: the port's `trinityMindEffect` already is Trinity's
 * stored mind item (Java keeps one `mindForm` on the ability instance; the ability's
 * "Fire the stored effect" path reads the same slot). Body and Spirit gain
 * `trinityStoredBody`/`trinityStoredSpirit`, saved and loaded like the live slots.
 */
export const trinityFormSpellsMethods = {
	/**
	 * `BodyForm/MindForm/SpiritForm.onCast()` (tag `v3.3.8`): the talent gate
	 * (`canCast()` requires it), the tome purse re-check, then the discovered-type
	 * picker for the form. `WndItemConfirm` has no equipped-duplicate refusal - Java
	 * refuses duplicates at apply time (`WndUseTrinity`), so the imbue window offers
	 * the whole modeled catalog.
	 */
	resolveTrinityFormSpell(this: DungeonScene, form: 'body' | 'mind' | 'spirit', instanceId?: string): void {
		const tome = findHolyTome(this.bag, instanceId);
		if (!tome) return;
		const talent = form === 'body' ? 'body_form' : form === 'mind' ? 'mind_form' : 'spirit_form';
		const cost = form === 'body' ? BODY_FORM_COST : form === 'mind' ? MIND_FORM_COST : SPIRIT_FORM_COST;
		if (this.talentRank(talent) <= 0
			|| tomeCastGate(tome.cursed === true, this.hero.magicImmune === true, tome.charge ?? tomeChargeCap(tome.level ?? 0), cost) !== 'ok') {
			this.say(t('port.log.tomenospell'), 'negative');
			return;
		}
		if (form === 'body') this.chooseTrinityBodyImbue(tome);
		else if (form === 'mind') this.chooseTrinityMindImbue(tome);
		else this.chooseTrinitySpiritImbue(tome);
	},

	/** `BodyForm.onCast()` -> `Trinity.WndItemtypeSelect`: the modeled positive
	 *  enchantments and supported glyphs, no equipped-duplicate filter (the refusal is
	 *  the apply-time one, `commitTrinityBodyEffect`/`commitTrinityBodyGlyph`). */
	chooseTrinityBodyImbue(this: DungeonScene, tome: TomeBagItem): void {
		const candidates = MWL_WEAPON_ENCHANTS.filter(({ curse }) => !curse);
		const glyphs = MWL_ARMOR_GLYPHS.filter(({ id, curse }) => !curse && id in TRINITY_BODY_GLYPH_CLASSES);
		if (candidates.length === 0 && glyphs.length === 0) {
			this.say('Trinity has no other supported body effect to apply.', 'warning');
			return;
		}
		showChoiceWindow(this.gameWindows, 'Body Form', 'Assign a body effect to Trinity.', [
			...candidates.map(({ id }) => ({
				label: id,
				onPick: () => { this.trinityStoredBody = `enchant:${id}`; this.commitTrinityFormImbue(tome, BODY_FORM_COST, 'bodyForm'); },
			})),
			...glyphs.map(({ id }) => ({
				label: `Glyph: ${id}`,
				onPick: () => { this.trinityStoredBody = `glyph:${id}`; this.commitTrinityFormImbue(tome, BODY_FORM_COST, 'bodyForm'); },
			})),
		]);
	},

	/** `MindForm.onCast()` -> the discovered wand/thrown catalog `chooseTrinityMindEffect`
	 *  builds (duplicated rather than shared: that group file sits at its line budget),
	 *  then the store-only pick (`storeMindFormFlow`). */
	chooseTrinityMindImbue(this: DungeonScene, tome: TomeBagItem): void {
		const allCatalog = {
			wands: WAND_TYPES.filter((type) => type !== 'warding').map((type) => ({
				value: { kind: 'wand', wandType: type, isMultiCharge: type === 'fireblast' || type === 'regrowth' } as MindFormEffect,
				label: type,
			})),
			thrown: [...MWL_MISSILE_BY_CLASS.keys()].filter((missileClass) => missileClass !== 'TippedDart').map((missileClass) => ({
				value: { kind: 'thrown', missileClass } as MindFormEffect,
				label: missileClass,
			})).concat(Object.keys(TIPPED_DART_BY_SEED).map((tippedSeed) => ({
				value: { kind: 'thrown', missileClass: 'TippedDart', tippedSeed } as MindFormEffect,
				label: t(tippedDartNameKey(tippedSeed)),
			}))),
		};
		const discovered = mindFormDiscoveriesFor(this);
		markMindFormItemsDiscovered(this, this.bag.items);
		const stored = parseMindEffect(this.trinityMindEffect);
		if (stored && [...allCatalog.wands, ...allCatalog.thrown].some((option) => mindFormDiscoveryKey(option.value) === mindFormDiscoveryKey(stored))) {
			discovered.add(mindFormDiscoveryKey(stored));
		}
		const catalog = {
			wands: allCatalog.wands.filter((option) => discovered.has(mindFormDiscoveryKey(option.value))),
			thrown: allCatalog.thrown.filter((option) => discovered.has(mindFormDiscoveryKey(option.value))),
		};
		storeMindFormFlow(this.mindFormFlowContext(0), catalog, () => this.commitTrinityFormImbue(tome, MIND_FORM_COST, 'mindForm'));
	},

	/** `SpiritForm.onCast()` -> the ring/artifact picker; the stored id mirrors
	 *  `chooseTrinitySpiritEffect`'s option ids so the stored apply dispatches to the
	 *  same commit flows. */
	chooseTrinitySpiritImbue(this: DungeonScene, tome: TomeBagItem): void {
		const options = [
			...Object.keys(RING_DEFS).map((key) => ({ id: `ring_${key}`, label: `Ring: ${key}` })),
			{ id: 'UnstableSpellbook', label: 'Unstable Spellbook' },
			{ id: 'HornOfPlenty', label: 'Horn of Plenty' },
			{ id: 'TimekeepersHourglass', label: "Timekeeper's Hourglass" },
			{ id: 'DriedRose', label: 'Dried Rose' },
			{ id: 'EtherealChains', label: 'Ethereal Chains' },
			{ id: 'MasterThievesArmband', label: "Master Thieves' Armband" },
			{ id: 'SandalsOfNature', label: 'Sandals of Nature' },
			{ id: 'TalismanOfForesight', label: 'Talisman of Foresight' },
			{ id: 'SkeletonKey', label: 'Skeleton Key' },
			{ id: 'ChaliceOfBlood', label: 'Chalice of Blood' },
			{ id: 'AlchemistsToolkit', label: "Alchemist's Toolkit" },
		];
		showChoiceWindow(this.gameWindows, 'Spirit Form', 'Assign a spirit effect to Trinity.', options.map(({ id, label }) => ({
			label,
			onPick: () => { this.trinityStoredSpirit = id; this.commitTrinityFormImbue(tome, SPIRIT_FORM_COST, 'spiritForm'); },
		})));
	},

	/** `Trinity.WndItemConfirm`'s confirm tail: the store already ran in the picker's
	 *  pick, so this is `spell.onSpellCast()` alone - invisibility dispel, Satiated
	 *  consume, then the tome charge with exp. No turn (Java's confirm spends none). */
	commitTrinityFormImbue(this: DungeonScene, tome: TomeBagItem, cost: number, spell: 'bodyForm' | 'mindForm' | 'spiritForm'): void {
		if (this.hero.buffs['invisibility']) delete this.hero.buffs['invisibility'];
		this.consumeSatiatedSpells();
		this.spendTomeForCast(tome, cost, spell);
	},

	/** `WndUseTrinity`'s Body button over the spell-imbued effect: the stored id
	 *  dispatches to the existing commit flows (their own duplicate refusals, per-effect
	 *  armor charge, buff window and turn). */
	applyStoredTrinityBody(this: DungeonScene, cost: number): void {
		const stored = this.trinityStoredBody;
		if (!stored) return;
		const kind = stored.slice(0, stored.indexOf(':'));
		const id = stored.slice(stored.indexOf(':') + 1);
		if (kind === 'enchant') this.commitTrinityBodyEffect(id, cost);
		else this.commitTrinityBodyGlyph(id, cost);
	},

	/** The stored body effect's window label. */
	trinityStoredBodyLabel(this: DungeonScene): string {
		const stored = this.trinityStoredBody ?? '';
		const id = stored.slice(stored.indexOf(':') + 1);
		return stored.startsWith('glyph:') ? `Glyph: ${id}` : id;
	},

	/** `WndUseTrinity`'s Spirit button over the spell-imbued effect: the stored id
	 *  dispatches to the same commit flow `chooseTrinitySpiritEffect` reaches. */
	applyStoredTrinitySpirit(this: DungeonScene, cost: number): void {
		const id = this.trinityStoredSpirit;
		if (!id) return;
		if (id.startsWith('ring_')) { this.commitTrinitySpiritRing(id, cost); return; }
		switch (id) {
			case 'UnstableSpellbook': this.commitTrinitySpiritSpellbook(cost); break;
			case 'HornOfPlenty': this.commitTrinitySpiritArtifact(cost, 'HornOfPlenty', 'Horn of Plenty', () => this.trinitySpiritHorn()); break;
			case 'TimekeepersHourglass': this.commitTrinitySpiritArtifact(cost, 'TimekeepersHourglass', "Timekeeper's Hourglass", () => this.trinitySpiritHourglass(), true); break;
			case 'DriedRose': this.commitTrinitySpiritArtifact(cost, 'DriedRose', 'Dried Rose', () => this.trinitySpiritRose(), true); break;
			case 'EtherealChains': this.commitTrinitySpiritArtifact(cost, 'EtherealChains', 'Ethereal Chains', () => this.trinitySpiritChains()); break;
			case 'MasterThievesArmband': this.commitTrinitySpiritArtifact(cost, 'MasterThievesArmband', "Master Thieves' Armband", () => this.trinitySpiritArmband()); break;
			case 'SandalsOfNature': this.commitTrinitySpiritArtifact(cost, 'SandalsOfNature', 'Sandals of Nature', () => this.trinitySpiritSandals()); break;
			case 'TalismanOfForesight': this.commitTrinitySpiritArtifact(cost, 'TalismanOfForesight', 'Talisman of Foresight', () => this.trinitySpiritTalisman()); break;
			case 'SkeletonKey': this.commitTrinitySpiritArtifact(cost, 'SkeletonKey', 'Skeleton Key', () => this.trinitySpiritSkeletonKey()); break;
			case 'ChaliceOfBlood': this.commitTrinitySpiritArtifact(cost, 'ChaliceOfBlood', 'Chalice of Blood', () => this.trinitySpiritChalice(), true); break;
			case 'AlchemistsToolkit': this.commitTrinitySpiritArtifact(cost, 'AlchemistsToolkit', "Alchemist's Toolkit", () => this.trinitySpiritToolkit()); break;
		}
	},
};
