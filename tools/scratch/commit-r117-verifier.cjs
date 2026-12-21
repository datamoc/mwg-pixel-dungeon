const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const run = (args, opts={}) => cp.execFileSync('git',args,{encoding:'utf8',...opts}).trim();
const base=run(['rev-parse','HEAD']);
const env={...process.env,GIT_INDEX_FILE:path.resolve('tools/scratch/r117-verifier.index')};
run(['read-tree',base],{env});
const row='| Browser verifier RPC cleanup (port-owned tooling; no Java equivalent) | `tools/browserTest.mjs`; `tools/scratch/r117-positive-livecheck.mjs` | Closed socket events reject outstanding RPC requests, allowing browser/profile/server cleanup even when Chrome exits before replying to `Browser.close`. Verified in Chrome: positive HealthTransfer heals the hero and damages the target, SuperNova waits ten ticks then spares hero/allies, GravityChaos spares their positions; screenshot inspected, no console errors, process exits successfully. The R117 harness exposes the existing generator in a disposable build copy and forces only effect-selection draws. |';
const transformations=[
 ['coverage/rows-architecture-mwg-and-simulation.md', s=>s.trimEnd()+'\n'+row+'\n'],
 ['coverage/rows-items-equipment-and-artifacts.md',s=>s.replace('Pins: `verifyCursedWandTier.mjs`, `verifyCursedWandTierDispatch.mjs`.', 'Pins: `verifyCursedWandTier.mjs`, `verifyCursedWandTierDispatch.mjs`; reproducible live gate: `node tools/scratch/r117-positive-livecheck.mjs` (HealthTransfer, delayed SuperNova and GravityChaos ally immunity).')],
 ['ROADMAP.md',s=>s.replace('The screenshot was inspected and the browser console had no errors.', 'The screenshot was inspected and the browser console had no errors. Reproducible gate: `node tools/scratch/r117-positive-livecheck.mjs`, also covering GravityChaos ally immunity and clean harness termination.')],
];
for(const [file,change] of transformations) {
 const head=cp.execFileSync('git',['show',`${base}:${file}`],{encoding:'utf8'});
 const content=change(head);
 if(content===head) throw new Error('missing anchor '+file);
 const blob=run(['hash-object','-w','--stdin'],{input:content});
 run(['update-index','--add','--cacheinfo',`100644,${blob},${file}`],{env});
 const working=fs.readFileSync(file,'utf8');
 // ROADMAP's worktree contains a stale R117 paragraph: restore just that line from HEAD.
 const updated=file==='ROADMAP.md' ? working.replace(/^- \[[ x]\] \*\*R117\*\*.*$/m,content.match(/^- \[x\] \*\*R117\*\*.*$/m)[0]) : change(working);
 fs.writeFileSync(file,updated);
}
for(const file of ['tools/browserTest.mjs','tools/scratch/r117-positive-livecheck.mjs']) {
 const blob=run(['hash-object','-w',file]);
 run(['update-index','--add','--cacheinfo',`100644,${blob},${file}`],{env});
}
const tree=run(['write-tree'],{env});
const sha=run(['commit-tree',tree,'-p',base,'-m','Fix browser verifier cleanup and pin positive cursed casts']);
run(['update-ref','HEAD',sha,base]);
console.log(sha);
