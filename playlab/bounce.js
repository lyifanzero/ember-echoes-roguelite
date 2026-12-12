function makeBounce(){
 const L=68,R=1212,roof=147,catchY=536,half=114,span=R-L;
 const colors=['#7ff7ff','#ffd980','#eea8ff','#ff9869','#8ee6ff','#ffe27d'];
 const white='#fff4cd',green='#79ffd5',gold='#ffbd5d',ice='#91e5ff';
 let x=640,t=0,kills=0,saved=0,best=0,combo=0,held=false,launch=0,flash=0;
 let balls=[],targets=[],labels=[],rings=[],serial=0,launchId=0;
 const order=[4,3,0,2,5,1],slots=[4,2,6,1,7,3,5,0,8];
 const mirror=n=>L+span-Math.abs(((n-L)%(2*span)+2*span)%(2*span)-span);
 function note(a,b,msg,col){
  labels.push({x:clamp(a,129,1151),y:b,msg,col,life:.85});
  if(labels.length>5)labels.shift()
 }
 function wave(a,b,col,r=96){
  rings.push({x:a,y:b,col,r,life:.37});burst(a,b,col,Math.min(r,78),9)
 }
 function ball(i,a,b,vx,vy){
  balls.push({i,x:a,y:b,vx,vy,power:0,trail:[],hit:0,spin:0})
 }
 function serve(){
  const j=launchId++%slots.length,pos=152+slots[j]*122;
  const a=clamp(x+(j%2?69:-69),L,R),vx=clamp((pos-a)*1.11,-336,336);
  ball(order[j%6],a,catchY-4,vx,-348);wave(a,catchY,ice,39)
 }
 function fill(){
  for(let j=0;j<3;j++)for(let i=0;i<9;i++){
   const slot=j*9+i,dx=j===1?0:(i%2?17:-17);
   const rescue=j===1&&[1,4,7].includes(i);
   const next=serial++;
   targets.push({slot,x:152+i*122+dx,y:157+j*76,kind:rescue?4:[0,1,2,0,3][(i*2+j+next)%5],
    pet:rescue?[0,3,5][(i-1)/3]:-1,id:next,ice:0,delay:0,shield:rescue&&i!==4})
  }
 }
 fill();serve();
 function crack(e,col,power){
  if(e.delay||e.shield&&!power)return;
  if(e.pet>=0)e.shield=true;
  e.delay=e.pet>=0?6.8:4.5+e.id%4*.33;
  e.ice=0;kills++;best=Math.max(best,++combo);
  burst(e.x,e.y,col,38,6);
  if(e.pet>=0){
   if(balls.length<3){
    const i=e.pet;
    ball(i,e.x,e.y,(e.x<640?1:-1)*86,203);
    note(e.x,e.y+23,'救出伙伴！',green);wave(e.x,e.y,green,82);sfx('pet');
    e.pet=(i+2)%6
   }else{
    note(e.x,e.y+23,'全队充能',gold);
    for(const b of balls)b.power=Math.min(3,b.power+1)
   }
  }else if(combo%8===0)note(e.x,e.y+27,combo+' 连破',gold);
 }
 function collide(b){
  const col=colors[b.i];
  for(const e of targets){
   if(e.delay||(e.x-b.x)**2+(e.y-b.y)**2>(e.pet>=0?(b.power?93:57):46)**2)continue;
   if(e.shield&&!b.power){if(!e.warn||t-e.warn>2.9){note(e.x,e.y+36,'反弹后破盾',gold);e.warn=t}continue}
   const shatter=e.ice>0,fire=b.i===3,pulse=b.power>=2||fire||shatter;
   crack(e,col,b.power);b.hit=.12;
   if(b.i===4)for(const o of targets){
    if(!o.delay&&Math.abs(o.x-e.x)<165&&Math.abs(o.y-e.y)<120)o.ice=4
   }
   if(pulse){
    const radius=b.power===3?181:shatter?153:124;
    wave(e.x,e.y,col,radius);
    for(const o of targets)if(!o.delay&&(e.x-o.x)**2+(e.y-o.y)**2<radius**2)crack(o,col,b.power);
    sfx('boom')
   }else sfx('hit')
  }
 }
 function touch(b){
  let offset=(b.x-x)/half;
  if(Math.abs(offset)>1.11){
   if(combo)note(b.x,514,'安全网 · 断连','#ff9786');
   combo=0;b.power=0;b.vx=(b.x<640?-1:1)*265;b.vy=-319;b.y=catchY-2;
   wave(b.x,catchY+10,'#ff958a',42);sfx('pop');return
  }
  flash=.26;
  if(!held){
   b.home=true;saved++;sfx('pet');
   wave(b.x,catchY,green,105);note(b.x,492,'安全登船  +1',green);
   if(balls.every(o=>o.home))launch=1.5;
   return
  }
  b.power=Math.min(3,b.power+1);
  b.vx=clamp(offset*398,-383,383);b.vy=-387-b.power*28;b.y=catchY-1;
  sfx('skill');wave(b.x,catchY,gold,81);
  note(b.x,500,['','再弹一次！','范围冲击','满能量！'][b.power],gold)
 }
 function step(dt,input){
  t+=dt;held=input.held;flash=Math.max(0,flash-dt);
  x=clamp(x+(input.pointer?clamp(input.pointer.x-x,-1500*dt,1500*dt):input.x*825*dt),L+half-22,R-half+22);
  for(const e of targets){
   e.delay=Math.max(0,e.delay-dt);e.ice=Math.max(0,e.ice-dt)
  }
  if(!balls.length&&(launch-=dt)<=0)serve();
  for(let i=balls.length-1;i>=0;i--){
   const b=balls[i];b.trail.unshift([b.x,b.y]);if(b.trail.length>11)b.trail.pop();
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.spin+=dt*b.vx*.004;b.hit=Math.max(0,b.hit-dt);
   if(b.x<L||b.x>R){b.x=mirror(b.x);b.vx*=-1}
   if(b.y<roof){b.y=roof*2-b.y;b.vy=Math.abs(b.vy)}
   collide(b);
   if(b.y>=catchY&&b.vy>0)touch(b)
  }
  balls=balls.filter(b=>!b.home);
  labels=labels.filter(v=>(v.life-=dt)>0);rings=rings.filter(v=>(v.life-=dt)>0)
 }
 function drawTarget(e){
  if(e.delay>.34)return;
  const dy=3*Math.sin(t*3+e.id),a=e.x,b=e.y+dy,sz=e.kind===3?76:61;
  ctx.globalAlpha=e.delay?(.34-e.delay)/.34:1;
  if(e.pet>=0){
   halo(a,b,59,green,.44);oval(a,b,36,36,'#103343e6');arc(a,b,35,green,2);
   arc(a,b,39,'#86ffd975',3,t*2,t*2+3.9);stamp(spr.pals[e.pet],a,b-1,60);
   for(let i=0;i<3;i++)stamp(spr.foes[4],a+20*(i-1),b+23,31,32,(i-1)*.36);
   star(a+26,b-26,7,white);
   if(e.shield){arc(a,b,42,gold,2.6);pill(a-42,b+28,84,22,'#412e19ef');textAt('反弹破盾',a,b+39,15,gold)}
  }else{
   oval(a,b+20,21,6,'#00152063');stamp(spr.foes[e.kind],a,b,sz,sz,dy*.017,e.id%2===0)
  }
  if(e.ice>0){oval(a,b,32,32,'#84d9ff66');arc(a,b,32,ice,2);star(a-23,b-18,8,white)}
  ctx.globalAlpha=1
 }
 function drawBall(b){
  const col=colors[b.i],sz=55+b.hit*64;
  if(b.vy>0){
   const at=mirror(b.x+b.vx*(catchY-b.y)/b.vy),aligned=Math.abs(x-at)<=half*1.11;
   const c=aligned?held?gold:green:'#ff9995';
   for(let j=1;j<12;j++){
    const q=j/12;
    oval(mirror(b.x+q*b.vx*(catchY-b.y)/b.vy),b.y+q*(catchY-b.y),1.9,1.9,c+'ac')
   }
   halo(at,526,33,c,.56);line(at-11,517,at,528,c,4);line(at+11,517,at,528,c,4);
   if(held&&aligned){
    const ax=clamp((at-x)/half*398,-383,383);
    for(let j=1;j<=6;j++)oval(mirror(at+j*ax*.038),531-j*16,2.5,2.5,gold+'b3')
   }
  }
  ctx.lineCap='round';
  for(let j=b.trail.length-1;j>0;j--){
   const a=b.trail[j],d=b.trail[j-1];ctx.globalAlpha=.6*(1-j/11);
   line(a[0],a[1],d[0],d[1],col,31-j*2)
  }
  ctx.globalAlpha=1;
  halo(b.x,b.y,62,col,.62);oval(b.x,b.y,31,31,'#081e38c2');arc(b.x,b.y,31,col,2.5);
  arc(b.x,b.y,28,'#fff8dbb2',2,3.67,4.65);
  stamp(spr.pals[b.i],b.x,b.y,sz,sz,Math.sin(b.spin)*.29,b.vx<0);
  for(let i=0;i<b.power;i++){
   const a=t*5+i*2*Math.PI/b.power;star(b.x+Math.cos(a)*36,b.y+Math.sin(a)*36,6,gold)
  }
 }
 function draw(){
  ctx.save();ctx.lineCap='round';
  const c=held?gold:green;
  for(let i=0;i<44;i++)line(48+i*27,567,61+i*27,567,'#9ed2e04d',2);
  for(const e of targets)drawTarget(e);
  for(const p of rings){
   const q=p.life/.37;ctx.globalAlpha=q;arc(p.x,p.y,p.r*(1-q*q),p.col,2+5*q)
  }
  ctx.globalAlpha=1;
  if(combo>1)textAt(combo+' 连破',122,400,23,gold,'center',850,4);
  for(const b of balls)drawBall(b);
  halo(x,562,114,c,.21+flash);
  pill(x-half-4,565,half*2+8,31,'#051b30',14);
  pill(x-half+7,577,2*half-14,16,'#2e5c71',8);
  for(const d of [-1,1]){
   const a=x+d*half;
   pill(a-15,551,30,39,'#ffe3ab',10);pill(a-11,563,22,23,'#ce7144',7);
   line(a-5,574,a+5,574,white,3);halo(a,598,21,ice,.86);star(a,596,8,ice);
   line(a-3*d,561,x+53*d,561,c,5)
  }
  if(held){
   line(x-half,560,x+half,560,gold+'55',17);line(x-half,560,x+half,560,'#fff4b9',5)
  }else{
   for(let d=-1;d<=1;d++){
    const y=553+(t*27%9);line(x+d*23-6,y,x+d*23,y+5,c,3);line(x+d*23+6,y,x+d*23,y+5,c,3)
   }
  }
  pill(x-68,568,136,34,'#06182bec');textAt(held?'弹床 · 反击':'开舱 · 接回',x,585,17,c);
  for(const v of labels){
   ctx.globalAlpha=Math.min(1,v.life*4);
   textAt(v.msg,v.x,v.y-34*(.85-v.life),21,v.col,'center',850,4)
  }
  ctx.restore()
 }
 function status(){
  const power=Math.max(0,...balls.map(b=>b.power));
  const hint=!balls.length?'下一艘救援舱即将到达':t<5?'左右追落点，按住弹回，松开接回':held?'用弹床边缘斜弹，撞破金色护盾':balls.length>1?'接住一只就登船，按住可让其余伙伴再弹':power>=2?'松开接回伙伴，或按住继续连击':'移艇对准箭头，按住弹回可蓄力';
  return {kills,saved,best,meter:power/3,hint,button:held?'弹回中':'按住弹回',ready:true}
 }
 return {step,draw,status}
}
