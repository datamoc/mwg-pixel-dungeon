// Live check: the title screen's News and Changes windows show the refreshed content.
export default async (game) => {
	const collect = () => game.eval('(() => { let out = []; const walk = (n) => { if (n.text !== undefined && n.visible !== false) out.push(String(n.text)); for (const c of (n.children || [])) walk(c); }; walk(window.__MWG__.app.stage); return out; })()');
	await game.waitFor('!!window.__MWG__ && !!window.__MWG__.app', { timeout: 60000 });
	// News window
	await game.tapText('actualit|news', { timeout: 30000 });
	let texts = await collect();
	console.log('news window texts:', JSON.stringify(texts.slice(0, 4)));
	await game.screenshot('tools/scratch/news-window.png');
	if (!texts.some((t) => t.includes('coffre-fort') || t.includes('vault floor'))) throw new Error('news body did not update: ' + JSON.stringify(texts.slice(0, 3)));
	await game.tapText('fermer|close', { timeout: 10000 });
	// Changes window
	await game.tapText('changements|changes', { timeout: 30000 });
	texts = await collect();
	console.log('changes window texts:', JSON.stringify(texts.slice(0, 4)));
	await game.screenshot('tools/scratch/changes-window.png');
	if (!texts.some((t) => t.includes('Version') && t.includes('0.2.3'))) throw new Error('changes body did not update: ' + JSON.stringify(texts.slice(0, 3)));
	if (!texts.some((t) => t.includes('DeathRay') || t.includes('rayon mortel'))) throw new Error('changes body missing the changelog content');
	await game.tapText('fermer|close', { timeout: 10000 });
	const errors = game.consoleErrors();
	if (errors.length) throw new Error('console errors: ' + errors[0]);
	console.log('news/changes windows ok, no console errors');
};
