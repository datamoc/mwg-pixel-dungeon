package com.shatteredpixel.shatteredpixeldungeon.items.wands;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.MagicImmune;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.items.rings.RingOfEnergy;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite;

/**
 * Project-authored R013 oracle (the "wands" stage): drives the real v3.3.8
 * `Wand.Charger.act()` on a bare hero and dumps the per-turn (curCharges, partialCharge)
 * curve as JSONL on stdout. `Wand.curCharges`/`maxCharges`/`partialCharge` are public;
 * the level is raised through the real `upgrade()` (so `maxCharges = min(2 + level, 10)`
 * follows exactly as in play), the holster scale factor goes through the real
 * `charge(owner, scaleFactor)` overload, and the Ring of Energy is a real equipped-style
 * `RingOfEnergy` activated on the hero (`wandChargeMultiplier` reads its buffed bonus).
 *
 * Stated reductions: no Recharging buff (its flat `0.25 * remainder()` bonus stays
 * unit-pinned), no Light Reading talent, `Regeneration.regenOn()` is never false (an
 * unlocked anonymous level), no RNG anywhere in this loop.
 *
 * Usage: WandChargerHarness (no args; the matrix is fixed below)  (JSONL on stdout)
 */
public class WandChargerHarness {

	private static final int TURNS = 600;

	private static Hero bareHero() {
		Hero hero = new Hero();
		hero.damageInterrupt = false;
		hero.HP = hero.HT = 20;
		hero.sprite = new CharSprite();
		hero.sprite.visible = false;
		return hero;
	}

	private static void emit(StringBuilder out, int level, int start, float scale, int ringLevel, boolean immune) {
		Hero hero = bareHero();
		Dungeon.hero = hero;
		Wand wand = new WandOfMagicMissile();
		for (int i = 0; i < level; i++) wand.upgrade();
		wand.curCharges = Math.min(start, wand.maxCharges);
		wand.partialCharge = 0f;
		if (ringLevel > 0) {
			RingOfEnergy ring = new RingOfEnergy();
			ring.level(ringLevel);
			ring.activate(hero);
		}
		wand.charge(hero, scale);
		if (immune) Buff.affect(hero, MagicImmune.class);
		Wand.Charger charger = hero.buff(Wand.Charger.class);
		StringBuilder rows = new StringBuilder();
		for (int t = 1; t <= TURNS; t++) {
			charger.act();
			if (t > 1) rows.append(',');
			rows.append('[').append(t).append(',').append(wand.curCharges).append(',').append(wand.partialCharge).append(']');
		}
		out.append("{\"case\":\"wand\",\"level\":").append(level)
			.append(",\"start\":").append(start)
			.append(",\"scale\":").append(scale)
			.append(",\"ring\":").append(ringLevel)
			.append(",\"immune\":").append(immune)
			.append(",\"max\":").append(wand.maxCharges)
			.append(",\"rows\":[").append(rows).append("]}\n");
	}

	public static void main(String[] args) {
		System.out.print(captureOutput());
	}

	public static String captureOutput() {
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(4, 4);
		Dungeon.level = level;
		Dungeon.branch = 0;
		Dungeon.depth = 1;
		com.shatteredpixel.shatteredpixeldungeon.SPDSettings.intro(false);

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityWandCharger-java\"}\n");

		// every level from empty, at the normal scale factor, no ring
		for (int lvl = 0; lvl <= 8; lvl++) emit(out, lvl, 0, 0.875f, 0, false);
		// the magical holster's 0.85f scale factor
		for (int lvl : new int[]{0, 2, 5}) emit(out, lvl, 0, 0.85f, 0, false);
		// mid-bar starts
		emit(out, 3, 2, 0.875f, 0, false);
		emit(out, 6, 4, 0.875f, 0, false);
		// a Ring of Energy: wandChargeMultiplier = (float) 1.175^bonus
		for (int ring : new int[]{1, 3, 6}) emit(out, 2, 0, 0.875f, ring, false);
		// MagicImmune stops the Charger's recharge() entirely (and zeroes the ring bonus)
		emit(out, 2, 0, 0.875f, 3, true);
		return out.toString();
	}
}
