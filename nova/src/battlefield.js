function ground(b){
 const r=b.r,t=b.t;ctx.drawImage(r.stage===1?art.deck:art.storm,-9,-6,W+18,H+12);
 if(r.stage===2&&!r.branch)rect(-10,-10,W+22,H+22,'#113b5766');
 if(b.surge){
  const g=ctx.createRadialGradient(640,360,255,640,360,777);
  g.addColorStop(0,'#fff2c100');g.addColorStop(.67,'#ff7e270d');g.addColorStop(1,'#ff94245c');
  rect(0,0,W,H,g);halo(b.x,b.y,235,gold,.22);
  if(!profile.calm)for(let i=0;i<48;i++){
   const a=i*2.407,q=(i*.79+t*1.72)%1,dx=Math.cos(a)*687,dy=Math.sin(a)*405;
   const k=.73+q*.49;
   line(640+dx*k,360+dy*k,640+dx*(k+.176),360+dy*(k+.176),'#ffd89749',i%3+.6)
  }
 }
 mist(t,19,true);
 if(b.warning){
  const s=b.warning;
  ctx.globalAlpha=clamp(s.t*1.7,0,1);
  for(let i=0;i<19;i++){const a=i*TAU/19;arc(s.x,s.y,s.r-30*s.t,'#ffaf78b0',2,a,a+.18)}
  ctx.globalAlpha=1
 }
 for(const q of b.danger)if(q.kind==='disk'){
  const u=Math.min(1,1-q.t/q.life);
  oval(q.x,q.y,q.r,q.r,'#ff425036');oval(q.x,q.y,q.r*u,q.r*u,'#ff596452');
  arc(q.x,q.y,q.r,red,3);arc(q.x,q.y,q.r,'#ffdec4',4,-1.57,-1.57+TAU*u);
  if(q.jump)textAt('扑击',q.x,q.y-39,20,ivory,'center',850,3)
 }
 for(const g of b.loot){
  const c=g.k===1?'#ff7086':g.k===2?gold:mint;
  halo(g.x,g.y,16,c,.61);
  if(g.k===1)textAt('♥',g.x,g.y,23,c,'center',750,2);
  else{star(g.x,g.y,7,c);star(g.x,g.y,3.7,ivory)}
 }
 for(const z of b.zones){
  ctx.globalAlpha=Math.min(1,z.t)*.74;
  if(z.clone){halo(z.x,z.y,65,iris);stamp(spr.pilots[r.pet+3],z.x,z.y-8,64)}
  else{
   line(z.x,z.y,z.ex,z.ey,iris+'36',38);line(z.x,z.y,z.ex,z.ey,iris,5);
   strokeBolt({x:z.x,y:z.y,x2:z.ex,y2:z.ey,seed:t*18},.2);
   stamp(spr.pilots[5],z.x,z.y-8,55)
  }
  ctx.globalAlpha=1
 }
}
function drawEnemy(b,m){
 const k=m.k,t=b.t,x=m.x,y=m.y,sz=[46,59,64,88,88,222][k];
 const dy=Math.sin(t*(k===5?3:6)+m.id*11),h=y+(k===5?dy*5-15:k===1||k===2?dy*6-9:dy*2-3);
 if(m.prepare>0){
  const ex=x+Math.cos(m.angle)*343,ey=y+Math.sin(m.angle)*343;
  line(x,y,ex,ey,'#ff515a49',24);line(x,y,ex,ey,'#ff7666',2.5)
 }
 if(k===4){
  halo(x,y,89,iris,.56);arc(x,y,56+dy*4,iris,2);
  stamp(spr.pals[b.r.target],x,y-94,58);
  textAt('打碎晶笼',x,y-58,18,ivory,'center',800,4)
 }
 if(k===5){
  halo(x,y,164,b.down?gold:'#ed3c48',.69);
  if(b.brace){ctx.globalAlpha=.47}
  if(b.down||b.phaseTime>0){
   const z=b.down?'破绽  ×2':'护体';
   pill(x-51,y-132,102,34,b.down?'#ffcc66':'#73539a');textAt(z,x,y-116,19,b.down?'#492913':ivory)
  }
 }
 oval(x,y+sz*.29,sz*.35,sz*.105,'#030c1e73');
 if(m.echo)halo(x,h,sz*.76,'#ff6344',.36);
 const im=spr.foes[k];
 stamp(im,x,h,sz,(k===1?1+.115*Math.sin(t*18+m.id):1)*sz,k===5?.025*dy:k===4?0:dy*.055,k===3&&b.x>x);
 ctx.globalAlpha=1;
 if(m.hit>0){
  ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(.65,m.hit*5);
  stamp(im,x,h,sz,sz,0,k===3&&b.x>x);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 if(m.ice>0){
  halo(x,h,sz*.84,snow,.56);arc(x,h,sz*.44,snow,2);star(x+sz*.22,h-sz*.25,8,'#f1ffff')
 }
 if(k===4||k===3&&m.hp<m.max){
  const w=k===4?93:46;pill(x-w/2,y+sz*.46,w,6,'#130f28');pill(x-w/2,y+sz*.46,w*m.hp/m.max,6,k===4?iris:red)
 }
}
function pilot(b){
 const r=b.r,t=b.t,x=b.x,y=b.y,p=r.pet,c=pets[p].color,s=b.cast;
 const bounce=s?.p===1?Math.sin(Math.PI*s.t/s.dur)*85:b.move?Math.abs(Math.sin(t*14))*7:Math.sin(t*4)*2;
 oval(x,y+21,33,11,'#04122391');halo(x,y,85,c,.28);
 const dy=y-bounce-9;
 if(b.inv||b.surge){
  const ringColor=b.surge?gold:mint;
  halo(x,y,65,ringColor,.43);arc(x,y,40+Math.sin(t*8)*2,ringColor,2.2);
  for(let i=0;i<3;i++){const a=t*4+TAU/3*i;arc(x,y,46,ivory,3.8,a,a+.63)}
 }
 if(!b.trial&&(b.charges||b.surge)&&!s&&b.cd<=.01){
  const q=trajectory(b,b.move?Math.cos(b.angle):0,b.move?Math.sin(b.angle):0);
  const yes=b.enemies.filter(m=>catches(m,q,p)).length>=5;
  if(p!==1){
   const l=Math.hypot(q.ex-x,q.ey-y),a=q.a;
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   for(let j=0;j<3;j++){
    const px=48+j*16;
    line(px,-8,px+9,0,yes?gold:'#b2f5ef82',3);line(px+9,0,px,8,yes?gold:'#b2f5ef82',3)
   }
   if(yes){line(52,0,l,0,'#ffd57d52',18);star(l,0,12,gold)}
   ctx.restore()
  }else if(yes)arc(x,y,202,'#fff4b486',1.7);
  if(yes)textAt('可返还',x,y-70,17,gold,'center',800,4)
 }
 if(b.surge)for(let j=0;j<8;j++){
  const a=t*3.8+j*TAU/8,rad=61+Math.sin(a*3)*8;star(x+Math.cos(a)*rad,y+Math.sin(a)*rad,8,gold)
 }
 const rot=s?.p===1?s.t*TAU/s.dur:(b.move?Math.sin(t*14)*.07:0);
 if(s&&s.p!==1){
  for(let i=1;i<=3;i++){
   ctx.globalAlpha=.46-i*.105;stamp(spr.pilots[p+3],x+(s.x-x)*i*.25,dy+(s.y-y)*i*.25,81,81,rot,b.face<0)
  }
  ctx.globalAlpha=1
 }
 stamp(spr.pilots[p+3],x,dy,83,83,rot,b.face<0);
 if(!b.trial){
  const w=57;pill(x-w/2,y+33,w,6,'#041522');pill(x-w/2,y+33,w*r.hp/r.max,6,r.hp>r.max*.3?mint:red)
 }
 const pack=[r.pal,...r.rescued.filter(i=>i!==r.pal)];
 for(let j=0;j<pack.length;j++){
  const a=(j-1)*.88+Math.sin(t*2+j)*.19+.69;
  stamp(spr.pals[pack[j]],x-b.face*Math.cos(a)*62,y+Math.sin(a)*55-23,43,43,Math.sin(t*5+j)*.08,b.face<0)
 }
 for(const q of orbitList(b)){
  const rad=Math.hypot(q.x-x,q.y-y);
  arc(x,y,rad,'#79ffdf72',2,q.ang+(q.outer?0:-.81),q.ang+(q.outer?.81:0));
  halo(q.x,q.y,34,mint);stamp(spr.cores[1],q.x,q.y,37,37,q.ang+t*8)
 }
}
function battleHUD(b){
 const r=b.r,p=pets[r.pet],t=b.t,left=Math.ceil(b.limit-t);
 const fade=ctx.createLinearGradient(0,0,0,112);fade.addColorStop(0,'#03131af0');fade.addColorStop(1,'#03132200');rect(0,0,W,112,fade);
 pill(24,21,291,58,'#041727d3');stamp(spr.pilots[r.pet],58,46,67);
 textAt('Lv.'+r.level,104,36,18,mint,'left',850);
 textAt(r.hp+' / '+r.max,292,36,18,ivory,'right');
 pill(105,51,187,9,'#34505c');pill(105,51,187*r.hp/r.max,9,r.hp>r.max*.3?'#50e3bb':red);
 pill(105,65,187,4,'#26394a');pill(105,65,187*Math.min(1,r.xp/needed(r)),4,'#86caff');
 const top=b.boss?'蚀日之王':r.stage===1?'花海遗址':r.branch?'逆风峡谷':'雾港前哨';
 textAt('0'+r.stage+'    /    '+top+'     '+timeText(Math.max(0,left)),640,39,24,left<8?red:ivory,'center',850,3);
 if(b.boss){
  pill(454,63,372,12,'#140e24');pill(456,65,368*Math.max(0,b.core.hp/b.core.max),8,b.down?gold:'#ff6472');
  for(const v of [.325,.675])rect(456+v*368,63,3,12,'#1d1826')
 }
 textAt(r.kills+'  击破',1147,45,20,ivory,'right',750,3);
 if(b.chain>3){
  const cx=b.x<260&&b.y<298?1090:43;
  textAt(b.chain,cx,127,44,gold,'left',950,5);textAt('连破',cx+ctx.measureText(''+b.chain).width+9,132,18,ivory,'left',800,3);
  pill(cx,159,106*b.grace/2.1,4,gold)
 }
 if(!b.boss&&b.crystal?.free){
  const {x,y}=b.crystal;halo(x,y,95,mint,.61);arc(x,y,55+5*Math.sin(t*6),mint,2);
  stamp(spr.pals[r.target],x,y-2+Math.sin(t*7)*5,76);
  textAt('靠近接走',x,y-59,20,mint,'center',850,4)
 }
 if(b.banner){
  const v=b.banner,a=Math.min(1,v.left*3,(v.dur-v.left)*6),y=b.y<223?536:128;
  ctx.globalAlpha=Math.max(.05,a);
  const g=ctx.createLinearGradient(354,0,926,0);
  g.addColorStop(0,'#05152700');g.addColorStop(.27,'#051527cb');g.addColorStop(.74,'#051527cb');g.addColorStop(1,'#05152700');
  rect(354,y-32,572,83,g);textAt(v.msg,640,y,33,v.color,'center',900,4);textAt(v.sub,640,y+33,18,'#ffffff','center',640,3);ctx.globalAlpha=1
 }
 const power=b.surge>0?b.surge/5.5:r.energy/100;
 pill(483,654,314,46,'#041527d4');
 textAt(b.surge?'爆燃  '+b.surge.toFixed(1)+'s':'星火',503,677,18,b.surge?ivory:gold,'left',830);
 const x0=b.surge?608:559;
 pill(x0,672,776-x0,10,'#3f4150');pill(x0,672,(776-x0)*clamp(power,0,1),10,gold);
 if(b.surge){
  halo(640,676,112,gold,.21);textAt('按住空格',640,636,19,gold,'center',880,4);
  const rx=b.x>932?75:1082;
  textAt('爆燃击破',rx+32,186,17,ivory,'center',730,4);
  textAt(b.rush+' / 40',rx+32,220,27,b.rush>=40?mint:gold,'center',900,5)
 }
 else if(r.casts===0&&b.stage!==3&&!b.banner)textAt('移动靠 WASD 或拖动，空格出招',640,632,19,ivory,'center',750,4);
 if(stick){oval(stick.x,stick.y,66,66,'#031c3096');arc(stick.x,stick.y,66,'#c6e9f493',2);oval(stick.x+stick.dx*49,stick.y+stick.dy*49,24,24,'#bce9fabc')}
 const x=1174,y=608,ready=b.surge||b.charges,hot=b.surge||b.hint;
 halo(x,y,86,hot?gold:p.color,.35);oval(x,y,66,66,'#071928e0');
 for(let i=0;i<2;i++){
  const a=i*Math.PI-1.51,end=a+Math.PI-.12;
  arc(x,y,59,'#48505f',7,a,end);arc(x,y,59,hot?gold:p.color,7,a,a+(end-a)*(b.surge||b.charges>i?1:b.charges===i?b.charge/2.35:0))
 }
 textAt(ready?p.verb:(2.35-b.charge).toFixed(1)+'s',x,y-9,25,ready?ivory:'#8fa8ba');
 textAt(profile.assist?'自动':b.surge?'无限':'空格',x,y+19,17,hot?gold:p.color);
 if(b.hurt||r.hp/r.max<.27){
  const g=ctx.createRadialGradient(640,364,202,640,364,680);g.addColorStop(0,'#ff323500');g.addColorStop(1,'#ff2345');
  ctx.globalAlpha=Math.max(b.hurt,r.hp/r.max<.27?.14:.02);rect(0,0,W,H,g);ctx.globalAlpha=1
 }
}
function paintBattle(b){
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 if(b.shock&&!profile.calm)ctx.translate((Math.random()-.5)*b.shock,(Math.random()-.5)*b.shock);
 ground(b);for(const m of b.enemies)if(!m.dead)drawEnemy(b,m);
 for(const s of b.shots){
  const x=s.x,y=s.y;
  line(x,y,x-s.vx*.039,y-s.vy*.039,s.color+'72',8);line(x,y,x-s.vx*.029,y-s.vy*.029,s.color,4);
  halo(x,y,17,s.color);oval(x,y,4.3,4.3,'#fffddd')
 }
 effects(b);pilot(b);
 for(const q of b.danger)if(q.kind==='orb'){
  halo(q.x,q.y,20,red,.91);oval(q.x,q.y,9,9,'#ff294e');arc(q.x,q.y,8,'#ffc5af',2);oval(q.x,q.y,3,3,'#fff8cd')
 }
 effects(b,true);
 if(b.shine&&!profile.calm){ctx.globalAlpha=b.shine*.46;rect(-9,-9,W+18,H+18,ivory);ctx.globalAlpha=1}
 ctx.restore();if(!b.trial)battleHUD(b)
}
