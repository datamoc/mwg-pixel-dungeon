import { readFileSync } from 'node:fs';
export default async (game) => {
	const b64 = readFileSync('src/assets/ui_boss_hp.png').toString('base64');
	console.log(await game.eval(`(async () => { const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const rows = []; for (let y = 0; y < img.height; y++) { const d = g.getImageData(30, y, 1, 1).data; rows.push(y + ':' + [...d].join(',')); } return JSON.stringify({ w: img.width, h: img.height, rows }); })()`));
};
