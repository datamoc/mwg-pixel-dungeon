package com.shatteredpixel.shatteredpixeldungeon.items;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.HeroClass;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.ClothArmor;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.LeatherArmor;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.MailArmor;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.PlateArmor;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.ScaleArmor;
import com.shatteredpixel.shatteredpixeldungeon.items.quest.Pickaxe;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.Greataxe;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.Greatshield;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.MeleeWeapon;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.RunicBlade;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.Shortsword;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.Sword;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.melee.WornShortsword;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.missiles.ThrowingKnife;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;

/**
 * Parity harness (ROADMAP R013, project-authored): reports what Java's own hero-gear
 * formulas answer for a fixed matrix of item cases, so {@code tools/parityHeroGearTrace.ts}
 * can diff them against this port's pure gear seams:
 *
 *  - {@code STRReq(int lvl)} of one plain {@link MeleeWeapon} per tier 1-5
 *    (WornShortsword/Shortsword/Sword/RunicBlade/Greatshield - no class overrides), the two
 *    overrides (Greataxe's tier+1, the quest Pickaxe's +2) and one {@link MissileWeapon}
 *    (ThrowingKnife, the -1), each at levels 0-14 with {@code masteryPotionBonus} off and on,
 *    plus every {@link Armor} tier the same way;
 *  - {@code DRMin(int lvl)}/{@code DRMax(int lvl)} of every armor tier at levels 0-14 under
 *    each {@link Armor.Augment} (NONE/DEFENSE/EVASION), covering the {@code lvl > max}
 *    collapse the EVASION augment reaches on the low tiers;
 *  - the encumbrance powers {@code Weapon.accuracyFactor}/{@code Armor.evasionFactor} divide
 *    by ({@code Math.pow(1.5, enc)}) and {@code Weapon.baseDelay}/{@code Armor.speedFactor}
 *    multiply by ({@code Math.pow(1.2, enc)}) for enc 0-8, plus {@code Hero.drRoll()}'s
 *    {@code 2*enc} armor penalty.
 *
 * Headless like LootHarness: bare Warrior hero (the compared methods never read an owner,
 * but the static initializers still want the game state present), empty 8x8 level,
 * {@code Random} untouched - this harness draws nothing, so no trace hook is armed.
 * Output is JSONL, one line per case.
 */
public class HeroGearHarness {

	private static final int MAX_LVL = 14;

	public static String captureOutput() {
		Hero hero = new Hero();
		hero.heroClass = HeroClass.WARRIOR;
		//Same headless guards as LootHarness: no UI, no sprite, no draw.
		hero.damageInterrupt = false;
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(8, 8);
		Dungeon.level = level;
		Dungeon.hero = hero;
		Dungeon.depth = 1;
		hero.pos = 0;
		//`Armor.DRMin/DRMax` read `Dungeon.isChallenged(NO_ARMOR)`: with no challenges the
		//normal formulas run, which is the half this stage compares (the port models the
		//NO_ARMOR branch separately at its scene seam).
		Dungeon.challenges = 0;

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityHeroGear-java\"}\n");

		MeleeWeapon[] plain = { new WornShortsword(), new Shortsword(), new Sword(), new RunicBlade(), new Greatshield() };
		for (MeleeWeapon w : plain) {
			for (int lvl = 0; lvl <= MAX_LVL; lvl++) {
				for (boolean mastery : new boolean[]{false, true}) {
					w.masteryPotionBonus = mastery;
					out.append(strreq("weapon", w.getClass().getSimpleName(), w.tier, lvl, mastery, w.STRReq(lvl))).append('\n');
				}
			}
		}
		//The two melee overrides: Greataxe's `STRReq(tier+1, lvl)` and the quest Pickaxe's
		//`super + 2` (tier 3 strength requirement with tier 2 damage stats).
		Greataxe greataxe = new Greataxe();
		Pickaxe pickaxe = new Pickaxe();
		for (int lvl = 0; lvl <= MAX_LVL; lvl++) {
			for (boolean mastery : new boolean[]{false, true}) {
				greataxe.masteryPotionBonus = mastery;
				pickaxe.masteryPotionBonus = mastery;
				out.append(strreq("weapon-override", "Greataxe", greataxe.tier, lvl, mastery, greataxe.STRReq(lvl))).append('\n');
				out.append(strreq("weapon-override", "Pickaxe", pickaxe.tier, lvl, mastery, pickaxe.STRReq(lvl))).append('\n');
			}
		}
		//MissileWeapon's -1 (ThrowingKnife is tier 1; the mastery -2 rides on top).
		ThrowingKnife knife = new ThrowingKnife();
		for (int lvl = 0; lvl <= MAX_LVL; lvl++) {
			for (boolean mastery : new boolean[]{false, true}) {
				knife.masteryPotionBonus = mastery;
				out.append(strreq("missile", "ThrowingKnife", knife.tier, lvl, mastery, knife.STRReq(lvl))).append('\n');
			}
		}
		//Every armor tier's STRReq.
		Armor[] armors = { new ClothArmor(), new LeatherArmor(), new MailArmor(), new ScaleArmor(), new PlateArmor() };
		for (Armor a : armors) {
			for (int lvl = 0; lvl <= MAX_LVL; lvl++) {
				for (boolean mastery : new boolean[]{false, true}) {
					a.masteryPotionBonus = mastery;
					out.append(strreq("armor", a.getClass().getSimpleName(), a.tier, lvl, mastery, a.STRReq(lvl))).append('\n');
				}
			}
		}
		//Every armor tier's DRMin/DRMax under each augment.
		for (Armor a : armors) {
			for (Armor.Augment aug : Armor.Augment.values()) {
				a.augment = aug;
				for (int lvl = 0; lvl <= MAX_LVL; lvl++) {
					out.append(armorDr(a, aug, lvl, a.DRMin(lvl), a.DRMax(lvl))).append('\n');
				}
			}
		}
		//The encumbrance powers, from the same `Math.pow` calls the factor methods make
		//(compared against the port's divisors at its own seam), and `Hero.drRoll()`'s
		//armor penalty `2 * (STRReq - STR)`.
		for (int enc = 0; enc <= 8; enc++) {
			out.append(encFactor(enc, Math.pow(1.5, enc), Math.pow(1.2, enc), 2 * enc)).append('\n');
		}

		return out.toString();
	}

	private static String strreq(String cat, String cls, int tier, int lvl, boolean mastery, int value) {
		return "{\"kind\":\"strreq\",\"cat\":\"" + cat + "\",\"cls\":\"" + cls + "\",\"tier\":" + tier
				+ ",\"lvl\":" + lvl + ",\"mastery\":" + mastery + ",\"value\":" + value + "}";
	}

	private static String armorDr(Armor a, Armor.Augment aug, int lvl, int min, int max) {
		return "{\"kind\":\"armor-dr\",\"cls\":\"" + a.getClass().getSimpleName() + "\",\"tier\":" + a.tier
				+ ",\"augment\":\"" + aug.name() + "\",\"lvl\":" + lvl + ",\"min\":" + min + ",\"max\":" + max + "}";
	}

	private static String encFactor(int enc, double accDiv, double delayMul, int drPenalty) {
		return "{\"kind\":\"enc-factor\",\"enc\":" + enc + ",\"accDiv\":" + accDiv
				+ ",\"delayMul\":" + delayMul + ",\"drPenalty\":" + drPenalty + "}";
	}
}
