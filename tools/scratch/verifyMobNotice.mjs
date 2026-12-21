// tools/verifyMobNotice.ts
import { readFileSync } from "node:fs";

// src/simulation/mobNotice.ts
function mobDetectionNoticed(distance, stealth, roll) {
  return roll(distance / 2 + stealth) < 1;
}

// tools/verifyMobNotice.ts
var failed = 0;
var check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
var noticed = (distance, stealth, draw) => mobDetectionNoticed(distance, stealth, () => draw);
check("a draw below 1 notices and a draw at or above 1 misses", noticed(4, 1, 0) === true && noticed(4, 1, 0.999) === true && noticed(4, 1, 1) === false && noticed(4, 1, 50) === false);
var seenRange = (distance, stealth) => {
  let seen = -1;
  mobDetectionNoticed(distance, stealth, (range) => {
    seen = range;
    return 0;
  });
  return seen;
};
check("the roll range is distance/2 + stealth", seenRange(4, 1) === 3 && seenRange(10, 0) === 5 && seenRange(1, 2) === 2.5 && seenRange(0, 0) === 0);
check("both scene acquisitions route through the shared rule with one draw each", (() => {
  const s = readFileSync("src/scenes/dungeon/actorTurnsHazards.ts", "utf8");
  return /mobDetectionNoticed\(Roguelike\.chebyshevDistance\(monster, allyTarget\),\s*\n?\s*this\.shadowCloneStealth\(allyTarget\), \(range\) => Random\.float\(range\)\)/.test(s) && /mobDetectionNoticed\(Roguelike\.chebyshevDistance\(monster, this\.hero\),\s*\n?\s*this\.heroStealth\(\), \(range\) => Random\.float\(range\)\)/.test(s) && !/Random\.float\(detectionRange\)/.test(s);
})());
if (failed > 0) {
  console.log(`verifyMobNotice: ${failed} FAILED`);
  process.exit(1);
}
console.log("verifyMobNotice: OK");
