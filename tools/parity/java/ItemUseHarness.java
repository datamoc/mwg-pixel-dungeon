package com.shatteredpixel.shatteredpixeldungeon.items;

import com.shatteredpixel.shatteredpixeldungeon.Dungeon;
import com.shatteredpixel.shatteredpixeldungeon.actors.buffs.*;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Hero;
import com.shatteredpixel.shatteredpixeldungeon.actors.hero.Talent;
import com.shatteredpixel.shatteredpixeldungeon.items.food.Food;
import com.shatteredpixel.shatteredpixeldungeon.items.potions.Potion;
import com.shatteredpixel.shatteredpixeldungeon.items.potions.PotionOfStrength;
import com.shatteredpixel.shatteredpixeldungeon.items.scrolls.Scroll;
import com.shatteredpixel.shatteredpixeldungeon.items.scrolls.ScrollOfRecharging;
import com.shatteredpixel.shatteredpixeldungeon.levels.Level;
import com.shatteredpixel.shatteredpixeldungeon.sprites.CharSprite;
import com.watabou.noosa.particles.Emitter;
import com.watabou.utils.Bundle;
import com.watabou.utils.Random;
import java.util.LinkedHashMap;

/** Project-authored R013 oracle. Runs real execute/detach/effect/talent chains,
 * with an invisible sprite and no-op operate/emitter. The runner replaces only
 * Scroll's HeroSprite.read() presentation call in the exported oracle tree.
 * No gameplay statement is replaced; actor time is measured before scheduling. */
public final class ItemUseHarness {
    private static class TestHero extends Hero {
        float spent;
        @Override public void spend(float time) { super.spend(time); spent += time; }
    }
    private static TestHero hero(Talent talent, int rank) {
        TestHero hero = new TestHero();
        hero.HP = 5; hero.HT = 20; hero.STR = 10;
        hero.damageInterrupt = false;
        hero.sprite = new CharSprite() {
            @Override public void operate(int cell) { }
            @Override public Emitter centerEmitter() { return null; }
        };
        hero.sprite.visible = false;
        hero.talents.clear();
        LinkedHashMap<Talent, Integer> tier = new LinkedHashMap<>();
        if (rank > 0) tier.put(talent, rank);
        hero.talents.add(tier);
        Dungeon.hero = hero;
        return hero;
    }
    public static String captureOutput() {
        Level level = new Level() {
            @Override protected boolean build() { return true; }
            @Override protected void createMobs() { }
            @Override protected void createItems() { }
        };
        level.setSize(8, 8); Dungeon.level = level;
        Dungeon.depth = 1; Dungeon.branch = 0; Dungeon.challenges = 0;
        // Isolate the badge registry from the human's profile while retaining
        // the real validation calls made by PotionOfStrength.apply().
        try {
            java.lang.reflect.Field global = com.shatteredpixel.shatteredpixeldungeon.Badges.class.getDeclaredField("global");
            global.setAccessible(true); global.set(null, new java.util.HashSet<>());
        } catch (ReflectiveOperationException error) { throw new IllegalStateException(error); }
        Potion.initColors(); Scroll.initLabels();
        StringBuilder out = new StringBuilder("{\"tool\":\"parityItemUse-java\"}\n");
        for (String kind : new String[]{"food", "potionStrength", "scrollRecharging"}) {
            for (int rank = 0; rank <= 2; rank++) {
                Talent talent = kind.equals("food") ? Talent.HEARTY_MEAL
                    : kind.equals("potionStrength") ? Talent.LIQUID_WILLPOWER : Talent.INSCRIBED_POWER;
                TestHero hero = hero(talent, rank);
                Item item;
                if (kind.equals("food")) {
                    Hunger hunger = Buff.affect(hero, Hunger.class);
                    Bundle state = new Bundle(); state.put("level", 400f); hunger.restoreFromBundle(state);
                    item = new Food();
                } else if (kind.equals("potionStrength")) item = new PotionOfStrength();
                else item = new ScrollOfRecharging();
                item.quantity(2); item.collect(hero.belongings.backpack);
                Random.pushGenerator(123456789L);
                try { item.execute(hero, kind.equals("food") ? Food.AC_EAT : kind.equals("potionStrength") ? Potion.AC_DRINK : Scroll.AC_READ); }
                finally { Random.popGenerator(); }
                int remaining = 0;
                for (Item carried : hero.belongings.backpack.items) if (carried.getClass() == item.getClass()) remaining += carried.quantity();
                Hunger hunger = hero.buff(Hunger.class);
                float hungerLevel = 0;
                if (hunger != null) { Bundle state = new Bundle(); hunger.storeInBundle(state); hungerLevel = state.getFloat("level"); }
                Barrier barrier = hero.buff(Barrier.class);
                ScrollEmpower empower = hero.buff(ScrollEmpower.class);
                int zaps = 0;
                if (empower != null) { Bundle state = new Bundle(); empower.storeInBundle(state); zaps = state.getInt("left"); }
                out.append("{\"kind\":\"").append(kind).append("\",\"rank\":").append(rank)
                    .append(",\"remaining\":").append(remaining).append(",\"hp\":").append(hero.HP)
                    .append(",\"str\":").append(hero.STR).append(",\"hunger\":").append(hungerLevel)
                    .append(",\"shield\":").append(barrier == null ? 0 : barrier.shielding())
                    .append(",\"zaps\":").append(zaps).append(",\"recharging\":").append(hero.buff(Recharging.class) != null)
                    .append(",\"spent\":").append(hero.spent).append("}\n");
            }
        }
        return out.toString();
    }
}
