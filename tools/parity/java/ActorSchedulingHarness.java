package com.shatteredpixel.shatteredpixeldungeon.actors;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite;

import java.util.ArrayList;
import java.util.List;

/**
 * Project-authored R013 oracle (the "actors" stage): drives the real v3.3.8 `Actor.process()` on
 * probe actors and dumps the order they act in as JSONL on stdout.
 *
 * `Actor.process()` is the game's actor thread: it hands control back by notifying and waiting on
 * its own thread whenever an actor's `act()` returns false (the hero waiting for input). The
 * harness runs it on a real thread and resumes it from the main thread, exactly the handshake the
 * game's scene thread performs, so the selection loop under test is Java's own (`time` first, then
 * the higher `actPriority`, no replacement of any statement).
 *
 * Probes: a hero-like actor (priority `HERO_PRIO`, yields after every act, like a hero awaiting
 * input), mob-likes (`MOB_PRIO` or the "more specific" `MOB_PRIO + 1` Java gives a few mobs), a
 * blob-like (`BLOB_PRIO`) and a buff-like (`BUFF_PRIO`). Costs go through the real
 * `Actor.spend()`, so the float32 `time` and `spendConstant`'s near-whole rounding are Java's.
 *
 * Stated reduction: two probes of the SAME priority acting at the exact same time are resolved
 * by `HashSet` iteration order in Java (unspecified, varies between runs), so the matrix never
 * schedules such a pair; priorities that differ, or times that differ, are what is compared.
 *
 * Usage: ActorSchedulingHarness (no args; the scenarios are fixed below)  (JSONL on stdout)
 */
public class ActorSchedulingHarness {

	private static final int ACTS = 160;
	private static final List<String> LOG = new ArrayList<>();

	private static class Probe extends Actor {
		final String name;
		final float[] costs;
		final boolean yields;
		int i = 0;

		Probe(String name, int priority, float[] costs, boolean yields) {
			this.name = name;
			this.actPriority = priority;
			this.costs = costs;
			this.yields = yields;
		}

		@Override protected boolean act() {
			LOG.add("[\"" + name + "\"," + Actor.now() + "]");
			spend(costs[i++ % costs.length]);
			return !yields;
		}
	}

	private static Hero bareHero() {
		Hero hero = new Hero();
		hero.damageInterrupt = false;
		hero.HP = hero.HT = 20;
		hero.sprite = new CharSprite();
		hero.sprite.visible = false;
		return hero;
	}

	private static void scenario(StringBuilder out, String name, Object[][] probes) throws InterruptedException {
		Actor.clear();
		LOG.clear();
		Actor.keepActorThreadAlive = true;
		Dungeon.hero = bareHero();
		for (Object[] p : probes) {
			Probe probe = new Probe((String) p[0], (Integer) p[1], (float[]) p[2], (Boolean) p[3]);
			Actor.addDelayed(probe, (Float) p[4]);
		}
		Thread actorThread = new Thread(Actor::process, "actor-process");
		actorThread.setDaemon(true);
		synchronized (actorThread) {
			actorThread.start();
			actorThread.wait(5000);
		}
		int guard = 0;
		while (LOG.size() < ACTS && guard++ < 10 * ACTS) {
			synchronized (actorThread) {
				actorThread.notify();
				actorThread.wait(5000);
			}
		}
		Actor.keepActorThreadAlive = false;
		synchronized (actorThread) { actorThread.notify(); }
		StringBuilder rows = new StringBuilder();
		for (int k = 0; k < Math.min(ACTS, LOG.size()); k++) {
			if (k > 0) rows.append(',');
			rows.append(LOG.get(k));
		}
		out.append("{\"scenario\":\"").append(name).append("\",\"rows\":[").append(rows).append("]}\n");
	}

	public static void main(String[] args) throws Exception {
		System.out.print(captureOutput());
	}

	public static String captureOutput() throws InterruptedException {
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
		//`Actor.process()` asks `Game.switchingScene()`, i.e. `Game.instance.requestedReset`, which the game clears
		//after its first `step()`; there is no game here, so the instance exists and the flag is cleared the same way
		try {
			com.watabou.noosa.Game game = new com.watabou.noosa.Game(null, null);
			java.lang.reflect.Field reset = com.watabou.noosa.Game.class.getDeclaredField("requestedReset");
			reset.setAccessible(true);
			reset.setBoolean(game, false);
		} catch (ReflectiveOperationException error) { throw new IllegalStateException(error); }

		final int HERO = Actor.HERO_PRIO, BLOB = Actor.BLOB_PRIO, MOB = Actor.MOB_PRIO, BUFF = Actor.BUFF_PRIO;
		StringBuilder out = new StringBuilder();
		out.append("{\"tool\":\"parityActorScheduling-java\",\"priorities\":{\"hero\":").append(HERO)
			.append(",\"blob\":").append(BLOB).append(",\"mob\":").append(MOB).append(",\"buff\":").append(BUFF).append("}}\n");

		// every priority class tied at each whole turn: hero, then blob, then mob, then buff
		scenario(out, "turn-order", new Object[][]{
			{"hero", HERO, new float[]{1f}, true, 0f},
			{"blob", BLOB, new float[]{1f}, false, 0f},
			{"mobA", MOB, new float[]{1f}, false, 0f},
			{"buff", BUFF, new float[]{1f}, false, 0f},
		});
		// a fast mob (0.5), a slow one (2) and an offset one, against a hero spending 1: the hero
		// ties the whole-turn mobs but never the half-turn one
		scenario(out, "mixed-speeds", new Object[][]{
			{"hero", HERO, new float[]{1f}, true, 0f},
			{"fast", MOB, new float[]{0.5f}, false, 0.25f},
			{"slow", MOB, new float[]{2f}, false, 0.5f},
			{"turn", MOB, new float[]{1f}, false, 0f},
		});
		// a hero whose action costs vary (move 1, search 2, a 0.5 step), mobs that start mid-turn
		scenario(out, "hero-costs", new Object[][]{
			{"hero", HERO, new float[]{1f, 2f, 0.5f, 0.5f, 1f}, true, 0f},
			{"mobA", MOB, new float[]{1f}, false, 0.25f},
			{"mobB", MOB, new float[]{1.5f}, false, 0f},
			{"buff", BUFF, new float[]{1f}, false, 0f},
		});
		// "more specific" mob priorities (MOB_PRIO + 1 acts before plain mobs on a tie) and a delayed hero
		scenario(out, "specific-priority", new Object[][]{
			{"hero", HERO, new float[]{1f}, true, 0.5f},
			{"plain", MOB, new float[]{1f}, false, 0.5f},
			{"special", MOB + 1, new float[]{1f}, false, 0.5f},
			{"buff", BUFF, new float[]{1f}, false, 0.5f},
		});
		return out.toString();
	}
}
