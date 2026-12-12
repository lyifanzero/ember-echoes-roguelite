function makePack(whistle){
 const hero={x:624,y:388},colors=['#ffcc65','#d5a7ff','#78eaff','#ff9268','#99f18c'];
 const cut=(x,y)=>({x:clamp(x,56,1224),y:clamp(y,139,583)});
 const pets=[{x:225,y:226},{x:1080,y:226}],babies=[4,3,0],ghosts=[],foes=[],route=[],tags=[];
 const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
 const mid=(a,b,z)=>({x:a.x+(b.x-a.x)*z,y:a.y+(b.y-a.y)*z});
 function point(points,u){
  const n=clamp(u,0,.99999)*(points.length-1),j=Math.floor(n);
  return mid(points[j],points[j+1],n-j)
 }
 function nearest(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t)
 }
 function tag(pos,txt,c=ivory){
  tags.push({x:clamp(pos.x,106,1174),y:clamp(pos.y,169,575),txt,c,t:1.22})
 }
 const delay=whistle?2.52:2.08;
 let t=0,kills=0,saved=0,best=0,combo=0,points=0,serial=0,nextWave=1.4,serialWave=0,cool=0,stun=0,inv=0,heading=1,calling=false,nextPet=0,boss=null;
 let nest=whistle?{x:388,y:294}:{x:397,y:383};
 for(let i=0;i<96;i++)route.push({x:166+i*458/95,y:388-63*Math.sin(i/95*Math.PI*2),t:(i-95)/60});
 if(!whistle)pets.forEach((p,i)=>{const q=point(route,1-(i+1)/3);p.x=q.x;p.y=q.y});
 const img=i=>i<2?spr.pilots[4+i]:spr.pals[babies[i-2]];
 function add(x,y,k){foes.push({x,y,k,i:++serial,hp:k===5?12:k===3?2:1,iced:0,dust:0})}
 for(let i=0;i<16;i++){
  const f=(i%8+1)/10;
  if(whistle){const o=mid(pets[i%2],hero,(Math.floor(i/2)+1)/10);add(o.x+27*Math.cos(6*i),o.y+Math.sin(i*5)*28,i%3===0?1:0)}
  else add(193+f*436,387-Math.sin(f*TAU)*65+(i<8?15:-16),i%3===0?1:0)
 }
 function wave(){
  const n=t<14?9:t<27?12:15;
  for(let i=0;i<n&&foes.length<86;i++){
   const a=i*TAU/n+serialWave*.35;
   const p=cut(hero.x+Math.cos(a)*(398+54*Math.cos(i*47)),hero.y+Math.sin(a)*261);
   if(dist(hero,p)<148){p.x=hero.x<640?hero.x+345:hero.x-345;p.y=171+((i*57+serialWave*43)%383)}
   add(p.x,p.y,t>9&&i%6===0?3:i%4===0?1:0)
  }
  if(!boss&&t>24){add(hero.x>630?234:1012,358,5);boss=foes.at(-1);tag(boss,'重甲首领  ·  多次命中',gold)}
  serialWave++;nextWave=t+(t<20?2.12:1.75)
 }
 function rescue(){
  const p=nest;
  pets.push({...nest});tag(p,['雪团  ·  冰封','小满  ·  引爆','啾啾  ·  横扫'][saved],mint);sfx('pet');burst(p.x,p.y,mint,96,13);
  nest=null;saved++;nextPet=t+3.7
 }
 function strike(m,i,power=1){
  if(m.hp<=0)return;
  if(i===2)m.iced=1.7;
  m.hp-=power+(m.iced>0&&i===3?2:0);m.dust=.18;
  if(m.hp<=0){
   combo++;kills++;best=Math.max(best,combo);
   burst(m.x,m.y,colors[i]||gold,m.k===5?213:39,m.k===5?37:5);sfx('hit');
   if(m.k===5){sfx('boom');tag(m,'首领击破！',gold)}
  }
 }
 function cast(){
  if(cool>0||ghosts.length)return;
  const target={...hero},track=route.slice();track.push(target);
  cool=delay;inv=.9;points=0;combo=0;
  for(let i=0;i<pets.length;i++){
   const p=pets[i];
   const path=whistle?[{x:p.x,y:p.y},target]:track;
   ghosts.push({i,path,time:whistle?-.035*i:-.114*i,dur:whistle?.375:.465,hits:new Set()});
  }
  sfx('skill')
 }
 function step(dt,input){
  t+=dt;
  if(t>=nextWave)wave();
  if(!nest&&saved<3&&t>nextPet)nest=cut(hero.x>650?311:972,hero.y>370?214:485);
  for(const a of tags)a.t-=dt;
  while(tags.length&&tags[0].t<0)tags.shift();
  cool=Math.max(0,cool-dt);inv=Math.max(0,inv-dt);stun=Math.max(0,stun-dt);
  calling=(input.held||input.press)&&cool<=0;
  const speed=(stun?103:279)*dt/Math.max(1,Math.hypot(input.x,input.y));
  Object.assign(hero,cut(hero.x+input.x*speed,hero.y+input.y*speed));
  if(input.x)heading=Math.sign(input.x);
  if(!whistle){
   if(dist(route.at(-1),hero)>4.8||t-route.at(-1).t>.087)route.push({...hero,t});
   while(route.length>2&&(route.length>162||t-(route[0].t??0)>3.25))route.shift()
  }
  for(let i=0;i<pets.length;i++){
   const p=pets[i];
   if(ghosts.length)continue;
   if(!whistle){
    const q=point(route,1-(i+1)/(pets.length+1));
    const f=dist(q,hero)<60?1:0,a=TAU*i/pets.length;
    const target=cut(q.x+Math.cos(a)*f*66,q.y+Math.sin(a)*f*66);
    Object.assign(p,mid(p,target,Math.min(1,dt*14)))
   }else if(!calling){
    const phase=t*(i===1?.51:.29)+Math.PI*(i%2?-.16:1.15)+Math.floor(i/2)*1.63;
    let q=cut(640+Math.cos(phase)*(i<2?472:385),360+Math.sin(phase)*202);
    if(i===0&&nest){
     // The dog scouts past the animal, leaving a path for the player to line up.
     q=cut(nest.x+(nest.x<640?-182:182),nest.y+57*Math.sin(t*1.6)-52)
    }
    if(i===1&&boss&&boss.hp>0){
     const a=Math.atan2(boss.y-hero.y,boss.x-hero.x);
     q=cut(boss.x+Math.cos(a)*187,boss.y+Math.sin(a)*187)
    }
    const o=mid(p,q,Math.min(.17,dt*3.4));p.x=o.x;p.y=o.y
   }
  }
  if(input.release&&cool<=0){cast();calling=false}
  if(nest&&dist(hero,nest)<51)rescue();
  for(const m of foes){
   const d=dist(hero,m),slow=calling?.26:1,k=m.k;
   m.iced-=dt;m.dust-=dt;
   const a=Math.atan2(hero.y-m.y,hero.x-m.x)+Math.sin(m.i*2+t*2)*.13;
   const v=dt*(m.iced>0?9:k===5?53:k===3?68:k===1?113:88)*slow;
   m.x+=v*Math.cos(a);m.y+=v*Math.sin(a);
   if(d<(k===5?55:26)&&inv<=0&&!ghosts.length){
    inv=1.1;stun=.27;cool=Math.min(delay,cool+.31);
    sfx('pop');burst(hero.x,hero.y,red,69,11);
    for(const other of foes){const h=dist(hero,other);if(h<105){const pt=mid(hero,other,142/(h||1));Object.assign(other,cut(pt.x,pt.y))}}
   }
  }
  for(const g of ghosts){
   const {i,path,dur}=g;
   const prev=g.time;g.time+=dt;if(g.time<0||prev>=dur)continue;
   const a=point(path,prev/dur),b=point(path,g.time/dur);
   Object.assign(pets[i],b);
   const width=i===4?84:i===1?54:44;
   if(nest&&nearest(nest,a,b)<width+15)rescue();
   for(const m of foes)if(m.hp>0&&!g.hits.has(m)&&nearest(m,a,b)<width+(m.k===5?45:9)){
    g.hits.add(m);strike(m,i);
    if(i===3){burst(m.x,m.y,colors[i],86,4);for(const e of foes)if(e!==m&&dist(e,m)<78)strike(e,i)}
   }
   if(g.time>=dur){
    burst(b.x,b.y,colors[i],87,10);
    if(i===ghosts.length-1)for(const m of foes)if(dist(b,m)<94)strike(m,i,2)
   }
  }
  if(ghosts.length&&ghosts.every(g=>g.time>=g.dur)){
   const dest=ghosts[0].path.at(-1);
   burst(dest.x,dest.y,gold,139,16);sfx('boom');points=combo;
   if(points)tag({x:dest.x,y:dest.y-69},points+' 连破'+(points>=9?'！':''),gold);
   ghosts.length=0
  }
  for(let j=foes.length-1;j>=0;j--)if(foes[j].hp<=0)foes.splice(j,1)
 }
 function trail(path,c,glow){
  ctx.save();ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);for(const a of path)ctx.lineTo(a.x,a.y);
  ctx.strokeStyle=c+(glow?'39':'14');ctx.lineWidth=glow?46:17;ctx.stroke();ctx.strokeStyle=c+(glow?'f0':'94');ctx.lineWidth=glow?4:2.6;ctx.setLineDash([11,7]);ctx.lineDashOffset=-t*57;ctx.stroke();ctx.restore()
 }
 function draw(){
  const hot=calling||cool<=0;
  if(!ghosts.length){
   if(!whistle)trail([...route,hero],mint,calling);
   else for(let i=0;i<pets.length;i++)trail([pets[i],hero],colors[i],calling)
  }
  for(const m of foes){
   const {x,y,k}=m,w=k===5?134:k===3?69:47;
   oval(x,y+w*.24,w*.36,w*.08,'#0003');
   if(m.dust>0||m.iced>0)halo(x,y,49,m.iced>0?snow:gold);
   stamp(spr.foes[k],x,y+Math.sin(t*5+m.i)*3,w,w,Math.sin(t*4+m.i)*.045,x<hero.x);
   if(m.iced>0)arc(x,y,w*.42,snow,2);
   if(k===5){pill(x-54,y-62,108,9,'#091d32');pill(x-54,y-62,m.hp*9,9,red)}
   if(calling){
    const hit=whistle?pets.some(p=>nearest(m,p,hero)<58):route.some(p=>dist(p,m)<58);
    if(hit)arc(x,y,w*.55,ivory,2.2)
   }
  }
  if(nest){
   const x=nest.x,y=nest.y;
   halo(x,y,89,mint,.52);arc(x,y,42+Math.sin(t*6)*4,mint,2.8);stamp(spr.pals[babies[saved]],x,y,58);
   const v=y<205?y+62:y-60;
   textAt('接走'+['雪团','小满','啾啾'][saved],x,v,18,mint,'center',850,4)
  }
  for(const g of ghosts)if(g.time>0&&g.time<g.dur){
   const f=g.time/g.dur;
   for(let j=1;j<=9;j++){
    const p=point(g.path,f-.03*j),q=point(g.path,f-.03*(j-1));
    line(p.x,p.y,q.x,q.y,colors[g.i]+'aa',35-3.4*j);line(p.x,p.y,q.x,q.y,ivory,10-j)
   }
  }
  pets.forEach((p,i)=>{
   const w=i<2?74:58;
   halo(p.x,p.y,58,colors[i],.45);
   stamp(img(i),p.x,p.y+Math.sin(t*4.7+i)*3,w,w,0,p.x>hero.x);
   if(hot)arc(p.x,p.y,w*.56,colors[i],2,t*3,t*3+4.4)
  });
  const x=hero.x,y=hero.y;
  halo(x,y,66,stun?red:gold,.62);arc(x,y,43,stun?red:inv>0?mint:ivory,2.7);
  stamp(spr.pilots[3],x,y-4+Math.sin(t*11)*3,88,88,0,heading<0);
  if(calling)arc(x,y,93,gold,2.3);
  for(const a of tags){
   ctx.globalAlpha=clamp(a.t*2,0,1);
   textAt(a.txt,a.x,Math.max(123,a.y-31*(1.22-a.t)),a.c===gold?27:21,a.c,'center',900,4)
  }
  ctx.globalAlpha=1;
 }
 function status(){
  return {kills,saved,best,meter:1-cool/delay,button:calling?'松开':whistle?'归队':'追击',ready:!cool,
   hint:calling?'白圈标出目标，松开出招':stun?'撞到怪群了，快冲出包围':cool>0?'靠近小动物，或让伙伴冲过它身边':whistle?'按住预览，让伙伴和你之间站满敌人':'把怪引上脚印，按住预览，松开追击'}
 }
 return {step,draw,status}
}
