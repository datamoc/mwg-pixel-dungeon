import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const candidate=JSON.parse(fs.readFileSync('tools/scratch/r125-candidate.json','utf8'));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
if(git('rev-parse','HEAD')!==candidate.parent)throw new Error('HEAD changed; refresh the private candidate');
const commit=git('commit-tree',candidate.tree,'-p',candidate.parent,'-m','Add object inspection to the Look action');
git('update-ref','HEAD',commit,candidate.parent);
fs.writeFileSync('tools/scratch/r125-commit.json',JSON.stringify({...candidate,commit}));
console.log(git('show','--stat','--oneline',commit));
