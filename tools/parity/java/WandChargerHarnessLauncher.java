package com.shatteredpixel.shatteredpixeldungeon.desktop;

import com.badlogic.gdx.ApplicationAdapter;
import com.badlogic.gdx.Gdx;
import com.badlogic.gdx.backends.lwjgl3.Lwjgl3Application;
import com.badlogic.gdx.backends.lwjgl3.Lwjgl3ApplicationConfiguration;
import com.shatteredpixel.shatteredpixeldungeon.items.wands.WandChargerHarness;

import java.io.FileWriter;
import java.io.PrintWriter;

/** Hidden GDX launcher for the project-authored wand Charger trace. */
public final class WandChargerHarnessLauncher extends ApplicationAdapter {
	@Override public void create() {
		try {
			com.watabou.noosa.Game.version = "harness";
			com.watabou.noosa.Game.versionCode = 1;
			String outFile = System.getenv().getOrDefault("WANDS_OUT", "wands_java_out.txt");
			try (PrintWriter writer = new PrintWriter(new FileWriter(outFile))) {
				writer.print(WandChargerHarness.captureOutput());
			}
			System.out.println("HARNESS_OK, wrote " + outFile);
		} catch (Throwable t) {
			t.printStackTrace();
		} finally {
			Gdx.app.exit();
		}
	}

	public static void main(String[] args) {
		Lwjgl3ApplicationConfiguration config = new Lwjgl3ApplicationConfiguration();
		config.setTitle("WandChargerHarness");
		config.setWindowedMode(64, 64);
		config.setInitialVisible(false);
		new Lwjgl3Application(new WandChargerHarnessLauncher(), config);
	}
}
