const hpBase=[18,13,34,76,84,5800],sizes=[15,17,19,28,29,62],velocity=[109,159,68,85,0,49];
function combat(r,trial=false){
 const boss=r.stage===3;
 const b={r,trial,boss,t:0,limit:trial?9999:[0,36,42,63][r.stage],x:620,y:boss?525:357,face:1,move:false,angle:0,
  enemies:[],shots:[],danger:[],loot:[],visual:[],zones:[],sounds:[],cues:[],spawn:0,wave:0,serial:0,fire:0,volleys:0,inv:.85,
  charges:2,charge:0,cd:0,chain:0,grace:0,hurt:0,surge:0,shine:0,shock:0,stop:0,cast:null,frozen:1.9,
  ring:0,orbits:0,ally:0,burst:0,clock:0,end:'',draft:null,streak:0,spree:0,closeHits:0,clear:0,hint:0,warning:null,pack:0,
  crystal:null,rescue:0,core:null,phase:0,sweep:0,bossMove:1.7,bossCycle:0,down:0,brace:0};
 if(boss)b.core=spawn(b,5,640,183);
 if(!boss)for(let i=0;i<10;i++)spawn(b,0,b.x+124+i*22,b.y+Math.sin(i*6.85)*52+random(r)*26-13);
 if(!trial)banner(b,boss?'蚀日之王':r.stage===1?'花海遗址':r.branch?'逆风峡谷':'雾港前哨',boss?'躲开红圈，趁落地破绽反击':r.stage===1?'朝敌群按空格  ·  一次命中 5 只返还一格':'击碎晶笼，带回'+pals[r.target][0],1.9);
 return b;
}
function spawn(b,k,x,y){
 const r=b.r,scale=(r.risk?1.39:1)*(b.boss?2.65:r.stage===2?2.05:1);
 const max=Math.round(hpBase[k]*(k===5?(r.risk?1.34:1):scale));
 const m={id:b.serial++,k,x,y,max,hp:max,size:sizes[k],hit:0,ice:0,pushX:0,pushY:0,timer:1+random(r)*1.5,angle:0,dash:0,prepare:0,touch:0,ring:0};
 b.enemies.push(m);return m
}
function cue(b,k){if(!b.sounds.includes(k))b.sounds.push(k)}
function banner(b,msg,sub='',dur=1.4,color=ivory){b.banner={msg,sub,dur,left:dur,color}}
function fx(b,kind,p,color,t=.35,v={}){
 if(b.visual.length>=230&&kind==='spark')return;
 b.visual.push({kind,x:p.x,y:p.y,color,t,life:t,...v})
}
function sparks(b,p,color,n=6,speed=122){
 for(let i=0;i<n&&b.visual.length<218;i++){
  const a=Math.random()*TAU,s=(.28+Math.random())*speed;fx(b,'spark',p,color,.18+Math.random()*.26,{dx:Math.cos(a)*s,dy:Math.sin(a)*s})
 }
}
function ring(b,p,color,r,t=.31){fx(b,'ring',p,color,t,{r})}
function beam(b,p,q,color,w=4,kind='bolt',dt=.19){
 fx(b,kind,p,color,dt,{x2:q.x,y2:q.y,w,seed:Math.random()*67})
}
function label(b,p,msg,color=ivory,sz=22,dt=.72){fx(b,'label',p,color,dt,{msg,sz})}
function impact(b,n=5,dt=.03){b.shock=Math.max(b.shock,n);b.stop=Math.max(b.stop,dt)}
function restore(b,hp){
 const r=b.r;
 if(r.hp>=r.max&&r.cores[4]<2&&!r.fusions.includes(8))return;
 r.hp=Math.min(r.max,r.hp+hp);label(b,{x:b.x+26,y:b.y-12},'+'+hp,mint);cue(b,'heal');
 if(r.cores[4]===2){b.charges=Math.min(2,b.charges+1);blast(b,b,151,24,'#ff82a1',245)}
 if(r.fusions.includes(8)){freeze(b,1700,1.4);b.danger=[]}
}
function stagger(b,m,dmg,vx,vy){
 if(m.k===5||m.k===4)return;
 m.pushX+=vx*dmg;m.pushY+=vy*dmg
}
function freeze(b,radius,t){
 for(const m of b.enemies)if(!m.dead&&D(m,b)<radius*radius)m.ice=Math.max(m.ice,m.k===5?t*.46:t);
 ring(b,b,snow,Math.min(490,radius),.5);sparks(b,b,snow,15,330);cue(b,'shield')
}
function reward(b,m){
 const r=b.r;
 if(m.k===5){b.end='win';return}
 if(b.surge)b.rush++;
 r.kills++;b.chain++;b.grace=2.1;r.best=Math.max(b.chain,r.best);b.spree++;b.streak=.36;
 if(b.chain%25===0&&!b.trial&&!b.surge){label(b,{x:b.x,y:b.y-94},b.chain+' 连破',gold,29);cue(b,'loot')}
 if(m.k===4){
  b.crystal={x:m.x,y:m.y,free:true,dead:true};b.rescue=1;
  banner(b,'晶笼破碎','靠近'+pals[r.target][0]+'，带它一起走',1.5,mint);
  ring(b,m,gold,188,.6);sparks(b,m,gold,22,284)
 }

 if(r.pal===3||r.rescued.includes(3)){
  if(r.kills%5===0){b.cues.push({x:m.x,y:m.y,t:.07,kind:1});sparks(b,m,'#ff9373')}
 }
 if(r.cores[2]&&(r.kills%4===0||m.ice>0&&r.fusions.includes(4))||r.cores[2]===2&&m.melt===1){
  b.cues.push({x:m.x,y:m.y,kind:2,t:.09,depth:m.melt===1?2:1})
 }
 if(r.cores[5]===2&&m.ice>0)b.cues.push({x:m.x,y:m.y,t:.04,kind:3});
 if(r.cores[4]&&r.kills%14===0)b.cues.push({kind:4,t:.04});
 if(r.fusions.includes(5)&&D(m,b)<146**2&&++b.closeHits%6===0)b.cues.push({kind:5,t:.025});
 if(m.echo){cue(b,'kill');return}
 if(!b.surge)r.energy+=m.k===4?9:.69; 
 if(b.loot.length<160)b.loot.push({x:m.x,y:m.y,t:0,k:m.k===4||m.k===3?2:r.kills%33===0?1:0});
 cue(b,'kill')
}
function hit(b,m,raw,color=gold,strong=false,depth=0){
 if(m.dead||b.end)return;
 const r=b.r,crush=m.ice>0,crit=strong||crush||m.k===5&&b.down>0;
 let dmg=Math.max(1,Math.round(raw*(crush?2:1)*(m.k===5&&b.down>0?2:1)*(b.surge?1.28:1)));
 if(m.k===5){
  if(b.brace||b.phaseTime>0)return;
  dmg=Math.min(dmg,Math.ceil(raw*(b.down?2:1)*(b.surge?1.35:1)),Math.max(0,m.hp-Math.floor(m.max*[.675,.325,0][b.phase])));
  if(!dmg)return
 }
 if(depth)m.melt=depth;
 m.hp-=dmg;m.hit=.115;
 if(crit||m.k>=3&&m.touch<=0){
  if(b.visual.length<156&&!b.visual.some(v=>v.kind==='label'&&v.t>.32&&Math.abs(v.x-m.x)<52&&Math.abs(v.y-m.y+m.size*.85)<32))label(b,{x:m.x+Math.random()*20-10,y:m.y-m.size*.85},String(dmg),crit?ivory:color,crit?24:17,.52);m.touch=.18
 }
 if(m.k===5&&b.surge<=0)r.energy+=dmg*.014;
 if(m.hp<=0){
  m.dead=true;
  sparks(b,m,color,strong?7:4,strong?270:145);fx(b,'pop',m,color,.23,{r:m.size*1.7});reward(b,m)
 }else if(strong)sparks(b,m,color,3)
}
function blast(b,p,r,dmg,color,push=0,depth=0){
 ring(b,p,color,r);fx(b,'pop',p,color,.28,{r:r*.83});sparks(b,p,color,6,215);
 for(const m of b.enemies)if(!m.dead&&D(m,p)<(r+m.size)**2){
  const a=dir(p,m);stagger(b,m,push,Math.cos(a),Math.sin(a));hit(b,m,dmg,color,false,depth)
 }
}
function closest(b,p,limit=2000,ignore=null){
 let d=limit*limit,o=null;
 for(const m of b.enemies)if(!m.dead&&!ignore?.has(m)){
  const dd=D(p,m);if(dd<d){d=dd;o=m}
 }
 return o
}
function chain(b,p,count,amount){
 const seen=new Set(),r=b.r;let target=p;
 for(let i=0;i<count;i++){
  const next=closest(b,target,i===0?485:238,seen);if(!next)break;
  seen.add(next);beam(b,target,next,mint);target=next;
  hit(b,next,amount,mint);if(r.fusions.includes(1))next.ice=1.15;
  if(next.k===5&&r.cores[0]===2)hit(b,next,amount,mint,true)
 }
 if(seen.size){cue(b,'beam');if(r.fusions.includes(6))blast(b,target,108,22,gold,104)}
}
function shot(b,p,a,amount,color,pierce=1,speed=683,explode=false,life=.81){
 if(b.shots.length>185)return;
 b.shots.push({x:p.x,y:p.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,t:life,amount,color,pierce,explode,seen:[]})
}
function radial(b,p,n,dmg,c){
 for(let j=0;j<n;j++)shot(b,p,j*TAU/n+b.t,dmg,c,2,446,false,.54)
}
function has(b,k){return b.r.pal===k||b.r.rescued.includes(k)}
function fire(b){
 const r=b.r,p=r.pet,m=closest(b,b,660);
 if(!m)return;
 const a=dir(b,m),spread=r.cores[3],power=(spread?.85:1),boom=r.fusions.includes(3),c=pets[p].color;
 b.volleys++;b.fire=[.397,.532,.42][p]*(b.surge?.4:1);
 const emit=(at,angle,amt=1,x=false)=>shot(b,at,angle,[14,9,10][p]*power*amt,x&&boom?gold:c,(p===0?2:1)+(spread===2?1:0),p===1?572:742,x&&boom,p===1?.54:.93);
 emit(b,a,1,true);
 if(p===1){emit(b,a+.23);emit(b,a-.23)}
 if(p===2){const other=closest(b,b,550,new Set([m]));emit(b,other?dir(b,other):a+.048,.95)}
 for(let i=1;i<=spread;i++)for(const s of [-1,1])emit(b,a+i*.245*s+(p===1?s*.238:0),.86);
 if(r.fusions.includes(7))for(const off of [-.32,0,.32])emit(b,a+Math.PI+off);
 if(b.surge)for(const s of [-.14,.14])emit(b,a+s,.84);
 if(r.cores[0]&&b.volleys%3===0)chain(b,b,r.cores[0]===2?8:4,14);
 if(r.fusions.includes(2)&&b.volleys%2===0)for(const orb of orbitList(b))emit(orb,dir(orb,m),.86);
 cue(b,['shot','scatter','blade'][p]);
}
function orbitList(b){
 const r=b.r,level=r.cores[1],n=(has(b,1)?2:0)+(level===2?5:level*2),out=[];
 for(let j=0;j<n;j++){
  const outer=n>3&&j>=2,ang=(outer?-1:1)*b.ring+TAU*(outer?(j-2)/(n-2):j/Math.min(n,2)),rad=(outer?133:83)+b.orbits*78;
  out.push({x:b.x+Math.cos(ang)*rad,y:b.y+Math.sin(ang)*rad,ang,outer})
 }
 return out
}
function advanceGear(b,dt){
 const r=b.r;
 b.fire-=dt;b.frozen-=dt;b.ring+=dt*(b.surge?7:3.7);b.orbits=Math.max(0,b.orbits-dt*1.55);
 if(b.fire<=0)fire(b);
 if(r.cores[5]&&b.frozen<=0){freeze(b,233,1.96);b.frozen=5}
 const orbs=orbitList(b);
 for(const q of orbs)for(const m of b.enemies)if(!m.dead&&m.ring<=0&&D(m,q)<(22+m.size)**2){
  m.ring=.19;hit(b,m,17,mint);cue(b,'blade')
 }
 b.ally-=dt;
 if(r.fusions.includes(0)&&orbs.length&&b.ally<=0){chain(b,orbs[b.volleys%orbs.length],4,16);b.ally=.51}
 for(const s of b.shots){
  s.t-=dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
  for(const m of b.enemies)if(!m.dead&&D(s,m)<(m.size+8)**2&&!s.seen.includes(m.id)){
   s.seen.push(m.id);hit(b,m,s.amount,s.color);
   if(s.explode){s.explode=false;blast(b,m,101,16,gold,69)}
   if(--s.pierce<=0)break
  }
 }
 b.shots=b.shots.filter(s=>s.t>0&&s.pierce>0&&s.x>-50&&s.x<W+50&&s.y>-50&&s.y<H+50);
 for(const q of b.cues){
  q.t-=dt;if(q.t>0)continue;
  if(q.kind===1){radial(b,q,10,13,gold);ring(b,q,gold,54)}
  if(q.kind===2){blast(b,q,113,24,gold,106,q.depth);cue(b,'pulse')}
  if(q.kind===3)radial(b,q,8,12,snow);
  if(q.kind===6){blast(b,q,q.pet===0?148:270,q.pet===0?33:25,q.pet===0?gold:snow,174);cue(b,'pulse')}
  if(q.kind===4||q.kind===5){restore(b,q.kind===4?5:3);if(q.kind===5)blast(b,b,156,17,red,220)}
 }
 b.cues=b.cues.filter(q=>q.t>0);
}
