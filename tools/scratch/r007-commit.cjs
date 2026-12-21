const cp=require('child_process'),fs=require('fs'),path=require('path');
const files=['ROADMAP.md','coverage/rows-terrain-traps-and-levelgen.md'];
const tmp=path.join('tools','scratch','r007-commit');fs.mkdirSync(tmp,{recursive:true});
for(const f of files){let s=cp.execFileSync('git',['show','HEAD:'+f],{encoding:'utf8'});
 if(f==='ROADMAP.md') s=s.replace('Weakening/Blazing/Flashing/Disintegration/GnollRockfall','Weakening/Blazing/Flashing/Disintegration');
 else s=s.replace('Residual unported producers are listed in `ROADMAP.md` R007.','Residual unported trap families are listed in `ROADMAP.md` R007. **Source audit (v3.3.8):** `GnollGeomancer.GnollRockFall.affectChar()` deals damage, applies the hero quest penalty, and paralyses survivors; it never prolongs `Trap.HazardAssistTracker`, so Gnoll RockFall is not a missing tracker producer.');
 if(!s.includes(f==='ROADMAP.md'?'Weakening/Blazing/Flashing/Disintegration).':'Gnoll RockFall is not a missing tracker producer.')) throw Error('edit failed: '+f);
 fs.writeFileSync(path.join(tmp,f.replaceAll('/','_')),s);
}
