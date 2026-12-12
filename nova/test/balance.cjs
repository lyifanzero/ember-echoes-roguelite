const fs=require('node:fs'),{strict:assert}=require('node:assert');
const code=['data','world','skills','enemies'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n');
const simulate=new Function(code+`
return (pet,pal,seed,mode=2,risk=0,show=false)=>{
 const r=runState(pet,pal,3,risk,seed),out=[];let first;
 for(let i=1;i<=3;i++){
  r.stage=i;r.target=2+i;r.branch=seed%2;
  r.hp=Math.min(r.max,r.hp+(i===2?14:20));
  const b=combat(r);let last=r.level;
  for(let j=0;j<15000&&!b.end;j++){
   let x=Math.cos(b.t*1.32)*274+671-b.x,y=Math.sin(b.t*1.32)*176+348-b.y;
   if(mode>=2&&b.crystal){x=b.crystal.x-b.x;y=b.crystal.y-b.y}
   if(mode>=2&&b.down){x=b.core.x-b.x;y=b.core.y-b.y}
   const d=Math.max(12,Math.hypot(x,y));
   const cast=mode===2&&(b.surge||b.t%.92<.046);
   step(b,1/60,mode?x/d:0,mode?y/d:0,cast,mode===3);
   if(b.draft){
    if(!first)first=b.t;
    const k=b.draft.find(a=>a>=6)??b.draft[Math.floor(random(r)*b.draft.length)];
    if(show)console.log(i,b.t.toFixed(1),card(r,k).title,r.hp,r.kills,r.fevers);
    takeUpgrade(b,k)
   }
   b.sounds=[];
   if(!Number.isFinite(b.x+b.y+r.hp))throw Error('NaN');
  }
  if(!b.end)throw Error('Loop');
  out.push([b.end,Math.round(b.t),r.hp,r.kills,r.level,r.fevers,r.refunds,r.rescued.length,b.core?.hp]);
  if(b.end!=='next')break
 }
 return {out,first,won:out.at(-1)[0]==='win',level:r.level,rescue:r.rescued.length,refund:r.refunds,fevers:r.fevers,kills:r.kills}
}`)();
if(require.main===module){
 if(process.argv[2]==='single'){console.log(simulate(0,0,1,2,0,true));process.exit()}
 const reps=+process.argv[2]||4;
 for(const risk of [0,1])for(const mode of (risk?[2,3]:[0,1,2,3])){
  for(let p=0;p<3;p++){
   const arr=[];
   for(let seed=1;seed<=reps;seed++)for(let pal=0;pal<3;pal++)arr.push(simulate(p,pal,seed*927,mode,risk));
   const avg=k=>(arr.reduce((a,b)=>a+Number(b[k]||0),0)/arr.length).toFixed(1);
   console.log(`risk=${risk} move=${mode} pet=${p} wins=${arr.filter(x=>x.won).length}/${arr.length} clears2=${arr.filter(x=>x.out.length===3).length} hp1=${Math.round(arr.reduce((a,b)=>a+b.out[0][2],0)/arr.length)} first=${avg('first')} level=${avg('level')} rescue=${avg('rescue')} refund=${avg('refund')} fever=${avg('fevers')} kills=${avg('kills')}`)
  }
 }
}
module.exports=simulate;
