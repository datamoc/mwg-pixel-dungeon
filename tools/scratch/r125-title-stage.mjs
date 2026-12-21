import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const env={...process.env,GIT_INDEX_FILE:path.resolve('tools/scratch/r125-title-private.idx')};
const git=(...args)=>execFileSync('git',args,{env,encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const parent=git('rev-parse','HEAD');
git('read-tree',parent);
git('apply','--cached','tools/scratch/r125-title-own.patch');
const additions=['src/items/heapInfo.ts','src/ui/objectInfoWindow.ts','tools/scratch/r125-item-info-livecheck.mjs'];
const docs=JSON.parse(fs.readFileSync('tools/scratch/r125-title-docs.json','utf8'));
for(const [file,data]of Object.entries(docs)) {
 const head=execFileSync('git',['show',`${parent}:${file}`],{encoding:'utf8',maxBuffer:32*1024*1024}).replace(/\r\n/g,'\n');
 if(head!==data.before.replace(/\r\n/g,'\n'))throw Error(`Docs changed at HEAD: ${file}`);
 const sha=execFileSync('git',['hash-object','-w','--stdin'],{input:data.after.replace(/\r\n/g,'\n'),encoding:'utf8'}).trim();
 git('update-index','--add','--cacheinfo',`100644,${sha},${file}`);
}
for(const file of additions) {
 const sha=execFileSync('git',['hash-object','-w','--stdin'],{input:fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'),encoding:'utf8'}).trim();
 git('update-index','--add','--cacheinfo',`100644,${sha},${file}`);
}
const tree=git('write-tree');
fs.writeFileSync('tools/scratch/r125-title-candidate.json',JSON.stringify({parent,tree,files:[...Object.keys(JSON.parse(fs.readFileSync('tools/scratch/r125-title-baseline.json','utf8'))),...additions,...Object.keys(docs)]}));
console.log(git('diff','--cached','--stat',parent));
console.log(`Candidate: ${tree}; parent: ${parent}`);
