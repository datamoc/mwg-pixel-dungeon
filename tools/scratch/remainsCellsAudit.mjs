// Remains paste audit: which 16x16 cells of src/assets/items.png changed vs HEAD,
// and do those cells byte-match src/assets/items-v3.3.8.png (the v3.3.8 reference)?
// Run: node tools/scratch/remainsCellsAudit.mjs   (after `git show HEAD:...items.png` -> tmp)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';

function decodePng(buf) {
	if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a png');
	let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
	const idat = [];
	let palette = null, trns = null;
	while (off < buf.length) {
		const len = buf.readUInt32BE(off);
		const type = buf.toString('ascii', off + 4, off + 8);
		const data = buf.subarray(off + 8, off + 8 + len);
		if (type === 'IHDR') {
			width = data.readUInt32BE(0); height = data.readUInt32BE(4);
			bitDepth = data[8]; colorType = data[9];
			if (data[12] !== 0) throw new Error('interlaced png unsupported');
		} else if (type === 'IDAT') idat.push(data);
		else if (type === 'PLTE') palette = Buffer.from(data);
		else if (type === 'tRNS') trns = Buffer.from(data);
		off += 12 + len;
	}
	if (bitDepth !== 8) throw new Error('bit depth ' + bitDepth + ' unsupported');
	const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * channels;
	const out = Buffer.alloc(width * height * 4);
	let pos = 0;
	const prev = Buffer.alloc(stride);
	const cur = Buffer.alloc(stride);
	for (let y = 0; y < height; y++) {
		const filter = raw[pos++];
		raw.copy(cur, 0, pos, pos + stride); pos += stride;
		for (let x = 0; x < stride; x++) {
			const a = x >= channels ? cur[x - channels] : 0;
			const b = prev[x];
			const c = x >= channels ? prev[x - channels] : 0;
			let v = cur[x];
			if (filter === 1) v = (v + a) & 255;
			else if (filter === 2) v = (v + b) & 255;
			else if (filter === 3) v = (v + ((a + b) >> 1)) & 255;
			else if (filter === 4) {
				const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
				v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
			} else if (filter !== 0) throw new Error('filter ' + filter);
			cur[x] = v;
		}
		for (let x = 0; x < width; x++) {
			const si = x * channels, di = (y * width + x) * 4;
			if (colorType === 3) {
				const idx = cur[si];
				out[di] = palette[idx * 3]; out[di + 1] = palette[idx * 3 + 1]; out[di + 2] = palette[idx * 3 + 2];
				out[di + 3] = trns && idx < trns.length ? trns[idx] : 255;
			} else if (colorType === 0 || colorType === 4) {
				out[di] = out[di + 1] = out[di + 2] = cur[si];
				out[di + 3] = colorType === 4 ? cur[si + 1] : 255;
			} else {
				out[di] = cur[si]; out[di + 1] = cur[si + 1]; out[di + 2] = cur[si + 2];
				out[di + 3] = colorType === 6 ? cur[si + 3] : 255;
			}
		}
		cur.copy(prev);
	}
	return { width, height, rgba: out };
}

const CELL = 16;
function cellRgba(img, cell) {
	const cols = img.width / CELL;
	const cx = (cell % cols) * CELL, cy = Math.floor(cell / cols) * CELL;
	const out = Buffer.alloc(CELL * CELL * 4);
	for (let y = 0; y < CELL; y++) {
		const src = ((cy + y) * img.width + cx) * 4;
		img.rgba.copy(out, y * CELL * 4, src, src + CELL * 4);
	}
	return out;
}

const work = decodePng(readFileSync('src/assets/items.png'));
execSync('git show HEAD:src/assets/items.png > tools/scratch/.items-head.png');
const head = decodePng(readFileSync('tools/scratch/.items-head.png'));
console.log(`worktree ${work.width}x${work.height}  head ${head.width}x${head.height}`);
if (work.width !== head.width || work.height !== head.height) throw new Error('sheet dimensions changed!');
const total = (work.width / CELL) * (work.height / CELL);
const refPath = 'src/assets/items-v3.3.8.png';
const ref = existsSync(refPath) ? decodePng(readFileSync(refPath)) : null;
if (ref && (ref.width !== work.width || ref.height !== work.height)) console.log(`NOTE reference sheet is ${ref.width}x${ref.height}`);

const changed = [];
for (let c = 0; c < total; c++) {
	if (!cellRgba(work, c).equals(cellRgba(head, c))) changed.push(c);
}
console.log(`cells changed vs HEAD (${changed.length}): ${changed.join(', ')}`);
const inRange = (c) => (c >= 64 && c <= 69) || (c >= 80 && c <= 91);
const unexpected = changed.filter((c) => !inRange(c));
console.log(unexpected.length ? `UNEXPECTED changes outside 64-69/80-91: ${unexpected.join(', ')}` : 'no unexpected cell changes');
if (ref) {
	const bad = changed.filter((c) => !cellRgba(work, c).equals(cellRgba(ref, c)));
	console.log(bad.length ? `changed cells NOT matching reference: ${bad.join(', ')}` : 'every changed cell byte-matches items-v3.3.8.png');
	const missing = [];
	for (const c of [...Array(6).keys()].map((i) => 64 + i).concat([...Array(12).keys()].map((i) => 80 + i))) {
		if (!changed.includes(c)) missing.push(c);
		if (!cellRgba(work, c).equals(cellRgba(ref, c))) missing.push(c + ' (differs from ref)');
	}
	console.log(missing.length ? `MISSING remains/bomb cells: ${missing.join(', ')}` : 'all 6 remains cells (64-69) + bomb family (80-91) present and match v3.3.8');
}
