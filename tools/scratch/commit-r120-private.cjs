const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { tmpdir } = require('node:os');

const run = (args, options = {}) => execFileSync('git', args, { encoding: 'utf8', ...options }).trim();
let base = run(['rev-parse', 'HEAD']);
const expectedHead = base;
if (process.argv.includes('--replace-lineendings')) base = run(['rev-parse', 'HEAD^']);
const show = (path) => execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8' });
const roadmapPath = 'ROADMAP.md';
let roadmap = show(roadmapPath);
roadmap = roadmap.replace(/- \[ \] \*\*R120\*\*.*$/m,
  "- [x] **R120** _(Trinket catalyst as a pre-paint `itemsToSpawn` entry)_ **Closed 2026-10-03:** the port now performs `Level.create()`'s ordered food/Strength/Upgrade/stylus/stone/catalyst rolls before `rollLevelFeeling()` and room painting, carries the six run-level LimitedDrops counters through ascending cached floor generation, and exposes that queue to room prize lookups. `NO_SCROLLS` still advances the Upgrade count when suppressing every second queued scroll; boss and mining-branch levels skip the regular queue. The catalyst can now be claimed by the Library/Laboratory/Runestone/Treasury/Armory/ToxicGas prize paths. Queue and counter behavior is pinned by `test:level-creation-queue`; the concrete Food subclass is deliberately collapsed to the port's generic food payload after retaining Java's Generator/deck draw. See the trinket coverage row.");
if (!roadmap.includes('R120**')) throw new Error('R120 roadmap closure failed');
const dependency = '6. **R120 level-stream prize rooms claiming the trinket catalyst** (queue before painting) -> finishes the catalyst\'s Java placement.';
if (!roadmap.includes(dependency)) throw new Error('R120 dependency row missing');
roadmap = roadmap.replace(dependency, '6. **R120 level-stream prize rooms claiming the trinket catalyst** (closed 2026-10-03; queue before painting).');

const coveragePath = 'coverage/rows-items-equipment-and-artifacts.md';
let coverage = show(coveragePath);
const formula = 'one catalyst per run on floors 1-3 (`1/(4-depth)` per floor, run-scoped flag, saved);';
if (!coverage.includes(formula)) throw new Error('catalyst formula coverage text missing');
coverage = coverage.replace(formula, 'one catalyst per run from the pre-paint `Level.create()` queue (floors 1-3 use `Random.Int(4-depth) == 0`; if none dropped earlier, floor 4 is guaranteed because Java `Random.Int(max <= 0)` returns 0; the run-scoped drop flag is saved);');
const simplification = '**Simplified / not ported:** the catalyst is placed after the floor\'s ordinary heaps instead of being queued before painting, so prize rooms never claim it; the choice window commits on the pick (no confirm step);';
if (!coverage.includes(simplification)) throw new Error('old catalyst reduction row missing');
coverage = coverage.replace(simplification, "**Ported (R120, 2026-10-03):** `Level.create()` queues Food, eligible Strength/Upgrade/stylus/stones, then the catalyst before the feeling roll and room painting; the run-scoped LimitedDrops counters advance across the cached floors, and eligible prize rooms can claim the queued catalyst. **Simplified:** Java retains the concrete subclass returned by `Generator.random(FOOD)`; this port keeps that generator/deck draw but reduces it to the generic live `food` payload. The choice window commits on the pick (no confirm step);");

const docsRoot = join(tmpdir(), 'r120-private-docs');
fs.mkdirSync(docsRoot, { recursive: true });
fs.writeFileSync(join(docsRoot, 'ROADMAP.md'), roadmap);
fs.mkdirSync(join(docsRoot, 'coverage'), { recursive: true });
fs.writeFileSync(join(docsRoot, 'coverage', 'rows-items-equipment-and-artifacts.md'), coverage);
if (process.argv.includes('--preview')) {
  console.log(`Prepared docs from HEAD ${base} at ${docsRoot}; ROADMAP R120 is ${/^- \[x\] \*\*R120\*\*/m.test(roadmap) ? 'closed' : 'open'}.`);
  process.exit(0);
}

const paths = [
  'package.json', 'src/items/groundPlacement.ts', 'src/scenes/dungeon/coreSpawnTiles.ts',
  'src/scenes/dungeon/npcShopBlacksmith.ts', 'src/simulation/trinkets.ts',
  'src/spdLevelGen/cavesPainter.ts', 'src/spdLevelGen/cityPainter.ts', 'src/spdLevelGen/gameBridge.ts',
  'src/spdLevelGen/hallsPainter.ts', 'src/spdLevelGen/levelCreationQueue.ts', 'src/spdLevelGen/paintLevel.ts',
  'src/spdLevelGen/prisonPainter.ts', 'src/spdLevelGen/regularPainter.ts', 'src/spdLevelGen/sewerPainter.ts',
  'tools/verifyLevelCreationQueue.ts', roadmapPath, coveragePath,
];
const privateDir = fs.mkdtempSync(join(tmpdir(), 'r120-index-'));
const index = join(privateDir, 'index');
const env = { ...process.env, GIT_INDEX_FILE: index };
execFileSync('git', ['read-tree', base], { env });
for (const path of paths) {
  const text = path === roadmapPath ? roadmap : path === coveragePath ? coverage : fs.readFileSync(path);
  const normalized = Buffer.from((Buffer.isBuffer(text) ? text.toString('utf8') : text).replace(/\r\n/g, '\n'));
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { input: normalized, encoding: 'utf8' }).trim();
  execFileSync('git', ['update-index', '--add', '--cacheinfo', `100644,${blob},${path}`], { env });
}
const tree = execFileSync('git', ['write-tree'], { env, encoding: 'utf8' }).trim();
const commit = execFileSync('git', ['commit-tree', tree, '-p', base, '-m', 'Queue guaranteed items before level painting'], { encoding: 'utf8' }).trim();
execFileSync('git', ['update-ref', 'HEAD', commit, expectedHead]);
console.log(`BASE ${base}\nREPLACED ${expectedHead}\nCOMMIT ${commit}\n${run(['show', '--stat', '--oneline', commit])}`);
