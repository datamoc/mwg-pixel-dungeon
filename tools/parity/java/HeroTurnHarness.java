package com.shatteredpixel.shatteredpixeldungeon.actors.buffs;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.watabou.utils.Bundle;

/**
 * SCRATCH / THROWAWAY - headless hero-turn driver for the TS port's end-to-turn
 * parity stage (ROADMAP R013: "end-to-end action/actor turns"). Drives the real
 * v3.3.8 `Hunger.act()`, `WellFed.act()` and `Regeneration.act()` loops on a bare
 * Warrior-shaped hero and dumps the per-turn state curves (JSONL on stdout).
 *
 * Stated reductions, mirroring the dot stage's recording conventions: the hero is a
 * bare `new Hero()` (no belongings, no trinkets - `Trinket.trinketLevel` null-guards
 * the absent belongings, so the SaltCube/Censer helpers all return their no-trinket
 * values), `damageInterrupt` is cleared like the combat harness does, and the hero
 * carries an invisible bare `CharSprite` so the starvation damage path's sprite reads
 * are safe. `Hero.interrupt()` is pure state reset headless. The LockedFloor gates
 * (`Dungeon.level.locked`, `LockedFloor.regenOn()`) never fire: the anonymous Level is
 * unlocked and no lock buff is attached, so the port's lock-clock rule stays unit-pinned
 * and this stage pins the unlocked curves. The Shadows cloak's 1.5x hunger delay and
 * the Chalice of Blood's regen delay need equipped gear; both stay unit-pinned too.
 * No RNG anywhere in these three act loops, so no seed is pushed - the matrix is
 * deterministic, like the gear/herogear stages.
 *
 * Hunger/Regeneration state is read through Java's own `storeInBundle` (their fields
 * are private; `WellFed.left` is package-visible here).
 *
 * Usage: HeroTurnHarness (no args; cases are fixed below)  (JSONL on stdout)
 */
public class HeroTurnHarness {

	private static final int HUNGER_TURNS = 449;
	private static final int HUNGER_STARVING_TURNS = 120;
	private static final int WELLFED_TURNS = 455;
	private static final int REGEN_TURNS = 120;

	private static Hero bareHero(int ht) {
		Hero hero = new Hero();
		hero.damageInterrupt = false;
		hero.HP = hero.HT = ht;
		hero.sprite = new com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite();
		hero.sprite.visible = false;
		return hero;
	}

	private static float bundleFloat(Buff buff, String key) {
		Bundle b = new Bundle();
		buff.storeInBundle(b);
		return b.getFloat(key);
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
		//`SPDSettings.intro()` defaults to TRUE (a fresh install is in the intro), and
		//`Hunger.act()` skips its whole tick during the intro - a player who finished it
		//has the setting cleared, so the harness clears it too, like the hero it drives.
		com.shatteredpixel.shatteredpixeldungeon.SPDSettings.intro(false);

		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityHeroTurn-java\"}\n");

		// Hunger: the climb 0 -> HUNGRY (300) -> 449, one turn short of the STARVING crossing.
		// The crossing itself (`hero.interrupt()` -> `GameScene.resetKeyHold()`) dereferences
		// the null headless cellSelector and aborts act() mid-assignment, so it stays
		// unit-pinned on the port side (immediate 1 damage + the level clamp); the
		// starvation curve below covers everything from 450 on, which never calls it.
		for (int ht : new int[]{20, 50, 100}) {
			Hero hero = bareHero(ht);
			Dungeon.hero = hero;
			Hunger hunger = Buff.affect(hero, Hunger.class);
			StringBuilder rows = new StringBuilder();
			for (int t = 1; t <= HUNGER_TURNS; t++) {
				hunger.act();
				if (t > 1) rows.append(',');
				rows.append('[').append(t)
					.append(',').append(bundleFloat(hunger, "level"))
					.append(',').append(bundleFloat(hunger, "partialDamage"))
					.append(',').append(hero.HP).append(']');
			}
			out.append("{\"case\":\"hunger\",\"ht\":").append(ht)
				.append(",\"rows\":[").append(rows).append("]}\n");
		}

		// Hunger from 450 on: the full starvation curve - partialDamage accumulates HT/1000
		// per turn and dumps its (int) into real `Char.damage()` - for three HTs.
		for (int ht : new int[]{20, 50, 100}) {
			Hero hero = bareHero(ht);
			Dungeon.hero = hero;
			Hunger hunger = Buff.affect(hero, Hunger.class);
			Bundle b = new Bundle();
			b.put("level", 450f);
			hunger.restoreFromBundle(b);
			StringBuilder rows = new StringBuilder();
			for (int t = 1; t <= HUNGER_STARVING_TURNS; t++) {
				hunger.act();
				if (t > 1) rows.append(',');
				rows.append('[').append(t)
					.append(',').append(bundleFloat(hunger, "level"))
					.append(',').append(bundleFloat(hunger, "partialDamage"))
					.append(',').append(hero.HP).append(']');
			}
			out.append("{\"case\":\"hunger_starving\",\"ht\":").append(ht)
				.append(",\"rows\":[").append(rows).append("]}\n");
		}

		// Hunger under WellFed: the whole act() is the skip branch, the level never climbs.
		{
			Hero hero = bareHero(20);
			Dungeon.hero = hero;
			Hunger hunger = Buff.affect(hero, Hunger.class);
			WellFed fed = Buff.affect(hero, WellFed.class);
			StringBuilder rows = new StringBuilder();
			for (int t = 1; t <= 5; t++) {
				hunger.act();
				if (t > 1) rows.append(',');
				rows.append('[').append(t)
					.append(',').append(bundleFloat(hunger, "level"))
					.append(',').append(bundleFloat(hunger, "partialDamage"))
					.append(',').append(hero.HP).append(']');
			}
			out.append("{\"case\":\"hunger_wellfed\",\"ht\":20,\"rows\":[").append(rows).append("]}\n");
		}

		// WellFed: clock 450 -> 0 with the every-18 heal while hurt, until it detaches.
		{
			Hero hero = bareHero(20);
			hero.HP = 15;
			Dungeon.hero = hero;
			//`Buff.affect` attaches with `left` unset (0) - it is the food's eat path that
			//calls `reset()` for the 450-turn clock, so the harness does too.
			WellFed fed = Buff.affect(hero, WellFed.class);
			fed.reset();
			boolean detached = false;
			StringBuilder rows = new StringBuilder();
			for (int t = 1; t <= WELLFED_TURNS && !detached; t++) {
				fed.act();
				detached = !hero.buffs().contains(fed);
				if (t > 1) rows.append(',');
				rows.append('[').append(t)
					.append(',').append(fed.left)
					.append(',').append(hero.HP).append(']');
			}
			out.append("{\"case\":\"wellfed\",\"ht\":20,\"hp\":15,\"detached\":").append(detached)
				.append(",\"rows\":[").append(rows).append("]}\n");
		}

		// Regeneration: the climb 1 -> HT; starving; at cap; dead (diactivate).
		for (Object[] c : new Object[][]{
			{"regen", 1, 0, REGEN_TURNS},
			{"regen_starving", 10, 500f, 30},
			{"regen_atcap", 50, 0, 30},
			{"regen_dead", 0, 0, 5},
		}) {
			String name = (String) c[0];
			int hp = (Integer) c[1];
			float hungerLevel = ((Number) c[2]).floatValue();
			int turns = (Integer) c[3];
			Hero hero = bareHero(50);
			hero.HP = hp;
			Dungeon.hero = hero;
			//Hero.isStarving() reads buff(Hunger.class) unguarded, so the hero always
			//carries one (like every live hero); the starving case sets its level by bundle.
			Hunger hunger = Buff.affect(hero, Hunger.class);
			if (hungerLevel > 0) {
				Bundle b = new Bundle();
				b.put("level", hungerLevel);
				hunger.restoreFromBundle(b);
			}
			Regeneration regen = Buff.affect(hero, Regeneration.class);
			StringBuilder rows = new StringBuilder();
			for (int t = 1; t <= turns; t++) {
				regen.act();
				if (t > 1) rows.append(',');
				rows.append('[').append(t)
					.append(',').append(bundleFloat(regen, "partial_regen"))
					.append(',').append(hero.HP).append(']');
			}
			out.append("{\"case\":\"").append(name)
				.append("\",\"ht\":50,\"hp\":").append(hp)
				.append(",\"rows\":[").append(rows).append("]}\n");
		}
		return out.toString();
	}
}
