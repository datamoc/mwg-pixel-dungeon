package com.shatteredpixel.shatteredpixeldungeon.items;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.HeroClass;
import com.shatteredpixel.shatteredpixeldungeon.items.armor.Armor;
import com.shatteredpixel.shatteredpixeldungeon.items.weapon.Weapon;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.watabou.utils.Random;

import java.lang.reflect.Field;

/**
 * Parity harness (ROADMAP R013, item generation), project-authored: a standalone `Generator` item stream. For each (seed, depth) it pushes a
 * generator the way `Random.pushGenerator(seed)` does, runs `Generator.fullReset()` (the run-start deck state), then draws `STREAM` consecutive
 * `Generator.random()` items - each with its own `Item.random()` draws (level, curse, enchantment) on the same stream - and dumps the class, level,
 * cursed flag, good-enchant flag and stack size of every one, so `tools/parityGeneratorTrace.ts` can replay the same stream through the port's
 * `generatorFullReset()` / `generatorRandom()`. It also dumps `STREAM` draws from each single category (`Generator.random(Category)`), which
 * exercises the per-category substreams and deck refills. Headless like the other harnesses: bare Warrior hero, empty 8x8 level, no RNG hook needed.
 */
public class GeneratorHarness {

	private static final long[] SEEDS = {1L, 2L, 3L, 4L, 5L, 6L, 7L, 8L, 9L, 10L, 11L, 12L, 42L, 123456789L};
	private static final int[] DEPTHS = {1, 3, 5, 8, 11, 16, 21, 26};
	private static final int STREAM = 120;

	private static String describe(Item item) {
		boolean good = false;
		if (item instanceof Weapon) good = ((Weapon) item).hasGoodEnchant();
		else if (item instanceof Armor) good = ((Armor) item).hasGoodGlyph();
		//Binary name minus the package: nested seed/bomb classes keep their outer name (`Sungrass$Seed`, `Bomb$DoubleBomb`).
		String full = item.getClass().getName();
		return "{\"cls\":\"" + full.substring(full.lastIndexOf('.') + 1) + "\",\"level\":" + item.level() + ",\"cursed\":" + item.cursed
			+ ",\"good\":" + good + ",\"qty\":" + item.quantity() + "}";
	}

	private static Generator.Category[] categories() throws Exception {
		return Generator.Category.values();
	}

	public static String captureOutput() {
		Hero hero = new Hero();
		hero.heroClass = HeroClass.WARRIOR;
		hero.damageInterrupt = false;
		Level level = new Level() {
			@Override protected boolean build() { return true; }
			@Override protected void createMobs() { }
			@Override protected void createItems() { }
		};
		level.setSize(8, 8);
		Dungeon.level = level;
		Dungeon.hero = hero;

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityGenerator-java\"}\n");
		for (long seed : SEEDS) {
			for (int depth : DEPTHS) {
				Dungeon.depth = depth;
				try {
					Random.pushGenerator(seed);
					try {
						Generator.fullReset();
						StringBuilder items = new StringBuilder();
						for (int i = 0; i < STREAM; i++) {
							if (i > 0) items.append(',');
							items.append(describe(Generator.random()));
						}
						out.append("{\"kind\":\"stream\",\"seed\":").append(seed).append(",\"depth\":").append(depth).append(",\"items\":[").append(items).append("]}\n");
					} finally { Random.popGenerator(); }
					for (Generator.Category cat : categories()) {
						if (cat == Generator.Category.TRINKET) continue; //a no-substream deck of trinkets the port keeps in its own module
						Random.pushGenerator(seed);
						try {
							Generator.fullReset();
							StringBuilder items = new StringBuilder();
							for (int i = 0; i < 40; i++) {
								if (i > 0) items.append(',');
								items.append(describe(Generator.random(cat)));
							}
							out.append("{\"kind\":\"category\",\"cat\":\"").append(cat.name()).append("\",\"seed\":").append(seed).append(",\"depth\":").append(depth)
								.append(",\"items\":[").append(items).append("]}\n");
						} finally { Random.popGenerator(); }
					}
				} catch (Throwable t) {
					StringBuilder msg = new StringBuilder();
					for (Throwable r = t; r != null; r = r.getCause()) {
						StackTraceElement[] st = r.getStackTrace();
						msg.append(r).append(st.length > 0 ? " @" + st[0] : "").append(" <- ");
					}
					out.append("{\"kind\":\"error\",\"seed\":").append(seed).append(",\"depth\":").append(depth).append(",\"error\":\"")
						.append(msg.toString().replace("\"", "'").replace("\\", "/")).append("\"}\n");
				}
			}
		}
		return out.toString();
	}
}
