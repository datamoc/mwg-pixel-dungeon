package com.shatteredpixel.shatteredpixeldungeon.actors.mobs;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Bleeding;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Buff;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Burning;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.Poison;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.sprites.RatSprite;
import com.watabou.utils.Random;

import java.util.ArrayList;

/**
 * SCRATCH / THROWAWAY - headless DoT tick driver for the TS port's status-effect
 * parity probe (R013). Drives the real `Burning.act()`, `Poison.act()` and
 * `Bleeding.act()` loops against a zero-armor dummy and dumps the per-tick
 * damage plus the detach tick, under fixed seeds.
 *
 * Stated reductions, mirroring the brute stage's recording sprites: the dummy is
 * a Rat subclass with `drRoll() == 0` and 10000 HP, so the dump isolates buff
 * damage from armor rolls and death branches; its sprite is a real RatSprite
 * held invisible, so the Bleeding splash branch is skipped the way an
 * off-screen mob skips it (Poison runs spriteless: its attach burst needs the
 * live `CellEmitter` pool, and `Buff` null-guards the rest). Burning runs on a
 * fresh all-dry level, so the water-detach branch never fires; Poison has no
 * RNG at all. A real (but idle)
 * `Dungeon.hero` exists only because `Char.damage()` reads its alignment for
 * non-`Char` sources; the ENEMY rat never matches it, so no aura draw or buff
 * read fires on either side.
 *
 * Buffs are attached BEFORE the seed push (attach draws nothing), so the pushed
 * generator is each case's first draw on both sides - same convention as the
 * combat harness.
 *
 * Usage: DotTickHarness (no args; cases are fixed below)  (JSONL on stdout)
 */
public class DotTickHarness {

	// Zero-armor dummy: Rat's own drRoll is super + NormalIntRange(0, 1), which would
	// pollute the per-tick damage with armor draws. Overriding to 0 isolates the buff.
	public static class DummyRat extends Rat {
		public DummyRat() {
			super();
			HT = HP = 10000;
			sprite = new RatSprite();
			sprite.visible = false;
		}
		@Override public int drRoll() {
			return 0;
		}
	}

	// { buff, start level/duration, depth (Burning scalingDepth), seed }
	private static final Object[][] CASES = {
		{"burning",  8f,   4,  1L},
		{"burning",  8f,   4,  12345L},
		{"burning",  8f,   10, 1L},
		{"burning",  8f,   20, 1L},
		{"poison",   6f,   0,  1L},
		{"bleeding", 12f,  0,  1L},
		{"bleeding", 12f,  0,  12345L},
		{"bleeding", 3f,   0,  1L},
	};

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
		//`Char.damage()` reads `Dungeon.hero.alignment` for every non-`Char` source
		//(`Char.java:853`, tag `v3.3.8`) - the buff sources here are never `Char`s -
		//so a real hero must exist; the Tengu/Goo/Brute harnesses do the same. The
		//rat dummy is ENEMY-aligned, so the aura clause short-circuits on the first
		//comparison and no aura buff is ever read.
		Dungeon.hero = new Hero();

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityDotTrace-java\"}\n");

		for (Object[] c : CASES) {
			String buff = (String) c[0];
			float start = ((Number) c[1]).floatValue();
			int depth = (Integer) c[2];
			long seed = (Long) c[3];
			Dungeon.depth = depth;

			DummyRat rat = new DummyRat();
			rat.pos = 0;
			//`Poison.attachTo` bursts `PoisonParticle.SPLASH` through the live
			//`CellEmitter` pool whenever the target has a sprite
			//(`Poison.java:90`, tag `v3.3.8`) - headless there is no pool. `Buff`
			//null-guards every `fx()` call, and `append()` ignores `attachTo`'s
			//boolean, so a spriteless poison still attaches, ticks and detaches
			//for real; only its attach burst is skipped, like an off-screen mob.
			//Bleeding keeps the sprite: its `act()` reads `sprite.visible`.
			if (buff.equals("poison")) rat.sprite = null;
			Buff held;
			if (buff.equals("burning")) {
				held = Buff.affect(rat, Burning.class);
				((Burning) held).reignite(rat, start);
			} else if (buff.equals("poison")) {
				held = Buff.affect(rat, Poison.class);
				((Poison) held).set(start);
			} else {
				held = Buff.affect(rat, Bleeding.class);
				((Bleeding) held).set(start);
			}

			Random.pushGenerator(seed);
			ArrayList<Integer> ticks = new ArrayList<>();
			boolean detached = false;
			for (int i = 0; i < 120 && !detached; i++) {
				int before = rat.HP;
				held.act();
				ticks.add(before - rat.HP);
				if (!rat.buffs().contains(held)) detached = true;
			}
			Random.popGenerator();

			StringBuilder sb = new StringBuilder();
			sb.append("{\"buff\":\"").append(buff).append("\"");
			sb.append(",\"start\":").append(start);
			sb.append(",\"depth\":").append(depth);
			sb.append(",\"seed\":\"").append(seed).append("\"");
			sb.append(",\"ticks\":[");
			for (int i = 0; i < ticks.size(); i++) {
				if (i > 0) sb.append(",");
				sb.append(ticks.get(i));
			}
			sb.append("],\"detached\":").append(detached);
			sb.append(",\"hp\":").append(rat.HP).append("}\n");
			out.append(sb);
		}
		return out.toString();
	}
}
