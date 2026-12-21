import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=process.cwd(),scratch=path.join(root,'tools/scratch');
const state=JSON.parse(fs.readFileSync(path.join(scratch,'r125-art-candidate.json'),'utf8'));
const env={...process.env,GIT_INDEX_FILE:path.join(scratch,'r125-art-private.idx')};
const git=(a,o={})=>execFileSync('git',a,{cwd:root,env,...o});
const generated=['src/generated/mwlContent.ts','src/generated/mwlAssets.ts','src/generated/mwlAssets.json','src/generated/mwlI18n.json','src/simulation/mwlBuffDurations.ts','src/simulation/mwlStatusImmunities.ts','src/simulation/mwlMonsterImmunities.ts','src/simulation/mwlMonsterStateStats.ts'];
for(const file of [...generated,'src/content/item-info-art.mwl','tools/importItemInfoArt.mjs']){
 const exportPrefix=JSON.stringify(path.join(scratch,'r125-art-verify')).slice(1,-1);
 const rootPrefix=JSON.stringify(root).slice(1,-1);
 let text=fs.readFileSync(path.join(scratch,'r125-art-verify',file),'utf8').replace(/\r\n/g,'\n').replaceAll(exportPrefix,rootPrefix);
 if(file==='src/generated/mwlContent.ts'){
  const parse=s=>JSON.parse(s.replace(/^export const gameData = /,'').replace(/ as const;\s*$/,''));
  const before=parse(git(['show',`${state.parent}:${file}`],{encoding:'utf8'}));
  const compiled=parse(text);
  const art=compiled.roots.find(r=>r.children?.some(n=>n.attributes?.id==='itemInfoFrames'));
  if(!art)throw Error('Missing generated art tables');
  const next=compiled.roots[compiled.roots.indexOf(art)+1];
  const index=before.roots.findIndex(r=>r.location?.file===next?.location?.file);
  if(index<0)throw Error('Missing insertion point');
  before.roots.splice(index,0,art);
  function nodes(roots){return roots.flatMap(n=>[n,...nodes(n.children??[])]);}
  const newRow=nodes(compiled.roots).find(n=>n.tag==='row'&&n.attributes?.slot==='itemInfo');
  const target=nodes(before.roots).find(n=>n.attributes?.id==='itemAssetSources');
  if(!newRow||!target)throw Error('Missing generated asset row');
  target.children.push(newRow);
  before.assets.push('assets/items-v3.3.8.png');before.assets.sort();
  text=`export const gameData = ${JSON.stringify(before,null,'\t')} as const;\n`;
  fs.writeFileSync(path.join(scratch,'r125-art-verify',file),text);
 }
 const contents=Buffer.from(text);
 const blob=git(['hash-object','-w','--stdin'],{input:contents,encoding:'utf8'}).trim();
 git(['update-index','--add','--cacheinfo',`100644,${blob},${file}`]);
}
git(['diff','--cached','--check']);
console.log(git(['diff','--cached','--stat'],{encoding:'utf8'}));
state.tree=git(['write-tree'],{encoding:'utf8'}).trim();
state.files=git(['diff','--cached','--name-only'],{encoding:'utf8'}).trim().split('\n');
fs.writeFileSync(path.join(scratch,'r125-art-candidate.json'),JSON.stringify(state,null,2));
fs.writeFileSync(path.join(scratch,'r125-art-generated.patch'),git(['diff','--cached','--',...generated],{maxBuffer:16*1024*1024}));
