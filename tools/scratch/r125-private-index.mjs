import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const normalize = text => text.replace(/\r\n/g, '\n');
const git = (...args) => execFileSync('git', args, {encoding:'utf8', env:{...process.env,GIT_INDEX_FILE:path.resolve('tools/scratch/r125-private.idx')}, maxBuffer: 32*1024*1024}).trim();
const parent=git('rev-parse','HEAD');
git('read-tree',parent);
const blobs=new Map();
for(const h of JSON.parse(fs.readFileSync('tools/scratch/r125-hunks.json','utf8'))) {
 let text=blobs.get(h.path) ?? normalize(execFileSync('git',['show',`${parent}:${h.path}`],{encoding:'utf8',maxBuffer:32*1024*1024}));
 const before=normalize(h.before),after=normalize(h.after);
 if(!text.includes(before))throw new Error(`HEAD seam absent: ${h.path} (${before.slice(0,65)})`);
 text=text.replace(before,after); blobs.set(h.path,text);
}
for(const file of ['src/ui/cellObjects.ts','tools/scratch/r125-livecheck.mjs'])blobs.set(file,normalize(fs.readFileSync(file,'utf8')));
for(const [file,text]of blobs) {
 const sha=execFileSync('git',['hash-object','-w','--stdin'],{input:text,encoding:'utf8'}).trim();
 git('update-index','--add','--cacheinfo',`100644,${sha},${file}`);
}
const tree=git('write-tree');
fs.writeFileSync('tools/scratch/r125-candidate.json',JSON.stringify({parent,tree,files:[...blobs.keys()]}));
console.log(git('diff','--cached','--stat',parent));
console.log(`Candidate tree: ${tree}; parent: ${parent}`);
