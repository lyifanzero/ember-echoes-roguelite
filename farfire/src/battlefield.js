let ground;
function bakeGround(id){
 ground=canvas(W,H,c=>{
  const bg=['field','yard','frost','field','frost','yard','heart'][id];
  c.filter='hue-rotate('+[0,-22,0,120,62,24,0][id]+'deg)';c.drawImage(atlas[bg],0,0,W,H);c.filter='none';
  c.fillStyle=['#12233b17','#4a192734','#13439a36','#58172a2c','#3922683c','#00594226','#480b173d'][id];c.fillRect(0,0,W,H);
  const g=c.createLinearGradient(0,0,0,H);
  for(const [x,col] of [[0,'#030c19db'],[.16,'#04142100'],[.83,'#04142100'],[1,'#030c19cf']])g.addColorStop(x,col);
  c.fillStyle=g;c.fillRect(0,0,W,H);
 })
}
function shotPaint(p){
 const n=p.evil?7:4,dx=p.vx*.026,dy=p.vy*.026;
 line(p.x-dx,p.y-dy,p.x,p.y,p.color+'82',n*1.5);
 if(p.evil){
  oval(p.x,p.y,10,10,'#410e21');oval(p.x,p.y,8,8,'#ff3355');
  oval(p.x,p.y,4.9,4.9,'#ffdf9b');oval(p.x,p.y,3,3,'#9e102a')
 }else line(p.x-dx*.35,p.y-dy*.35,p.x,p.y,'#eeffff',3.4)
}
function drawFoe(e,b){
 const {t}=b,dim=[49,59,58,67,103,174][e.type];
 const angle=e.type===1?(e.tele>0||e.dash>0?e.dir:aim(e,b))-Math.PI/2:e.type===5?t*.37:.07*Math.sin(e.age*7);
 const rise=e.type===5?7:3;
 oval(e.x,e.y+dim*.32,dim*.36,dim*.12,'#05071773');
 if(e.flash>0)ctx.filter='brightness(2.65)';
 stamp(spr.foes[e.type],e.x,e.y-rise+Math.sin(e.age*8)*rise,dim,dim,angle);ctx.filter='none';
 if(e.guard>0){oval(e.x,e.y,89,89,'#f97f4235');arc(e.x,e.y,89,'#ffbd70',4);print('护甲重组',e.x,e.y-104,19,'#ffe59f')}
 if(e.type===4||e.hp<e.max&&e.type!==5){
  const w=e.type===4?93:29;
  bar(e.x-w/2,e.y-dim*.53-7,w,5,e.hp/e.max,'#ff7267')
 }
 if(e.id===b.lock&&b.r.pet===0){
  const size=e.r+9;arc(e.x,e.y,size,'#ffb953',3,-Math.PI/2,-Math.PI/2+TAU*b.meter/100);
  for(const k of [-1,1])rect(e.x+k*size-2,e.y-2,5,5,'#fff299');
 }
 if(e.tele>0){
  if(e.type===3){arc(e.x,e.y,35,'#d492ff',3);arc(e.x,e.y,44*e.tele,'#d492ff');return}
  const end=e.type===5?750:312;
  for(const d of e.type===5?[-.69,0,.69]:[0]){const x=e.x+end*Math.cos(e.dir+d),y=e.y+end*Math.sin(e.dir+d);
   line(e.x,e.y,x,y,'#ff214334',e.type===5?18:39);line(e.x,e.y,x,y,'#ff5f69',3)}
  print('!',e.x,e.y-e.r-20,28,'#ff937a')
 }
}
function drawDrop(b,d){
 const x=d.x,y=d.y+3*Math.sin(b.t*3+d.x);
 if(d.type==='box'){
  glow(x,y,61,'#ffc84f83');stamp(spr.relics[7],x,y,58);
  print('装备',x,y-37,16,'#ffda7a');return
 }
 if(d.type==='hp'){
  oval(x,y,13,13,'#072728');oval(x,y,11,11,'#32c563');sparkle(x,y,8,'#eeffdd');return
 }
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);
 rect(-5,-5,10,10,'#074662');rect(-4,-4,8,8,'#1bceb9');rect(-3,-3,5,5,'#aafff3');ctx.restore()
}
function drawPilot(b){
 const {r,t,x,y}=b;
 oval(x,y+22,25,10,'#02091886');
 if(b.shields){oval(x,y,43,43,'#50d7ff21');arc(x,y,43,'#78eeffcb',2);if(b.shields>1)arc(x,y,47,'#83b7f7',2)}
 for(const blade of b.blades){
  arc(x,y,blade.rad,'#7bfffd69',4,blade.a-.7,blade.a);
  stamp(spr.gear[1],blade.x,blade.y,42,42,blade.a+Math.PI)
 }
 if(b.heat>0||r.pet===2&&b.meter===100)glow(x,y,55,'#5cffe58c');
 if(b.hurt>0&&Math.sin(t*53)>0)ctx.globalAlpha=.55;
 const bounce=Math.abs(Math.sin(b.walk))*(b.vx||b.vy?6:2);
 stamp(spr.pets[r.pet],x,y-6-bounce,69,69,b.vx*.00026,b.dir<0);ctx.globalAlpha=1;
 for(let i=0;i<r.gear.length;i++){
  const a=t*.73+TAU*i/r.gear.length;
  stamp(spr.gear[r.gear[i].id],x+Math.cos(a)*49,y+Math.sin(a)*42,29,29)
 }
 bar(x-26,y+38,52,5,r.hp/r.max,r.hp<r.max*.25?'#ff5355':'#68e6ae');
 if(b.t<3.6)print('▼',x,y-61+Math.sin(t*6)*4,19,'#ffee9d');
}
function bar(x,y,w,h,part,c){
 rect(x-2,y-2,w+4,h+4,'#071420');rect(x,y,w,h,'#324357');rect(x,y,w*clamp(part,0,1),h,c)
}
function drawHud(b){
 const {r,t}=b,sec=Math.ceil(Math.max(0,b.limit-t)),pet=pets[r.pet];
 rect(20,18,318,66,'#031222df');stamp(spr.pets[r.pet+3],55,51,60);
 print(pet.name+'  Lv.'+r.lv,95,36,19,'#ffda85','left');
 print(r.hp+' / '+r.max,323,36,18,'#fff0df','right');
 bar(95,57,228,10,r.hp/r.max,r.hp>r.max*.3?'#64eabb':'#ff5a63');bar(95,72,228,4,r.xp/(8+r.lv*2),'#64bffa');
 print(pet.perk,34,105,17,pet.color,'left');bar(122,102,112,6,b.meter/100,pet.color);
 if(b.heat>0)print('超载',279,106,17,'#96ffed');
 rect(478,16,324,68,'#041324d9');
 print('0'.concat(r.stage).slice(-2)+'  /  '+r.len+'     '+routes[r.route].name,640,34,18,'#b3d9df');
 print((b.boss?'击破核心   ':'生存   ')+timeText(sec),640,63,26,sec<12?'#ff9783':'#fff3ce');
 if(b.boss){
  const boss=b.core;bar(437,99,406,10,boss.hp/boss.max,'#ff6149');
  print('余烬看守  ·  '+['','Ⅰ','Ⅱ','Ⅲ'][boss.phase],640,132,17,'#ffd8a0')
 }
 if(b.noteT<=0&&t>2&&t<6)print(routes[r.route].hint,640,b.boss?169:118,19,'#ffdda2');
 print('击破  '+r.kills,1155,41,23,'#ffeaac','right');print('货舱  '+r.cargo.length+' / 6',1155,70,17,'#c4deeb','right');
 for(let i=0;i<6;i++){
  const x=29+i*51,g=r.gear[i];rect(x,653,45,46,'#061423de');
  if(g){stamp(spr.gear[g.id],x+22.5,674,33);rect(x+4,694,g.lv*12,3,gear[g.id].color)}
  else print('+',x+22,676,18,'#61839a');
 }
 let msg=b.noteT>0?b.note:'';
 if(!msg&&b.t<5)msg=b.boss?'躲开红圈，靠近攻击核心':'WASD / 方向键 / 拖动屏幕移动    ·    自动攻击';
 if(!msg&&b.claim&&!b.claim.got)msg='金圈内停留 1.6 秒，回收'+loot[b.claim.item][0];
 if(!msg&&sec<9)msg=b.boss?'限时内击破，否则撤离失败':'即将离开，别忘了回收补给';
 if(msg){rect(354,651,574,49,'#031322e6');print(msg,641,676,19,'#ffe299')}
 if(stick&&mode==='fight'){
  arc(stick.x,stick.y,56,'#fff5d89b',3);oval(stick.x,stick.y,53,53,'#05172f40');
  oval(stick.x+stick.dx*50,stick.y+stick.dy*50,23,23,'#fff4d396')
 }
}
function paintBattle(b){
 ctx.save();if(b.kick>0)ctx.translate((Math.random()-.5)*b.kick,(Math.random()-.5)*b.kick);
 ctx.drawImage(ground,0,0);
 const id=b.r.route,ice=id===2||id===4;
 for(let i=0;i<36;i++){
  const x=(197*i+(ice?42:14)*b.t)%1280,y=(355*i+(ice?64:-38)*b.t+7200)%720;
  ctx.globalAlpha=.39+.28*Math.sin(b.t*2.5+i);
  rect(x,y,ice?3:2,ice?4:3,ice?'#d6fbff':id===1||id===5?'#ccec72':'#ffd677')
 }
 ctx.globalAlpha=1;
 const c=b.claim;
 if(c&&!c.got){
  const col=loot[c.item][4];
  oval(c.x,c.y,c.r,c.r,'#ffd65a28');arc(c.x,c.y,c.r,'#ffca69',3);
  arc(c.x,c.y,c.r-5,'#fff2a8',8,-Math.PI/2,-Math.PI/2+c.time/1.6*TAU);
  stamp(spr.relics[c.item],c.x,c.y+Math.sin(b.t*4)*4,61);
  print(loot[c.item][0],c.x,c.y+49,18,col)
 }
 for(const p of b.traces)oval(p.x,p.y,19,19,'#72eaff50');
 for(const d of b.drops)drawDrop(b,d);
 for(const z of b.field){
  const ratio=1-z.life/z.total;
  oval(z.x,z.y,z.r,z.r,'#ef142637');arc(z.x,z.y,z.r,'#ff6370',3);arc(z.x,z.y,z.r*ratio,'#ff5635bb',5)
 }
 for(const g of b.guns){oval(g.x,g.y,19,13,'#0d2340bf');stamp(spr.gear[5],g.x,g.y-4,49)}
 for(const p of b.beams)line(p.x,p.y,p.x2,p.y2,'#ddffa0',3);
 for(const p of b.rings){ctx.globalAlpha=p.life/p.total;arc(p.x,p.y,p.r*(1-(p.life/p.total)**2),p.c,5)}
 ctx.globalAlpha=1;
 for(const p of b.shots)if(!p.evil)shotPaint(p);
 for(const e of b.foes)drawFoe(e,b);
 drawPilot(b);
 for(const p of b.sparks){ctx.globalAlpha=Math.min(1,p.life*5);rect(p.x,p.y,p.size,p.size,p.c)}
 ctx.globalAlpha=1;
 for(const p of b.shots)if(p.evil)shotPaint(p);
 for(const p of b.words){ctx.globalAlpha=Math.min(1,p.life*3);print(p.s,p.x,p.y,p.big?22:16,p.c)}
 ctx.restore();if(b.hurt>0){ctx.globalAlpha=b.hurt*.59;rect(0,0,W,H,'#e90b19');ctx.globalAlpha=1}
 drawHud(b)
}
