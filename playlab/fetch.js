function makeFetch(){
 const pi=Math.PI,tau=pi*2, gold='#ffbc48',mint='#73ffdd',red='#ff7686',ice='#9fceff',white='#fff6d8';
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const hero={x:624,y:367,flip:false,run:false};
 const team=[[310,230,0],[969,220,1],[994,512,2],[290,511,4]].map(([x,y,id])=>({x,y,id,lit:0}));
 const cages=[{x:505,y:280,id:3},{x:789,y:456,id:5}];
 const ball={x:hero.x+38,y:hero.y-9},trail=[],foes=[],waves=[],words=[];
 let t=0,mode='serve',n=0,best=0,kills=0,saved=0,target=null,last=null,lock=0,landing=0,flight=0,from=null;
 let start=0,spawn=0,blink=0,slow=0,direction=0,serial=0;
 function word(p,str,c=white,ttl=.82){
  words.push({x:clamp(p.x,141,1139),y:clamp(p.y-41,181,549),str,c,ttl,life:ttl})
 }
 function wave(p,c,r,d=.4){waves.push({x:p.x,y:p.y,c,r,d,life:d})}
 function mob(a,r){
  foes.push({x:clamp(640+Math.cos(a)*r,48,1230),y:clamp(363+Math.sin(a)*r*.47,124,602),id:serial++,v:37+Math.random()*33+t*.87})
 }
 for(let i=0;i<22;i++)mob(i*tau/22,412+Math.random()*188);
 function sweep(p,r){
  let count=0;
  for(let i=foes.length-1;i>=0;i--){
   const m=foes[i];
   if(dist(m,p)>r+14)continue;
   if(count<12)burst(m.x,m.y,gold,34,4);
   foes.splice(i,1);count++;kills++
  }
  if(count&&mode!=='return'&&lock<=0){sfx('hit');lock=.09}
  return count
 }
 function nextMate(){
  let bestScore=-1e6,q;
  for(const m of team){
   if(m===last)continue;
   const score=dist(ball,m)*.28+Math.min(5,t-m.lit)*75+Math.cos(Math.atan2(m.y-hero.y,m.x-hero.x)-direction)*90;
   if(score>bestScore){q=m;bestScore=score}
  }
  return q
 }
 function send(q){
  from={x:ball.x,y:ball.y};target=q;start=t;
  flight=clamp(dist(from,q)/(906+n*82),.32,.85)
 }
 function recall(){
  mode='return';
  // The ring is fixed at the moment of recall, so the player can intercept the ball.
  const d=dist(hero,ball)||1;
  const len=Math.min(154,36+n*15);
  const q={x:clamp(hero.x+(ball.x-hero.x)/d*len,103,1177),y:clamp(hero.y+(ball.y-hero.y)/d*len,172,557)};
  send(q);flight=1.16-.042*n;landing=flight;sfx('skill')
 }
 function catchBall(){
  const radius=n===8?1390:99+n*63;
  const score=sweep(target,radius);
  wave(target,gold,radius,.62);wave(target,mint,Math.min(radius,333),.52);
  burst(target.x,target.y,gold,174,26);sfx('boom');blink=.42;slow=0;
  word(hero,n+' 连传  ·  击破 '+score,gold,1.16);
  for(let j=cages.length-1;j>=0;j--){
   const p=cages[j];if(dist(target,p)>radius+20)continue;
   cages.splice(j,1);saved++;team.push({...p,lit:t});wave(p,mint,125);burst(p.x,p.y,mint,78,12);
   word(p,['','','','小满加入！','','阿砂加入！'][p.id],mint,1.5);sfx('pet')
  }
  mode='serve';n=0;last=null;trail.length=0
 }
 function step(dt,input){
  t+=dt;blink=Math.max(0,blink-dt);slow-=dt;lock-=dt;spawn-=dt;
  if(spawn<=0&&foes.length<65){spawn=.26-.003*t;mob(Math.random()*tau,734);if(t>18)mob(Math.random()*tau,703)}
  const mag=Math.hypot(input.x,input.y),speed=(slow>0?208:333)/Math.max(1,mag);
  hero.run=mag>.08;
  if(hero.run){
   direction=Math.atan2(input.y,input.x);
   if(Math.abs(input.x)>.1)hero.flip=input.x<0;
   hero.x=clamp(hero.x+input.x*dt*speed,67,1213);hero.y=clamp(hero.y+input.y*dt*speed,151,576)
  }
  for(const m of foes){
   const a=Math.atan2(hero.y-m.y,hero.x-m.x)+.32*Math.sin(m.id+t*2);
   m.x+=Math.cos(a)*m.v*dt;m.y+=Math.sin(a)*m.v*dt;
   if(dist(m,hero)<34){
    m.x=clamp(m.x-85*Math.cos(a),48,1230);m.y=clamp(m.y-85*Math.sin(a),126,598);
    if(slow<=0){slow=.32;wave(hero,red,55,.26)}
   }
  }
  if(mode==='serve'){
   ball.x=hero.x+(hero.flip?-38:38);ball.y=hero.y-9;
   if(input.press){
    mode='pass';send(nextMate());sfx('skill')
   }
  }else if(mode==='loose'){
   if(dist(ball,hero)<53){
    mode='serve';sfx('pet');wave(hero,mint,71);last=null
   }
  }else{
   if(mode==='pass'&&input.press&&n>0)recall();
   const u=clamp((t-start)/flight,0,1);
   ball.x=from.x+(target.x-from.x)*u;
   ball.y=from.y+(target.y-from.y)*u;
   if(mode==='return'){
    landing=flight*(1-u);
    ball.y-=Math.sin(u*pi)*Math.min(92,Math.min(target.y,from.y)-142)
   }
   trail.push({x:ball.x,y:ball.y});if(trail.length>14)trail.shift();
   sweep(ball,23+2*n);
   if(u>=1&&mode==='pass'){
    last=target;last.lit=t;n++;best=Math.max(n,best);
    wave(last,gold,69+n*6);burst(last.x,last.y,gold,58,7);sfx('pop');
    word(last,n+' 连传',gold,.58);
    if(last.id===1||last.id===3)sweep(last,123);
    if(n===8)recall();else send(nextMate())
   }else if(u>=1){
    if(dist(hero,target)<=66)catchBall();
    else{mode='loose';trail.length=0;n=0;word(ball,'漏接了！',red);wave(ball,red,56)}
   }
  }
  for(const a of [waves,words])for(let j=a.length-1;j>=0;j--)if((a[j].life-=dt)<=0)a.splice(j,1)
 }
 function draw(){
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  const c=n>=5?'#ff9940':gold,r=13+n*1.85,rot=t*4;
  if(mode==='pass'||mode==='serve'){
   const q=mode==='serve'?nextMate():target;
   ctx.setLineDash([5,11]);ctx.lineDashOffset=-t*50;
   line(ball.x,ball.y,q.x,q.y,'#ffdd9fb8',3);ctx.setLineDash([]);
   arc(q.x,q.y,43+Math.sin(rot*2)*4,gold,2)
  }
  for(const m of foes){
   const x=m.x,y=m.y+Math.sin(m.id+t*7)*3;
   oval(x,m.y+15,16,6,'#07152266');
   stamp(spr.foes[m.id%4===0?1:0],x,y,41,41,.12*Math.sin(m.id+4*t))
  }
  for(const p of cages){
   halo(p.x,p.y,69,mint,.46);arc(p.x,p.y,43,mint,2);oval(p.x,p.y,41,41,'#051d32cb');
   stamp(spr.pals[p.id],p.x,p.y-3,64);
   for(let j=0;j<3;j++)arc(p.x,p.y,47,white,2.25,t+j*2.094,t+.55+j*2.094);
   pill(p.x-40,p.y+29,80,25,'#102033ef');textAt('待救援',p.x,p.y+41,16,mint)
  }
  for(const p of team){
   const z=p.lit?Math.max(0,1-(t-p.lit)*3.8):0;
   const w=70+z*9;oval(p.x,p.y+23,27,9,'#00142784');
   halo(p.x,p.y,58,p===target?gold:mint,.34);
   stamp(spr.pals[p.id],p.x,p.y-5-17*z+Math.cos(t*4+p.id)*2,w,w,0,p.x>640)
  }
  if(mode==='return'||mode==='loose'){
   const q=mode==='return'?target:ball,ok=dist(q,hero)<66,col=ok?mint:gold,rr=mode==='return'?66:47;
   oval(q.x,q.y,rr,rr,ok?'#50ffc438':'#ffbb4933');arc(q.x,q.y,rr,col,3);
   if(mode==='return')arc(q.x,q.y,rr+7,white,4,-pi/2,tau*landing/flight-pi/2);
   for(let j=0;j<4;j++){
    const a=j*pi/2+pi/4;star(q.x+Math.cos(a)*rr,q.y+Math.sin(a)*rr,7,col)
   }
   line(hero.x,hero.y,q.x,q.y,col+'c8',3);
   const label=mode==='loose'?'捡球':ok?'接稳！':'跑进圈';
   textAt(label,q.x,q.y<218?q.y+86:q.y-82,22,col,'center',850,4)
  }
  const h=hero;
  oval(h.x,h.y+28,35,11,'#000e2477');
  halo(h.x,h.y,66,slow>0?red:mint,.36);
  stamp(spr.pilots[4],h.x,h.y-7-(h.run?Math.abs(Math.sin(13*t))*7:0),85,85,.045*Math.sin(t*7),h.flip);
  if(blink>0)halo(h.x,h.y,262,gold,blink);
  for(const w of waves){
   const u=w.life/w.d;ctx.globalAlpha=Math.min(1,u*2);
   const radius=w.r*(1-u*u);
   arc(w.x,w.y,radius,w.c+'59',15*u);arc(w.x,w.y,radius,w.c,3*u+.1)
  }
  ctx.globalAlpha=1;
  for(let j=1;j<trail.length;j++){
   const a=trail[j-1],b=trail[j],s=j/trail.length;
   line(a.x,a.y,b.x,b.y,c+'67',r*s*1.85);
   line(a.x,a.y,b.x,b.y,white,r*s*.72)
  }
  const x=ball.x,y=ball.y;
  halo(x,y,r*3.2,c,.94);oval(x,y,r,r,c);arc(x,y,r,white,2.6);
  ctx.save();ctx.translate(x,y);ctx.rotate(rot*1.8);
  for(const side of [0,pi])arc(Math.cos(side)*r*1.24,0,r*.77,white,2.6,side+pi-.92,side+pi+.92);
  ctx.restore();star(x-r*.35,y-r*.47,4.7,white);
  for(const p of words){
   ctx.globalAlpha=Math.min(1,p.life*4);textAt(p.str,p.x,p.y-30*(1-p.life/p.ttl),22,p.c,'center',850,4)
  }
  ctx.restore()
 }
 function status(){
  const hint=mode==='serve'?'按下发球，接球时震开救援圈':mode==='loose'?'球掉了！跑到光圈里捡回来':mode==='return'?'跑进接球圈，接稳后震退敌群':
   !n?'搭档自动传球，连传越多冲击越强':n+' 连传 · 再按召回，传满八次自动回球';
  return {kills,saved,best,meter:n/8,hint,button:mode==='serve'?'发球':mode==='pass'?'召回':mode==='return'?'接球':'捡球',ready:mode==='serve'||(mode==='pass'&&n>0)}
 }
 return {step,draw,status}
}
