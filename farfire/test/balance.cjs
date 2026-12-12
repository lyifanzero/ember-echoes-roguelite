const fs=require('node:fs')
const path=require('node:path')
const {pets,newRun,startWorld,step}=new Function(['data','world','enemies'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8')).join('\n')+'\nreturn {pets,newRun,startWorld,step}')()
function run(pet,seed,mode=1){
 const length=process.argv.includes('--long')?10:3;
 const r=newRun(pet,pets[pet].kit,length,seed),out=[];
 for(let i=1;i<=length;i++){
  r.stage=i;r.route=i===1?0:i===length?6:1+(i-2+seed)%5;
  let b=startWorld(r)
  while(!b.end){
   let x=0,y=0;
   if(mode){
    const box=b.drops.find(d=>d.type==='box'),c=b.claim&&!b.claim.got&&b.claim;
    const q=box||c||{x:640+380*Math.sin(b.t*.55),y:360+199*Math.cos(b.t*.55)};
    const d=Math.max(26,Math.hypot(q.x-b.x,q.y-b.y));x=(q.x-b.x)/d;y=(q.y-b.y)/d;
   }
   step(b,1/60,x,y);b.sounds.length=0;
   if(b.choices){
    const id=b.choices[0],g=r.gear.find(g=>g.id===id);
    if(g)g.lv++;else if(r.gear.length<6)r.gear.push({id,lv:1});
    b.choices=null;
   }
  }
  out.push([b.end,Math.round(b.t),r.hp,r.kills,r.lv,r.gear.length,b.core?.hp].join('/'));
  if(b.end==='dead')break;
  r.hp=Math.min(r.max,r.hp+14);
 }
 console.log(pet,seed,mode,out.join(' '));
}
for(let p=0;p<3;p++){run(p,754,0);for(let s=1;s<=5;s++)run(p,s)}
