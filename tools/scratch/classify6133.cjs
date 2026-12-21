const fs = require('fs');
const lines = fs.readFileSync('tools/scratch/ts6133.txt', 'utf8').split(/\r?\n/).filter(Boolean);
let kinds = { importSpec: 0, local: 0, param: 0, type: 0, other: 0 };
const samples = { local: [], param: [], other: [] };
for (const l of lines) {
  const m = l.match(/^(.*)\((\d+),(\d+)\): error (TS\d+): (.*)$/); if (!m) { kinds.other++; continue; }
  const [, file, ln, col, code, msg] = m;
  const src = fs.readFileSync(file, 'utf8').split(/\r?\n/)[ln - 1] ?? '';
  if (code === 'TS6192') { kinds.importSpec++; continue; }
  if (/is declared but its value is never read/.test(msg)) {
    if (/^\s*import\b/.test(src)) { kinds.importSpec++; continue; }
    if (/^\s*(export )?(function|const|let)\b/.test(src) === false && /\(/.test(src)) {
      kinds.param++; if (samples.param.length < 4) samples.param.push(file + ':' + ln + ' :: ' + src.trim().slice(0, 90));
    } else {
      kinds.local++; if (samples.local.length < 6) samples.local.push(file + ':' + ln + ' :: ' + src.trim().slice(0, 90));
    }
  } else { kinds.type++; if (samples.other.length < 4) samples.other.push(file + ':' + ln + ' :: ' + src.trim().slice(0, 90)); }
}
console.log(kinds);
console.log('LOCAL SAMPLES:'); samples.local.forEach(s => console.log(' ', s));
console.log('PARAM SAMPLES:'); samples.param.forEach(s => console.log(' ', s));
console.log('TYPE SAMPLES:'); samples.other.forEach(s => console.log(' ', s));
