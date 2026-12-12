function segment(p,s){
 const dx=s.ex-s.x,dy=s.ey-s.y,t=clamp(((p.x-s.x)*dx+(p.y-s.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return (s.x+dx*t-p.x)**2+(s.y+dy*t-p.y)**2
}
function trajectory(b,dx,dy){
 const p=b.r.pet,m=closest(b,b),a=Math.hypot(dx,dy)>.15?Math.atan2(dy,dx):m?dir(b,m):b.angle;
 const range=[278,0,243][p];
 return {x:b.x,y:b.y,ex:clamp(b.x+Math.cos(a)*range,42,1238),ey:clamp(b.y+Math.sin(a)*range,90,667),a}
}
function catches(m,s,p){
 return !m.dead&&segment(m,s)<([58,205,63][p]+m.size)**2
}
function activate(b,dx,dy){
 if(b.end||b.cd>0||b.cast||(!b.surge&&b.charges<1))return false;
 const r=b.r,p=r.pet,c=pets[p].color,s=trajectory(b,dx,dy);
 if(!b.surge)b.charges--;
 b.cd=b.surge?.31:.48;b.orbits=1;
 r.casts++;
 b.inv=Math.max(b.inv,p===1?.64:.39);
 if(Math.abs(Math.cos(s.a))>.06)b.face=Math.sign(Math.cos(s.a));
 b.cast={...s,t:0,dur:p===1?.32:.135,p,color:c};
 if(has(b,2))b.zones.push({...s,t:2.8,tick:0,clone:true});
 if(p===2&&r.stage>1&&!r.branch)b.zones.push({...s,x:s.x+Math.sin(s.a)*42,y:s.y-Math.cos(s.a)*42,t:2.1,tick:0,clone:true});
 if(has(b,4)||r.fusions.includes(4))freeze(b,r.fusions.includes(4)?1700:272,1.85);
 const group=b.enemies.filter(m=>catches(m,s,p));
 const n=group.length;
 if(n>=5){
  if(!b.surge){b.charges=Math.min(2,b.charges+1);r.refunds++;b.hint=1.05}
  label(b,{x:clamp(s.x,130,1150),y:clamp(s.y-50,166,631)},n+' 连中'+(b.surge?'！':'  ·  返还一格'),gold,27,1.04);cue(b,'refund')
 }
 if(!b.surge)r.energy+=Math.min(31,n*3.2+(n>=5?5:0));
 if(p===1){
  for(const m of group){
   m.held=.33;m.dash=0;m.prepare=0;
   if(m.k<4){m.pushX=(s.x-m.x)*6.8;m.pushY=(s.y-m.y)*6.8}
   beam(b,m,s,c,3,'ray',.31)
  }
  ring(b,b,c,202,.3)
 }else{
  beam(b,s,{x:s.ex,y:s.ey},c,p===0?46:35,'cut',.36);
  for(const m of group)hit(b,m,p===0?43:40,c,true);
  if(n>0)impact(b,5,.026);
 }
 if(!(p===1&&r.stage>1&&r.branch))b.danger=b.danger.filter(q=>q.kind!=='orb'||!catches({x:q.x,y:q.y,size:9},s,p));
 if(has(b,0))chain(b,s,6,18);
 cue(b,['cut','pull','warp'][p]);return true
}
function castStep(b,dt){
 const s=b.cast;if(!s)return;
 const p=s.p,c=s.color;
 s.t+=dt;const t=clamp(s.t/s.dur,0,1);
 b.x=s.x+(s.ex-s.x)*(1-(1-t)**3);b.y=s.y+(s.ey-s.y)*(1-(1-t)**3);
 if(p!==1&&t<1)sparks(b,b,c,2,162);
 if(t<1)return;
 if(p===0){
  beam(b,b,s,'#fff9ca',16,'cut',.24);
  for(const m of b.enemies)if(catches(m,s,0))hit(b,m,38,c,true);
  ring(b,b,c,76);sparks(b,b,c,9,233)
 }else if(p===1){
  blast(b,b,220,67,c,465);impact(b,11,.069);cue(b,'impact');ring(b,b,ivory,151,.18)
 }else{
  b.zones.push({...s,t:2.7,tick:0,clone:false});sparks(b,b,c,8,231)
 }
 if(b.r.stage>1){
  if(p===0&&!b.r.branch){
   const x=(s.x+s.ex)*.5,y=(s.y+s.ey)*.5,dx=Math.sin(s.a)*168,dy=-Math.cos(s.a)*168;
   const cross={x:x-dx,y:y-dy,ex:x+dx,ey:y+dy};
   beam(b,cross,{x:x+dx,y:y+dy},ivory,31,'cut',.28);
   for(const m of b.enemies)if(catches(m,cross,0))hit(b,m,24,gold,true)
  }else if(p===0||p===1&&!b.r.branch){
   b.cues.push({kind:6,x:b.x,y:b.y,t:.51,pet:p});
   ring(b,b,c,p===0?91:242,.49)
  }else if(p===1){
   for(const q of b.danger)if(q.kind==='orb'&&D(q,b)<342**2){
    const target=closest(b,q);shot(b,q,target?dir(q,target):dir(b,q),42,snow,3);q.t=-1
   }
   b.danger=b.danger.filter(q=>q.t>0);ring(b,b,snow,342)
  }
 }
 b.cast=null
}
function zones(b,dt){
 for(const z of b.zones){
  z.t-=dt;z.tick-=dt;if(z.tick>0)continue;
  if(z.clone){const m=closest(b,z,550);if(m)shot(b,z,dir(z,m),12,iris,2);z.tick=.29}
  else{for(const m of b.enemies)if(!m.dead&&segment(m,z)<(m.size+41)**2){
   if(b.r.stage>1&&b.r.branch&&m.k!==5)m.ice=.56;
   hit(b,m,16,iris)
  }z.tick=.22}
 }
 b.zones=b.zones.filter(z=>z.t>0)
}
function rushWave(b){
 const r=b.r;
 const a=b.rushStep%2?Math.PI:0;
 for(let i=0;i<18&&b.enemies.length<106;i++){
  const angle=a+Math.floor(i/9)*Math.PI+(i%9-4)*.166+.42*Math.sin(b.rushStep*1.61);
  const d=338+random(r)*142;
  let x=clamp(b.x+d*Math.cos(angle),-26,1306),y=clamp(b.y+d*Math.sin(angle),-26,746);
  if((x-b.x)**2+(y-b.y)**2<173**2){x=clamp(b.x-d*Math.cos(angle),-28,1308);y=clamp(b.y-d*Math.sin(angle),-28,748)}
  const m=spawn(b,i%3===0?0:1,x,y);
  m.echo=true;m.hp=m.max=11;beam(b,{x:x+(x-b.x)*.24,y:y+(y-b.y)*.24},m,'#ff7950',2,'ray',.34)
 }
 b.rushStep++
}
function ignite(b){
 b.rush=0;b.rushStep=0;rushWave(b);
 b.r.energy=0;b.surge=5.5;b.r.fevers++;b.charges=2;b.inv=Math.max(b.inv,.85);
 b.shine=.24;impact(b,7,.08);ring(b,b,gold,448,.54);
 banner(b,'星火爆燃','无限出招  ·  按住空格连续释放',1.6,gold);cue(b,'fever')
}
function finale(b){
 b.r.feverBest=Math.max(b.r.feverBest,b.rush);
 banner(b,'爆燃  ·  '+b.rush+' 击破',b.rush>=40?'达成 40 击破　·　结算额外 1 星砂':'星火回响，余波清场',1.42,gold);
 b.shine=.27;b.danger=b.danger.filter(q=>q.kind!=='orb');b.inv=Math.max(b.inv,.75);b.charges=2;
 ring(b,b,ivory,740,.6);ring(b,b,gold,1020,.8);sparks(b,b,gold,30,663);
 for(const m of b.enemies)if(!m.dead){
  beam(b,b,m,gold,3,'ray',.27);hit(b,m,m.k===5?114:83,gold,true)
 }
 impact(b,11,.095);cue(b,'boom');b.clear=1.24
}
function damage(b,n){
 if(b.inv>0||b.trial||b.end)return;
 const r=b.r;r.hp=Math.max(0,r.hp-Math.round(n*(r.risk?1.24:1)));b.inv=.81;b.hurt=.34;b.chain=0;
 cue(b,'hurt');sparks(b,b,red,9,153);impact(b,5,.037);
 label(b,b,'−'+Math.round(n*(r.risk?1.24:1)),red,28);
 if(r.hp<1){
  if(has(b,5)&&r.revive){r.revive=false;r.hp=r.max;ignite(b);banner(b,'阿砂 · 第二次心跳','生命回满，立即爆燃',1.6)}
  else b.end='dead'
 }
}
function takeUpgrade(b,k){
 const r=b.r;
 r.xp-=needed(r);r.level++;
 if(k>=0){
  const info=card(r,k);adopt(r,k);
  if(k===0||k===6||k===7||k===12)chain(b,b,9,23);
  if(k===5||k===10)freeze(b,424,2);
  if(k===2||k===3||k===9||k===13)radial(b,b,18,22,info.color);
  if(k===1||k===8)b.orbits=1;
  banner(b,info.title,info.desc,1.68,info.color)
 }else restore(b,22);
 b.charges=2;b.draft=null;b.fire=0;b.inv=Math.max(b.inv,1.03);b.clear=1.6;
 ring(b,b,mint,158);cue(b,'level')
}
