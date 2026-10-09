// R162 evidence run, part C: the talent-upgrade STAR burst and the badge-qualified shuffle pulse. Writes tools/scratch/r162/talent-*.png
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async (game) => {
	const say = (m) => console.log(`[${game.browser}] ${m}`);
	await game.startGame();
	await game.waitFor('scene && scene.awaitingInput === true', { timeout: 20000 });
	await sleep(1500);
	say(JSON.stringify(await game.eval(`(() => { scene.talentPoints[0] = 2; scene.qualifiedForRandomVictory = true; scene.progression.level = Math.max(scene.progression.level, 3);
		scene.talentOpen = true; scene.refresh(); return { points: scene.talentPoints, level: scene.progression.level, win: !!scene.talentWindow }; })()`)));
	await sleep(600);
	await game.screenshot('tools/scratch/r162/talent-window.png');
	say('texts: ' + JSON.stringify(await game.eval(`(() => { const o = []; const w = (n) => { if (n.text !== undefined && n.visible !== false) o.push(String(n.text)); for (const c of (n.children || [])) w(c); }; w(mwg.app.stage); return o.slice(0, 40); })()`)));
	// shuffle pulse: the icon alpha follows |cos(1.5*PI*t)/2|, so two frames 250 ms apart differ
	const alphas = [];
	for (let i = 0; i < 4; i++) { alphas.push(await game.eval(`(() => { let a = null; const w = (n) => { if (n.onRender && n.children && n.children.length === 1 && n.children[0].alpha !== undefined && n.children[0].width > 10 && n.children[0].width < 20) a = n.children[0].alpha; for (const c of (n.children || [])) w(c); }; w(mwg.app.stage); return a; })()`)); await sleep(250); }
	say('shuffle icon alpha samples: ' + JSON.stringify(alphas));
	await game.screenshot('tools/scratch/r162/talent-shuffle-a.png');
	await sleep(330);
	await game.screenshot('tools/scratch/r162/talent-shuffle-b.png');
	// upgrade: tap the first tile, then the Upgrade button, and catch the STAR burst
	await game.tap(601 / 1568, 449 / 779);
	await sleep(500);
	await game.screenshot('tools/scratch/r162/talent-info.png');
	const up = await game.tapText('Amélioration de Talent|Upgrade Talent');
	say('tapped ' + JSON.stringify(up));
	await sleep(90);
	await game.screenshot('tools/scratch/r162/talent-burst-1.png');
	await sleep(160);
	await game.screenshot('tools/scratch/r162/talent-burst-2.png');
	say('rank after: ' + JSON.stringify(await game.eval('scene.talentRanks')));
	say(`console errors: ${JSON.stringify(game.consoleErrors())}`);
};
