const cp=require('child_process'),fs=require('fs'),path=require('path');
const files=['src/scenes/dungeon/hero/armorAbilityUse.ts','src/scenes/dungeon/bloodBurst.ts','tools/verifyArmorAbilities.mjs','coverage/rows-ui-visual-audio-and-i18n.md','ROADMAP.md'];
const tmp=path.join('tools','scratch','r026-warpbeacon-commit');fs.mkdirSync(tmp,{recursive:true});
const get=p=>cp.execFileSync('git',['show','HEAD:'+p],{encoding:'utf8'});
let edits={};
for(const f of files.slice(0,3)) edits[f]=fs.readFileSync(f,'utf8');
let cov=get(files[3]);
cov=cov.replace('`the hit site in `combatResolution.ts`, `tools/verifyBloodSplash.ts`','`the hit sites in `combatResolution.ts` and `hero/armorAbilityUse.ts`, `tools/verifyBloodSplash.ts`');
cov=cov.replace('DeathMark, WarpBeacon, the two dart traps','DeathMark, the two dart traps');
cov=cov.replace('The `Bleeding.act()` per-tick splash is now documented in its own ported row below;', '**Ported 2026-10-03:** WarpBeacon Telefrag calls `spawnBloodBurst` before applying damage; Java passes the occupant sprite center as both origin and center (zero-angle fan), while the shared helper preserves blood colour, count, and field-of-view gating. The `Bleeding.act()` per-tick splash is documented in its own ported row below;');
if(cov===get(files[3])) throw Error('coverage edits did not apply'); edits[files[3]]=cov;
let rm=get(files[4]);
rm=rm.replace('Still open: the other `bloodBurstA` callers (Combo AoE, DeathMark, WarpBeacon, dart traps, CrystalSpire, GnollGeomancer), and bleed sources from monster/trap effects.', 'Still open: the other `bloodBurstA` callers (Combo AoE, DeathMark, dart traps, CrystalSpire, GnollGeomancer), and bleed sources from monster/trap effects.');
const needle='**Progress 2026-10-03:** the hero-side splash is wired (the hero-turn pipeline calls `spawnBleedSplash(this, this.hero)` after `tickBuffs`, pinned in `verifyCombat`).';
rm=rm.replace(needle,'**Ported 2026-10-03:** WarpBeacon Telefrag now runs the Java self-origin `bloodBurstA` before the occupant hit. Still open: other `bloodBurstA` callers (Combo AoE, DeathMark, dart traps, CrystalSpire, GnollGeomancer) and remaining bleed sources from monster/trap effects. '+needle);
if(rm===get(files[4])) throw Error('roadmap edits did not apply'); edits[files[4]]=rm;
for(const [f,s] of Object.entries(edits)){let p=path.join(tmp,f.replaceAll('/','_'));fs.writeFileSync(p,s);}
