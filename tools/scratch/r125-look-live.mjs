// R125 live check: the Look window's body for an unidentified potion and an unidentified
// floor weapon (unknown_desc paragraph + stats_unknown), through the real aim/examine flow.
export default async (game) => {
	const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
	await game.startGame();
	// Let the depth-entry transition ("Descente") clear before touching the map.
	await sleep(3000);
	const placed = await game.eval(`(() => {
		const h = scene.hero;
		const spots = [];
		for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
			if (dx === 0 && dy === 0) continue;
			const x = h.x + dx, y = h.y + dy;
			if (!scene.level.inside(x, y) || !scene.fov.isVisible(x, y)) continue;
			if (scene.creatureAt && scene.creatureAt(x, y)) continue;
			if (scene.groundItems.some(g => g.x === x && g.y === y)) continue;
			spots.push({ x, y });
		}
		if (spots.length < 2) return 'only ' + spots.length + ' free visible cells';
		scene.spawnGroundItem('potion', spots[0].x, spots[0].y, { id: 'potionHealing', quantity: 1, identified: false });
		scene.spawnGroundItem('weapon', spots[1].x, spots[1].y, { id: 'weaponReward', quantity: 1, level: 2, tier: 1, identified: false, sourceClass: 'shortsword' });
		return JSON.stringify({ cells: spots.length, potion: spots[0], weapon: spots[1] });
	})()`);
	console.log(`[${game.browser}] spawned ${placed}`);
	if (String(placed).startsWith('only')) throw new Error(placed);

	const readWindow = `(() => {
		const stack = scene.gameWindows;
		const w = (typeof stack.top === 'function' && stack.top()) || (stack.windows || []).at(-1);
		if (!w) return 'no window';
		const texts = [];
		const walk = (node, depth) => {
			if (!node || depth > 8) return;
			const raw = typeof node.text === 'string' ? node.text
				: typeof node.model?.text === 'string' ? node.model.text
				: typeof node._text === 'string' ? node._text : undefined;
			if (raw && raw.length) texts.push(raw);
			const kids = node.children ?? node.content?.children ?? [];
			for (const k of kids) walk(k, depth + 1);
		};
		walk(w, 0);
		return JSON.stringify(texts);
	})()`;

	const examine = (id) => `(() => {
		const heap = scene.groundItems.find(g => g.item && g.item.id === '${id}');
		if (!heap) return 'no heap ${id}';
		scene.beginLookAim();
		scene.aiming.controller.moveTo({ x: heap.x, y: heap.y });
		if (!scene.confirmAiming()) return 'confirm refused';
		return 'ok';
	})()`;

	const potionStep = await game.eval(examine('potionHealing'));
	const potionWindow = await game.eval(readWindow);
	await sleep(700);
	await game.screenshot('r125-look-unknown-potion.png');
	const weaponStep = await game.eval(examine('weaponReward'));
	const weaponWindow = await game.eval(readWindow);
	await sleep(700);
	await game.screenshot('r125-look-unknown-weapon.png');

	console.log(`[${game.browser}] potion: ${potionStep} -> ${potionWindow}`);
	console.log(`[${game.browser}] weapon: ${weaponStep} -> ${weaponWindow}`);

	const potion = JSON.parse(potionWindow);
	const weapon = JSON.parse(weaponWindow);
	// The browser picks the OS language, so assertions match the shipped catalogue in any
	// language rather than an English string: every `unknown_desc` value, and the leading
	// literal of every `stats_unknown` template ("Typically this" / "En moyenne ...").
	const { readFileSync } = await import('node:fs');
	const catalogue = readFileSync('src/generated/spdMessages.ts', 'utf8');
	const values = (key) => [...catalogue.matchAll(new RegExp(`"${key}": "((?:[^"\\\\]|\\\\.)*)"`, 'g'))].map((m) => m[1].replace(/\\'/g, "'"));
	const prefixes = (key) => [...new Set(values(key).map((s) => s.split('{')[0].replace(/_/g, '').trim()))];
	const potionBody = potion[1] ?? '';
	const weaponBody = weapon[1] ?? '';
	if (!values('items.potions.potion.unknown_desc').includes(potionBody)) {
		throw new Error(`potion body is not the family unknown_desc: ${potionWindow}`);
	}
	if (!prefixes('items.weapon.melee.meleeweapon.stats_unknown').some((p) => p.length > 8 && weaponBody.includes(p.slice(0, 18)))) {
		throw new Error(`weapon body lacks stats_unknown: ${weaponWindow}`);
	}
	if ((potion[0] ?? '').includes('+2') || (weapon[0] ?? '').includes('+2')) {
		throw new Error(`an unidentified level-2 weapon leaked its level: ${weaponWindow}`);
	}
	const errors = game.consoleErrors();
	if (errors.length) throw new Error(`console errors: ${errors[0]}`);
	console.log(`[${game.browser}] R125 look live check OK: unknown_desc paragraph + level-0 stats_unknown, no level leak`);
};
