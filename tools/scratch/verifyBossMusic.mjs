// src/bossMusic.ts
function bossFloorMusic(unsealed, locked) {
  if (locked) return "boss";
  return unsealed ? "region" : "silent";
}

// tools/verifyBossMusic.ts
import { readFileSync } from "node:fs";
var eq = (a, b, m) => {
  if (a !== b) {
    console.error(`FAIL ${m}: ${String(a)} !== ${String(b)}`);
    process.exit(1);
  }
};
eq(bossFloorMusic(false, false), "silent", "fresh boss floor is silent (Music.end())");
eq(bossFloorMusic(false, true), "boss", "sealed floor plays the boss loop");
eq(bossFloorMusic(true, false), "region", "unsealed floor returns to region music");
var src = (p) => readFileSync(`src/${p}`, "utf8");
var logic = src("scenes/dungeon/bosses/bossLogic.ts");
for (const region of ["caves", "city", "sewers", "halls"]) if (!logic.includes(`bossSealed('${region}')`)) {
  console.error(`FAIL no ${region} seal-edge music`);
  process.exit(1);
}
var monsterAi = src("scenes/dungeon/monsters/monsterAi.ts");
if (!monsterAi.includes("bossSealed('prison')")) {
  console.error("FAIL no prison FIGHT_START music");
  process.exit(1);
}
if (!monsterAi.includes("bossUnsealed(regionForDepth(depth))")) {
  console.error("FAIL unseal does not fade the loop out");
  process.exit(1);
}
if (monsterAi.includes("audio.endMusic()")) {
  console.error("FAIL unseal takes the immediate end, not the five-second fade");
  process.exit(1);
}
if (!src("scenes/dungeon/deathSaveRefresh.ts").includes("bossUnsealed('prison')")) {
  console.error("FAIL Tengu death does not fade the loop out");
  process.exit(1);
}
var audio = src("audio.ts");
if (!audio.includes("this.playMusic('theme_finale.ogg', 5)")) {
  console.error("FAIL Halls unseal does not crossfade into THEME_FINALE");
  process.exit(1);
}
if (!audio.includes("this.music.stop(5)")) {
  console.error("FAIL unseal does not fade to silence over five seconds");
  process.exit(1);
}
if (!/endMusic\(\): void \{[\s\S]*?this\.music\.stop\(0\)/.test(audio)) {
  console.error("FAIL endMusic is not Java Music.end() - an immediate stop");
  process.exit(1);
}
if (!src("scenes/dungeon/coreSpawnTiles.ts").includes("questTense, bossLocked)")) {
  console.error("FAIL entry does not pass the lock");
  process.exit(1);
}
console.log("verifyBossMusic ok");
