import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),scratch=path.join(root,'tools/scratch');
const state=JSON.parse(fs.readFileSync(path.join(scratch,'r125-art-candidate.json'),'utf8'));
const env={...process.env,GIT_INDEX_FILE:path.join(scratch,'r125-art-private.idx')};
const git=(a,o={})=>execFileSync('git',a,{cwd:root,env,...o});
if(git(['rev-parse','HEAD'],{encoding:'utf8'}).trim()!==state.parent)throw Error('HEAD advanced; refresh the private candidate');
git(['diff','--cached','--check']);
const tree=git(['write-tree'],{encoding:'utf8'}).trim();
if(tree!==state.tree)throw Error('Candidate tree changed after verification');
const commit=git(['commit-tree',tree,'-p',state.parent,'-m','Use Java item art and tight crops in inspection'],{encoding:'utf8'}).trim();
git(['update-ref','HEAD',commit,state.parent]);
console.log(git(['show','--stat','--oneline',commit],{encoding:'utf8'}));
state.commit=commit;fs.writeFileSync(path.join(scratch,'r125-art-candidate.json'),JSON.stringify(state,null,2));
for(const file of ['src/assets/items-v3.3.8.png','src/content/item-info-art.mwl','src/ui/itemInfoTexture.ts','tools/importItemInfoArt.mjs','tools/scratch/r125-item-art-livecheck.mjs']){
 const expected=git(['show',`${commit}:${file}`]);
 const actual=fs.readFileSync(path.join(root,file));
 if(file.endsWith('.png')?!actual.equals(expected):actual.toString().replace(/\r\n/g,'\n')!==expected.toString().replace(/\r\n/g,'\n'))throw Error(`Worktree mismatch: ${file}`);
}
console.log('Own files match the commit; shared index untouched.');
