// Pins `simulation/statueReach.ts` (the port's `Statue.canAttack()` reach half) over scripted
// rays, plus the scene call site that routes through it.
// Run through `npm run test:pins`.
import { readFileSync } from 'node:fs';
import { statueCanAttackReach } from '../src/simulation/statueReach';

let failed = 0;
const check = (name: string, ok: boolean): void => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; };
const noTrace = (): never => { throw new Error('the rule traced before its cheap gates'); };
const cell = (x: number, y: number): { x: number; y: number } => ({ x, y });

// `Mob.canAttack()`'s adjacency half answers before the weapon is consulted, so no ray is drawn.
check('adjacency short-circuits with no ray', statueCanAttackReach(1, cell(4, 4), 1, noTrace) === true);
// Out-of-reach distances and a reach of 1 miss without tracing (Java's `> reach` gate first).
check('reach 1 misses a non-adjacent target without tracing', statueCanAttackReach(2, cell(5, 5), 1, noTrace) === false);
check('a distance beyond reach misses without tracing', statueCanAttackReach(3, cell(6, 6), 2, noTrace) === false);
// A clear straight ray that lands on the target inside reach passes.
check('a clear ray within reach passes', statueCanAttackReach(2, cell(5, 5), 2, () => [cell(4, 4), cell(5, 5)]) === true
	&& statueCanAttackReach(3, cell(6, 6), 3, () => [cell(4, 4), cell(5, 5), cell(6, 6)]) === true);
// A creature (or wall) in between truncates the ray short of the target, so it does not end there.
check('a ray truncated before the target fails', statueCanAttackReach(2, cell(5, 5), 2, () => [cell(4, 4)]) === false);
check('an empty ray fails', statueCanAttackReach(2, cell(5, 5), 2, () => []) === false);
// The `path.length <= reach` guard: a path that overshoots reach fails even when it ends on target.
check('a path longer than reach fails', statueCanAttackReach(2, cell(5, 5), 2, () => [cell(4, 4), cell(3, 3), cell(5, 5)]) === false);
check('the scene reach gate routes through the rule with its own ray', (() => {
	const s = readFileSync('src/scenes/dungeon/monsters/monsterAi.ts', 'utf8');
	return /return statueCanAttackReach\(\s*\n?\s*Roguelike\.chebyshevDistance\(monster, this\.hero\),\s*\n?\s*\{ x: this\.hero\.x, y: this\.hero\.y \},\s*\n?\s*monster\.reach \?\? 1,/.test(s)
		&& /\(\) => traceRayToTarget\(this\.level, \{ x: monster\.x, y: monster\.y \}/.test(s)
		&& !/path\.length <= reach/.test(s);
})());

if (failed > 0) { console.log(`verifyStatueReach: ${failed} FAILED`); process.exit(1); }
console.log('verifyStatueReach: OK');
