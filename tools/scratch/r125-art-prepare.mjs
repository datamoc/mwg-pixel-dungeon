import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
const root=process.cwd(), scratch=path.join(root,'tools/scratch');
const env={...process.env,GIT_INDEX_FILE:path.join(scratch,'r125-art-private.idx')};
const git=(args,options={})=>execFileSync('git',args,{cwd:root,env,...options});
const norm=s=>s.replace(/\r\n/g,'\n');
const baseline=JSON.parse(fs.readFileSync(path.join(scratch,'r125-art-baseline.json'),'utf8'));
const docs=JSON.parse(fs.readFileSync(path.join(scratch,'r125-art-docs.json'),'utf8'));
const patches=[];
function patch(file,before,after){
 fs.writeFileSync(path.join(scratch,'r125-before.tmp'),norm(before));
 fs.writeFileSync(path.join(scratch,'r125-after.tmp'),norm(after));
 const result=spawnSync('git',['diff','--no-index','--no-ext-diff','--no-prefix','--','tools/scratch/r125-before.tmp','tools/scratch/r125-after.tmp'],{cwd:root,encoding:'utf8'});
 if(result.status>1)throw new Error(result.stderr);
 if(!result.stdout)return;
 patches.push(result.stdout.split('\n').filter(line=>!line.startsWith('diff --git ')&&!line.startsWith('index ')).map(line=>line.startsWith('--- ')?`--- a/${file}`:line.startsWith('+++ ')?`+++ b/${file}`:line).join('\n'));
}
for(const [file,before] of Object.entries(baseline))patch(file,before,fs.readFileSync(path.join(root,file),'utf8'));
for(const [file,{before,after}] of Object.entries(docs))patch(file,before,after);
const parent=git(['rev-parse','HEAD'],{encoding:'utf8'}).trim();
git(['read-tree',parent]);
const patchFile=path.join(scratch,'r125-art-own.patch');fs.writeFileSync(patchFile,patches.join(''));
git(['apply','--cached',patchFile]);
const fresh=['src/assets/items-v3.3.8.png','src/content/item-info-art.mwl','src/ui/itemInfoTexture.ts','tools/importItemInfoArt.mjs','tools/scratch/r125-item-art-livecheck.mjs'];
for(const file of fresh){const blob=git(['hash-object','-w','--stdin'],{input:fs.readFileSync(path.join(root,file)),encoding:'utf8'}).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${file}`]);}
git(['diff','--cached','--check']);
const tree=git(['write-tree'],{encoding:'utf8'}).trim();
fs.writeFileSync(path.join(scratch,'r125-art-candidate.json'),JSON.stringify({parent,tree,files:[...Object.keys(baseline),...Object.keys(docs),...fresh]},null,2));
fs.writeFileSync(path.join(scratch,'r125-art-candidate.zip'),git(['archive','--format=zip',tree],{maxBuffer:100*1024*1024}));
console.log(git(['diff','--cached','--stat'],{encoding:'utf8'}));
