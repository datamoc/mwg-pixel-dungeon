// R121: live check that the Sewers boss loop starts at the seal, not at floor entry.
// node tools/browserTest.mjs --script tools/scratch/r121-bossmusic-live.mjs
// HTMLMediaElement.play is wrapped; each started source is recorded by its data: URI length.
// sewers_boss.ogg is 636044 bytes: its inlined data: URI is 22 + ceil(636044/3)*4 chars.
const isBoss = (n) => Math.abs(n - 848081) < 60;
export default async (game) => {
	await game.startGame();
	await game.eval(`(() => { window.__aud = []; const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__aud.push(String(this.currentSrc || this.src).length); return P.call(this); }; return 1; })()`);
	await game.eval(`(() => { const s = scene; s.depth = 5; s.enterLevel(); return 1; })()`);
	await new Promise((r) => setTimeout(r, 1500));
	const atEntry = await game.eval(`window.__aud.slice()`);
	const bossAtEntry = atEntry.some(isBoss);
	console.log(`[${game.browser}] entry audio: ${JSON.stringify(atEntry)} bossLoopAtEntry=${bossAtEntry}`);
	await game.eval(`(() => { const s = scene; s.checkSewerBossSeal(); return s.sewerBossSealed; })()`);
	await new Promise((r) => setTimeout(r, 1500));
	const afterSeal = await game.eval(`window.__aud.filter(s => Math.abs(s - 848081) < 60).length`);
	const sealed = await game.eval('scene.sewerBossSealed');
	console.log(`[${game.browser}] sealed=${sealed} boss audio sources after seal: ${afterSeal}`);
	if (bossAtEntry) throw new Error('boss loop played at floor entry');
	if (!sealed) throw new Error('seal did not fire (hero not on a gooed floor?)');
	if (afterSeal < 1) throw new Error('boss loop did not start at the seal');
	if (game.consoleErrors().length) throw new Error(`console errors: ${game.consoleErrors()[0]}`);
};
