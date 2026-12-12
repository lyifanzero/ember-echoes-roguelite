function crowd(b,n,rad,elite=false){
 const r=b.r,a0=random(r)*TAU;
 for(let i=0;i<n&&b.enemies.length<104;i++){
  const a=a0+TAU*i/n,s=rad+random(r)*91;
  const x=clamp(b.x+Math.cos(a)*s,-32,1312),y=clamp(b.y+Math.sin(a)*s,-32,752);
  if((x-b.x)**2+(y-b.y)**2<130**2)continue;
  spawn(b,elite&&i%7===0?3:i%4===0?1:0,x,y)
 }
}
function waves(b,dt){
 const r=b.r,t=b.t,late=r.stage>1;
 if(b.trial)return;
 if(!b.boss){
  if(!b.rescue&&!b.crystal&&t>=10){
   b.crystal=spawn(b,4,b.x<640?875:405,clamp(b.y+115,222,514));
   banner(b,pals[r.target][0]+' 被困住了','冲向紫色晶笼，打碎它！',2.25,mint);
   cue(b,'signal')
  }
  const plans=late?[[2,15,332],[11.8,19,344],[21,23,371],[31.6,34,367],[35.8,28,408]]:[[3.5,14,321],[12.7,19,342],[22.5,23,347],[29.4,29,352],[32.3,22,377]];
  const next=plans[b.wave];
  if(next){
   if(t>=next[0]-.96&&!b.warning){
    b.warning={x:b.x,y:b.y,t:.96,r:next[2]};cue(b,'warn');
    if(b.wave===3)banner(b,'最后一波','让它们靠近，再一起打穿',1.45,gold)
   }
   if(t>=next[0]){crowd(b,next[1],next[2],late&&b.wave>1);b.wave++;b.warning=null}
  }
  if(late&&r.branch&&t>b.sweep+3.15){b.sweep=t;circleDanger(b,b.x,b.y,102,1.14,15)}
 }
 b.spawn-=dt;if(b.spawn>0)return;
 const count=(b.boss?1:late?3:2)+(r.risk?1:0);
 for(let j=0;j<count&&b.enemies.length<95;j++){
  const p=random(r),right=random(r)>.5,v=random(r)>.46;
  const x=v?random(r)*1280:right?1313:-33,y=v?right?-35:754:random(r)*720;
  const k=p<.1&&t>7?3:p<(r.branch?.17:.27)&&t>5?2:p<.45&&t>3?1:0;
  spawn(b,k,x,y)
 }
 b.spawn=b.boss?.57:late?.8:.89
}
function circleDanger(b,x,y,r,t,n,jump=false){
 b.danger.push({x,y,kind:'disk',t,life:t,r,n,jump});cue(b,'warn')
}
function orb(b,m,a,speed,n=10){
 if(b.danger.length<98)b.danger.push({kind:'orb',x:m.x,y:m.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,n,t:5})
}
function bossAI(b,m,dt){
 const r=b.r,h=m.hp/m.max,phase=h<.33?2:h<.68?1:0;
 if(phase>b.phase){
  b.phase=phase;b.phaseTime=1.26;b.bossMove=1.24;b.down=0;b.danger=[];b.brace=0;
  banner(b,phase===1?'暗潮涌起':'日蚀倒计时',phase===1?'冲进敌群蓄满星火':'躲开扑击，抓住双倍伤害',1.72,red);crowd(b,phase===1?19:27,382,true);cue(b,'alarm');impact(b,5,.048)
 }
 b.down=Math.max(0,b.down-dt);
 if(b.phaseTime>0){b.phaseTime-=dt;return}
 if(b.down||b.brace)return;
 const a=dir(m,b);
 if(D(m,b)>241**2){m.x+=Math.cos(a)*48*dt;m.y+=Math.sin(a)*48*dt}
 b.bossMove-=dt;
 if(b.bossMove>0)return;
 const cycle=b.bossCycle++%4;
 b.bossMove=2.46-phase*.37;
 if(cycle===1||cycle===3&&phase===2){
  b.brace=1;circleDanger(b,b.x,b.y,155,1.06-.12*phase,23,true);cue(b,'alarm')
 }else if(cycle===2){
  const n=4+phase;
  for(let i=0;i<n;i++){const v=i*TAU/n;circleDanger(b,clamp(b.x+Math.cos(v)*173,70,1210),clamp(b.y+Math.sin(v)*173,90,642),87,1.07+i*.07,14)}
  circleDanger(b,b.x,b.y,79,1.55,15);crowd(b,8+phase*3,340)
 }else{
  const n=14+phase*4;
  for(let i=0;i<n;i++)orb(b,m,a+TAU*i/n,161+phase*32,12);
  cue(b,'foe');ring(b,m,red,120)
 }
}
function march(b,dt){
 const r=b.r;
 for(const m of b.enemies){
  if(m.dead)continue;
  m.hit-=dt;m.ring-=dt;m.ice-=dt;m.touch-=dt;
  m.x+=m.pushX*dt;m.y+=m.pushY*dt;m.pushX*=1-6*dt;m.pushY*=1-6*dt;
  if(m.held>0){m.held-=dt;continue}
  if(m.k===4||m.ice>0&&m.k!==5)continue;
  const d=Math.sqrt(D(m,b)),a=dir(m,b);
  if(m.k===5){bossAI(b,m,dt);if(b.down||b.brace)continue}
  else{
   m.timer-=dt;
   let speed=velocity[m.k]*(r.risk?1.19:1)*(r.stage===1?1:1.19)*(1+.1*Math.sin(m.id*1.79)),angle=a+.23*Math.sin(m.id*17+b.t*2);
   if(m.echo)speed=196+36*Math.sin(m.id);
   if(m.k===2){
    speed*=d<190?-.58:d<330?0:1;
    if(m.timer<=0&&d<500){orb(b,m,a,185);cue(b,'foe');m.timer=2.18+random(r)}
   }
   if(m.k===3){
    if(m.dash>0){m.dash-=dt;speed=558;angle=m.angle}
    else if(m.prepare>0){m.prepare-=dt;speed=0;if(m.prepare<=0){m.dash=.63;m.timer=2.15}}
    else if(m.timer<=0&&d<391){m.prepare=.74;m.angle=a;cue(b,'warn')}
   }
   m.x+=Math.cos(angle)*dt*speed;m.y+=Math.sin(angle)*dt*speed
  }
  if(d<m.size+14)damage(b,m.echo?4:[9,8,10,16,0,18][m.k])
 }
 for(const q of b.danger){
  q.t-=dt;
  if(q.kind==='orb'){
   q.x+=q.vx*dt;q.y+=q.vy*dt;
   if(D(q,b)<22**2){damage(b,q.n);q.t=-1}
  }else if(q.t<=0){
   if(D(q,b)<q.r*q.r)damage(b,q.n);
   ring(b,q,red,q.r);fx(b,'pop',q,red,.25,{r:q.r});cue(b,'impact');
   if(q.jump){
    const m=b.core;m.x=q.x;m.y=q.y;b.brace=0;b.down=2.36;
    impact(b,9,.062);banner(b,'破绽！','现在攻击，伤害翻倍',1.35,gold);cue(b,'refund')
   }
  }
 }
 b.danger=b.danger.filter(q=>q.t>0&&q.x>-80&&q.x<1360&&q.y>-80&&q.y<800)
}
function cleanup(b,dt){
 const r=b.r;
 for(const g of b.loot){
  g.t+=dt;
  const d=Math.sqrt(D(g,b)),pull=g.t>1.95||d<156||b.surge||g.k===2;
  if(d<23||g.t>4){
   if(g.k===1)restore(b,9);
   r.xp+=g.k===2?3:1;g.gone=true;cue(b,'xp')
  }else if(pull){
   const speed=Math.min(d,(460+g.t*297)*dt);
   g.x+=(b.x-g.x)/d*speed;g.y+=(b.y-g.y)/d*speed
  }
 }
 b.loot=b.loot.filter(g=>!g.gone);b.enemies=b.enemies.filter(m=>!m.dead);
 if(b.trial)return;
 if(b.crystal?.free&&D(b.crystal,b)<76**2){
   r.rescued.push(r.target);b.crystal=null;
   banner(b,pals[r.target][0]+' 赶来帮忙',pals[r.target][2],2.15,mint);impact(b,7,.075);cue(b,'pet');ring(b,b,mint,167)
 }
 if(!b.surge&&r.energy>=100&&b.limit-b.t>1.4)ignite(b);
 if(!b.end&&b.t>=b.limit){
  if(!b.boss){r.xp+=b.loot.length;b.end='next'}else b.end='time'
 }
 if(!b.end&&r.xp>=needed(r)&&!b.surge&&b.clear<=0&&b.t>(b.lastDraft??-.25)+4.25&&!b.cast&&!b.down&&!b.brace&&b.limit-b.t>2.3&&(!b.banner||b.banner.left<.3)){
  b.draft=draft(r);b.lastDraft=b.t;cue(b,'level')
 }
}
function step(b,dt,dx,dy,press=false,assist=false){
 if(b.end||b.draft)return;
 if(b.stop>0){b.stop=Math.max(0,b.stop-dt);return}
 const r=b.r,p=r.pet;
 b.t+=dt;
 for(const k of ['inv','cd','grace','shine','shock','hurt','streak','clear','hint'])b[k]=Math.max(0,b[k]-dt*(k==='shock'?42:1));
 if(!b.grace)b.chain=0;if(!b.streak)b.spree=0;
 if(b.banner&&(b.banner.left-=dt)<=0)b.banner=null;
 if(b.warning)b.warning.t-=dt;
 for(const v of b.visual)v.t-=dt;b.visual=b.visual.filter(v=>v.t>0);
 if(b.surge){b.surge=Math.max(0,b.surge-dt);if(!b.surge)finale(b);else if(b.rushStep<4&&5.5-b.surge>=b.rushStep*1.22)rushWave(b)}
 if(b.charges<2){b.charge+=dt;if(b.charge>=2.35){b.charge-=2.35;b.charges++}}else b.charge=0;
 const mag=Math.hypot(dx,dy);
 b.move=mag>.12;
 if(!b.cast&&b.move){
  b.angle=Math.atan2(dy,dx);if(Math.abs(dx)>.05)b.face=Math.sign(dx);
  const s=dt*pets[p].speed/Math.max(1,mag);
  b.x=clamp(b.x+dx*s,42,1238);b.y=clamp(b.y+dy*s,90,667)
 }
 waves(b,dt);
 if(press)activate(b,dx,dy);
 else if(assist&&(b.charges||b.surge)&&b.cd<=0&&(b.surge||b.charges===2||closest(b,b,104)))activate(b,0,0);
 castStep(b,dt);zones(b,dt);advanceGear(b,dt);march(b,dt);cleanup(b,dt)
}
