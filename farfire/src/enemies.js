function zone(b,x,y,r,t,dmg,why,gems=false){b.field.push({x,y,r,life:t,total:t,dmg,why,gems})}
function spray(b,e,a,n,step,speed,dmg){
 for(let j=0;j<n;j++)bullet(b,e,a+(j-(n-1)/2)*step,speed,dmg,0,1350,'#ff395f',true)
 b.sounds.push('foe');
}
function wave(b,dt){
 const {r,t}=b,progress=t/b.limit;
 if(b.boss)return;
 if(r.len===10&&r.stage>=4&&(b.sweep-=dt)<0){
  const late=r.stage>6;
  b.sweep=late?6.7:8.5;
  const horizontal=roll(r)<.5;
  const offset=horizontal?b.y:b.x;
  const count=horizontal?11:6;
  for(let i=0;i<count;i++){
   const pos=horizontal?i*120+40:i*104+103;
   zone(b,horizontal?pos:offset,horizontal?offset:pos,late?97:77,1.63,late?21:15,'轨道轰击');
  }
  if(late)spawn(b,4);
  b.sounds.push('warn');note(b,'轨道轰击 · 穿过红色封锁带',1.55)
 }
 if(b.supply===0&&t>6){
  const x=clamp(b.x+(b.x>648?-195:195),125,1155),y=clamp(b.y-60,142,578);
  drop(b,{x,y},'box');b.supply=1;b.lastDrop=t;b.sounds.push('signal');
  note(b,'补给抵达 · 走近装备箱',2.6)
 }
 if(!b.claim&&t>14){
  const x=b.x>640?250+roll(r)*180:850+roll(r)*165,y=b.y>350?190:503;
  b.claim={x,y,r:79,time:0,item:routes[r.route].c};b.sounds.push('signal');
  note(b,'发现遗物 · 进入金圈停留 1.6 秒',3)
 }
 if(b.claim&&!b.claim.got){
  const c=b.claim;
  c.time=clamp(c.time+(dist(b,c)<c.r?dt:-dt*.38),0,1.6);
  if(c.time>=1.6){
   c.got=true;
   const unique=!r.cargo.includes(c.item);
   if(unique)r.cargo.push(c.item);else heal(b,20);
   ring(b,c,134,'#ffc254');burst(b,c,'#ffeb96',20);
   b.sounds.push('loot');note(b,unique?'已回收「'+loot[c.item][0]+'」 · 可装饰为'+loot[c.item][1]:'重复遗物已用于修复 · 最多恢复 20 生命',3)
  }
 }
 if(!b.elite&&progress>.61&&r.stage>=2){
  b.elite=true;spawn(b,4);note(b,'矿区巡卫 · 红圈亮起时离开冲击范围',2.5);b.sounds.push('alarm')
 }
 if((b.hazard-=dt)<=0&&[2,4].includes(r.route)){
  const icy=r.route===2;
  b.hazard=icy?4.5:3.4;
  for(let i=0;i<(icy?2:3);i++){
   zone(b,i?120+roll(r)*1040:b.x,i?180+roll(r)*360:b.y,icy?87:61,1.45,11,icy?'冰泉':'陨星',true)
  }
 }
 if(t<b.next||b.foes.length>56)return;
 b.next=t+(.7-progress*.38)/(1+b.hard*.27);
 const n=1+(roll(r)<.34+progress*.48?1:0);
 for(let i=0;i<n;i++){
  b.spawned++;
  const valid=t<6?[0]:t<13?[0,0,0,1]:[0,0,0,0,0,1,2,...(r.stage>1?[1,2,3]:[])];
  const route=[0,2,0,1,0,3][r.route];
  let ty=route&&b.spawned%5===0?route:valid[Math.floor(roll(r)*valid.length)];
  if(ty===3&&b.foes.filter(e=>e.type===3).length>1)ty=0;
  if(ty===2&&b.foes.filter(e=>e.type===2).length>4)ty=0;
  spawn(b,ty);
 }
}
function bossAI(b,e,dt,a,d){
 const phase=e.hp>e.max*.66?1:e.hp>e.max*.33?2:3;
 if(e.phase!==phase){
  e.phase=phase;b.kick=8;ring(b,e,226,'#ff8954');b.sounds.push('alarm');
  note(b,phase===2?'第二阶段 · 留意脚下的落点':'最终阶段 · 从弹幕间隙穿过',2.4);
  zone(b,b.x,b.y,123,1.45,19,'看守者锁定');e.cd=1.9;e.tele=0;
 }
 if(e.guard>0){e.guard-=dt;return 0}
 if(e.cd<=0){
  const attack=e.volley++%4;
  if(phase>=2&&attack===2){
   const horizontal=phase===2||e.volley%8===3;
   for(let i=0;i<(horizontal?10:5);i++){
    const pos=horizontal?i*131+50:i*117+130;
    zone(b,horizontal?pos:b.x,horizontal?b.y:pos,84,1.52,15,'太阳耀斑')
   }
  }
  if(attack===0||attack===2){
   const n=10+phase*3;
   spray(b,e,b.t*.57,n,TAU/n,143+phase*18,10);
   ring(b,e,112,'#ff634e')
  }else if(attack===1){
   for(let k=-1;k<=1;k++){
    const dir=a+Math.PI/2;
    zone(b,b.x+k*155*Math.cos(dir),b.y+k*155*Math.sin(dir),72+phase*7,1.21,16,'余烬震地')
   }
   b.sounds.push('warn');
  }else{
   e.dir=a;e.tele=.87;
   if(phase>1)zone(b,e.x,e.y,157,1.15,14,'核心过热');
   b.sounds.push('warn')
  }
  e.cd=2.24-.33*phase;
 }
 if(e.tele>0){
  e.tele-=dt;
  if(e.tele<=0)spray(b,e,e.dir,5+phase*2,.119,302,12);
  return 0;
 }
 return d>93?e.speed:0;
}
function enemyStep(b,dt){
 const {r}=b;
 for(let i=0;i<b.foes.length;i++){
  const e=b.foes[i];if(e.hp<=0)continue;
  e.age+=dt;e.flash-=dt;e.cd-=dt;e.stun-=dt;
  let a=aim(e,b),d=dist(e,b),speed=e.speed;
  if(e.type===1){
   if(e.dash>0){a=e.dir;speed=508;e.dash-=dt;if(e.dash<=0)e.stun=.55}
   else if(e.tele>0){
    speed=0;e.tele-=dt;
    if(e.tele<=0)e.dash=.61
   }else if(d<325&&e.cd<0){e.dir=a;e.tele=.78;speed=0;e.cd=3.65;b.sounds.push('warn')}
  }else if(e.type===2){
   if(d<318)speed=d<232?-speed*.57:0;
   if(d<524&&e.cd<=0){spray(b,e,a,1,0,222,9);e.cd=2.35}
  }else if(e.type===3){
   if(d<285)speed=0;
   if(e.cd<=0&&!e.called){e.called=true;e.tele=.92}
   if(e.tele>0){e.tele-=dt;speed=0;if(e.tele<=0){spawn(b,0,e.x-22,e.y);spawn(b,0,e.x+22,e.y)}}
  }else if(e.type===4&&e.cd<=0){
   if(d<171){zone(b,e.x,e.y,156,.96,16,'巡卫震地');e.stun=1.15;b.sounds.push('warn')}
   else spray(b,e,a,5,.23,195,9);
   e.cd=2.6;
  }else if(e.type===5)speed=bossAI(b,e,dt,a,d);
  if(e.stun>0)speed=0;
  for(let j=0;j<i;j++){
   const f=b.foes[j],dx=e.x-f.x,dy=e.y-f.y,rad=(e.r+f.r)*.92;
   if(dx*dx+dy*dy>=rad*rad)continue;
   const len=hypot(dx,dy)||1,k=(rad-len)*.48/len;
   if(e.type<4){e.x+=dx*k;e.y+=dy*k}
   if(f.type<4){f.x-=dx*k;f.y-=dy*k}
  }
  e.x=clamp(e.x+(speed*Math.cos(a)+e.dx)*dt,25,W-25);
  e.y=clamp(e.y+(speed*Math.sin(a)+e.dy)*dt,89,642);
  e.dx*=Math.exp(-7*dt);e.dy*=Math.exp(-7*dt);
  if(dist(b,e)<e.r+13&&e.age>.45)hurt(b,[8,e.dash>0?14:9,8,7,14,16][e.type],enemies[e.type]);
 }
 for(const z of b.field)if((z.life-=dt)<=0){
  if(dist(b,z)<z.r+6)hurt(b,z.dmg,z.why);
  ring(b,z,z.r,'#ff7155');burst(b,z,'#ff9c70',16,1.6);b.sounds.push('impact');
  if(z.gems)drop(b,z,'xp',2)
 }
 b.field=b.field.filter(z=>z.life>0)
}
function shotStep(b,dt){
 for(const p of b.shots){
  p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p.evil){
   if(dist(b,p)<20){hurt(b,p.damage,p.why);p.life=0}
   continue
  }
  for(const e of b.foes)if(e.hp>0&&dist(p,e)<e.r+6&&!p.ignore.includes(e.id)){
   hit(b,e,p.damage,22,p);p.ignore.push(e.id);
   if(--p.pierce<0){p.life=0;break}
  }
 }
 b.shots=b.shots.filter(p=>p.life>0&&p.x>-20&&p.x<W+20&&p.y>-10&&p.y<H+10);
 b.foes=b.foes.filter(e=>e.hp>0);
}
function pickStep(b,dt){
 const r=b.r;
 for(const d of b.drops){
  d.t+=dt;
  const l=dist(d,b);
  if(d.type==='hp'&&r.hp===r.max)continue;
  if(d.type==='xp'&&(l<r.magnet||d.pull)){d.pull=true;const k=Math.min(1,dt*665/(l||1));d.x+=(b.x-d.x)*k;d.y+=(b.y-d.y)*k}
  if(l>(d.type==='box'?47:31))continue;
  if(d.type==='xp'){
   r.xp+=d.value;b.sounds.push('xp');
   if(r.xp>=8+2*r.lv){
    r.xp-=8+2*r.lv;r.lv++;b.heat=4;ring(b,b,132,'#5fffee');b.sounds.push('level');
    word(b,b,'Lv.'+r.lv+'  超载！','#85ffe2',true);
    if(r.magnet>86)heal(b,7)
   }
  }else if(d.type==='box'){
   b.choices=drawN(r,[0,1,2,3,4,5],3);b.sounds.push('loot');d.got=true;break
  }else heal(b,14);
  d.got=true
 }
 b.drops=b.drops.filter(d=>!d.got&&(d.type!=='xp'||d.t<35));
}
function step(b,dt,mx,my){
 const r=b.r;
 if(b.end||b.choices)return;
 r.elapsed+=dt;b.t+=dt;b.noteT-=dt;b.heat-=dt;b.inv-=dt;b.hurt-=dt;b.kick=Math.max(0,b.kick-dt*22);
 const len=hypot(mx,my),speed=pets[r.pet].speed*r.speed;
 if(r.pet===2)b.meter=clamp(b.meter+(len>.2?dt*34:-dt*55),0,100);
 if(Math.abs(mx)>.1)b.dir=mx<0?-1:1;
 const k=speed/Math.max(1,len);
 b.vx=mx*k;b.vy=my*k;
 b.x=clamp(b.x+b.vx*dt,46,1234);b.y=clamp(b.y+b.vy*dt,111,623);
 b.walk+=dt*(len>.1?13:2);
 if(r.trail&&len>.1&&(b.smoke-=dt)<=0){
  b.smoke=.135;b.traces.push({x:b.x,y:b.y,life:1.37})
 }
 for(const p of b.traces){
  p.life-=dt;
  for(const e of b.foes)if(dist(e,p)<e.r+17&&!(e.charged>b.t)){
   e.charged=b.t+.24;hit(b,e,14*r.trail)
  }
 }
 wave(b,dt);gearStep(b,dt);enemyStep(b,dt);shotStep(b,dt);pickStep(b,dt);
 for(const tag of ['sparks','words','rings','beams','traces']){
  for(const p of b[tag]){
   if(tag!=='traces')p.life-=dt;
   if(tag==='sparks'){p.x+=p.vx*dt;p.y+=p.vy*dt}
   if(tag==='words')p.y-=dt*59
  }
  b[tag]=b[tag].filter(p=>p.life>0);
 }
 if(b.win)b.end='win';
 else if(r.hp<=0)b.end='dead';
 else if(b.t>=b.limit){
  if(b.boss){b.end='dead';b.lastHit='核心熔毁 · 挑战超时'}
  else b.end='clear'
 }
}
