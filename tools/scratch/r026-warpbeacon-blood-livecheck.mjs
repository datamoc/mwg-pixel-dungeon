// R026 live check: WarpBeacon's Java self-origin bloodBurstA appears before telefrag damage.
// Run after `npm run build`: node tools/browserTest.mjs --script tools/scratch/r026-warpbeacon-blood-livecheck.mjs
const check = (say, label, ok, detail) => {
	say(`${ok ? 'PASS' : 'FAIL'} ${label}${detail === undefined ? '' : ` -> ${JSON.stringify(detail)}`}`);
	if (!ok) globalThis.__failures = (globalThis.__failures ?? 0) + 1;
};

export default async (game) => {
	const say = (message) => console.log(`[${game.browser}] ${message}`);
	globalThis.__failures = 0;
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	const result = await game.eval(`(() => {
		const s = scene, level = s.level;
		const free = (x, y) => level.passable(x, y) && !s.creatureAt(x, y);
		let beacon = null, heroCell = null;
		for (let y = 1; y < level.height - 1 && !beacon; y++) for (let x = 1; x < level.width - 1; x++) {
			if (!free(x, y) || !s.fov.isVisible(x, y)) continue;
			const distance = Math.abs(x - s.hero.x) + Math.abs(y - s.hero.y);
			if (distance < 2 || distance > 5) continue;
			const neighbour = [[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy]) => free(x+dx,y+dy));
			if (!neighbour) continue;
			beacon = { x, y };
			heroCell = { x: x + neighbour[0], y: y + neighbour[1] };
			break;
		}
		if (!beacon) return { error: 'no visible beacon cell' };
		s['moveTo'](s.hero, heroCell);
		if (!s.fov.isVisible(beacon.x, beacon.y)) return { error: 'beacon lost visibility after hero move' };
		s['spawnMonster']('rat', beacon, false, undefined, false, undefined, false, undefined);
		const rat = s.creatures.find(c => c.kind === 'rat' && c.x === beacon.x && c.y === beacon.y);
		if (!rat) return { error: 'could not place rat on beacon' };
		rat.sleeping = true;
		s.warpBeacon = { x: beacon.x, y: beacon.y, depth: s.depth, branch: 0 };
		s.talentRanks.telefrag = 3;
		s.armorCharge = 100;
		const before = s.effectBursts.length;
		s['warpToBeacon']({ id: 'warpbeacon', classId: 'mage', baseChargeUse: 35, targeting: 'beacon', talents: [] }, s.warpBeacon);
		return { burstsBefore: before, burstsAfter: s.effectBursts.length, beacon, ratHp: rat.hp,
			heroAt: { x: s.hero.x, y: s.hero.y }, visible: s.fov.isVisible(beacon.x, beacon.y) };
	})()`);
	if (result.error) throw new Error(result.error);
	check(say, 'telefrag creates one shared blood burst for its self-origin Java call', result.burstsAfter === result.burstsBefore + 1, result);
	check(say, 'burst cell stays visible as the hero returns to the beacon', result.visible && result.heroAt.x === result.beacon.x && result.heroAt.y === result.beacon.y, result);
	await new Promise((resolve) => setTimeout(resolve, 250));
	await game.screenshot('tools/scratch/r026-warpbeacon-blood.png');
	const errors = await game.consoleErrors();
	check(say, 'no console errors', errors.length === 0, errors.slice(0, 3));
	if (globalThis.__failures) throw new Error(`${globalThis.__failures} live checks failed`);
};
