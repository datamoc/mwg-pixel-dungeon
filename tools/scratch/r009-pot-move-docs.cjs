const fs=require('fs');
const f='coverage/rows-items-consumables-and-crafting.md';let s=fs.readFileSync(f,'utf8');
const old='**Not ported:** `movePot` for the Teleportation/Gateway/Disarming traps (`potMoved` exists, no trap calls it yet), the Thief / CrystalMimic carriers, and the ElixirOfHoneyedHealing recipe (R082).';
const next='**Ported (2026-10-03):** TeleportationTrap and GatewayTrap move bees with a relocated `ShatteredPot`, including Gateway heaps transferred to its linked cell; each call is pinned in `verifyCombat`. **Divergence (deliberate):** Java passes the trap cell as `movePot`\'s old position even when the moved pot heap was adjacent; this port passes the actual heap source cell so its guarding bees follow it. **Not ported:** DisarmingTrap\'s pot relocation (that trap is not in the port\'s `TrapKind`), the Thief / CrystalMimic carriers, and the ElixirOfHoneyedHealing recipe (R082).';
if(!s.includes(old)) throw Error('coverage residual not found');s=s.replace(old,next);fs.writeFileSync(f,s);
const rm='ROADMAP.md';s=fs.readFileSync(rm,'utf8');
const old2='the trap `movePot` half and the Thief/CrystalMimic carriers stay open.';
const next2='Teleportation/Gateway `movePot` follows the pot heap and its guarding bees (the port fixes Java\'s adjacent-heap source-position mismatch); DisarmingTrap `movePot` and the Thief/CrystalMimic carriers stay open.';
if(!s.includes(old2)) throw Error('roadmap text not found');s=s.replace(old2,next2);fs.writeFileSync(rm,s);
