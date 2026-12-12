const spec=[
 {name:'跟紧我！',c:'#6ff3da',line:'把追兵引上脚印，带着伙伴沿原路扫回来。',stat:'单次连破',hint:'沿脚印追击',action:'移动引怪，按住空格看路线。松开后，小队沿脚印追击。',create:()=>makePack(false)},
 {name:'全员归队！',c:'#ffcf70',line:'你站在哪里，伙伴就冲向哪里。让怪群挡在中间。',stat:'单次连破',hint:'吹哨召回',action:'伙伴会自己散开。按住空格定住伙伴，移动选好交点，松开召回。',create:()=>makePack(true)},
 {name:'接住，队长！',c:'#c2adff',line:'传得越久，接球时爆发越强。八连传接稳就清场。',stat:'最高连传',hint:'传球与接球',action:'空格发球，再按召回。赶到落点接球，用冲击波解救伙伴。',create:makeFetch},
 {name:'再弹一次就回家',c:'#81dcff',line:'接它上船，还是再弹它一次，撞开更高处的笼子？',stat:'最高连弹',hint:'弹床救援',action:'左右移动救援艇。落下时按住空格弹回，松开让伙伴上船。',create:makeBounce}
];
const glyph={back:'M20 12H4M11 5L4 12L11 19',go:'M4 12H20M13 5L20 12L13 19',pause:'M8 5V19M16 5V19',sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',quiet:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15'};
const ico=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${glyph[k]}"/></svg>`;
const button=(k,txt,css='',attrs='')=>`<button data-act="${k}" class="${css}" ${attrs}>${txt}</button>`;
const round=(icon,key,txt)=>button(key,ico(icon),'round',`title="${txt}" aria-label="${txt}"`);
let mode='boot',game,which=0,t=0,turn,scale,startAt=0,ac,mute=false,frameId=0,clock=0,cardHover=-1;
const state={x:0,y:0,held:false,press:false,release:false,pointer:null},keys=new Set(),particles=[],records=[],lastSound={};
let skillFinger=null,stick=null,stickKey=false;
const read=id=>document.getElementById(id);
function openAudio(){
 if(mute||!window.AudioContext)return;
 ac??=new AudioContext();
 if(ac.state==='suspended')ac.resume().catch(()=>{})
}
function tone(a,b,d,vol,lag=0,kind='sine'){
 if(!ac||mute)return;
 const time=ac.currentTime+lag,v=ac.createGain(),n=ac.createOscillator();n.type=kind;
 n.frequency.setValueAtTime(a,time);n.frequency.exponentialRampToValueAtTime(b,time+d);
 v.gain.setValueAtTime(.0001,time);v.gain.exponentialRampToValueAtTime(vol,time+.008);v.gain.exponentialRampToValueAtTime(.0001,time+d);
 n.connect(v).connect(ac.destination);n.start(time);n.stop(time+d+.025)
}
function sfx(k){
 if(!ac||mute||ac.currentTime-(lastSound[k]??-2)<.064)return;
 lastSound[k]=ac.currentTime;
 if(k==='hit'){tone(217,63,.18,.083,0,'triangle');tone(734,212,.12,.039)}
 else if(k==='pop')tone(460,143,.18,.091,0,'triangle');
 else if(k==='boom'){tone(223,26,.57,.36);tone(373,64,.33,.15,.026,'triangle')}
 else if(k==='pet'){[587,740,880,1175].forEach((h,i)=>tone(h,h*1.007,.38,.088,i*.071))}
 else if(k==='skill'&&which===1){tone(975,1590,.19,.083);tone(1405,1060,.19,.076,.093)}
 else if(k==='skill'){tone(211,654,.29,.11,0,'triangle');tone(710,112,.28,.074,.023)}
 else tone(557,727,.11,.088)
}
function burst(x,y,c,r=55,n=10){
 if(particles.length>245)return;
 particles.push({x,y,c,r,t:.32,d:.32});
 for(let i=0;i<n;i++){
  const a=Math.random()*TAU,s=r*(1+Math.random()*3.6),d=.17+Math.random()*.29;
  particles.push({x,y,c,vx:s*Math.cos(a),vy:s*Math.sin(a),d,t:d})
 }
}
function effects(dt){
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i];p.t-=dt;if(p.t<=0){particles.splice(i,1);continue}
  const f=p.t/p.d;ctx.globalAlpha=f;
  if(p.r){arc(p.x,p.y,p.r*(1-f**3),p.c,4*f);halo(p.x,p.y,p.r,p.c,.62*f)}
  else{p.x+=p.vx*f*dt;p.y+=p.vy*f*dt;line(p.x,p.y,p.x-p.vx*.029*f,p.y-p.vy*.029*f,p.c,2.7*f);star(p.x,p.y,4*f,ivory)}
 }
 ctx.globalAlpha=1
}
function clear(){stick=null;stickKey=false;skillFinger=null;keys.clear();Object.assign(state,{x:0,y:0,held:false,press:false,release:false,pointer:null})}
function toolsBar(){
 return `<div class="tools">${round(mute?'quiet':'sound','mute',mute?'打开音效':'静音')}${round('full','full','全屏')}</div>`
}
function hub(){
 clear();mode='hub';cardHover=-1;
 ui.innerHTML=`<div class="head"><h1>再救<em>一只！</em></h1><span>四种救援行动</span>${toolsBar()}</div>`+
 spec.map((s,i)=>`<button class="pick" data-act="${i}" style="left:${53+i*298}px;--c:${s.c}">
 <span class="idx">0${i+1}</span><div class="copy"><h2>${s.name}</h2><p>${s.line}</p></div>
 <div class="cta"><span>${records[i]?`再来一局　·　已救 ${records[i].saved} 只`:'试玩 36 秒'}</span>${ico('go')}</div></button>`).join('')+
 `<div class="footer"><div><kbd>WASD</kbd> 移动　　 <kbd>空格</kbd> 行动　　 <kbd>Esc</kbd> 暂停</div><div>触屏拖动走位，右手按行动键</div></div>`;
 for(const b of ui.querySelectorAll('.pick')){
  b.onpointerenter=()=>cardHover=+b.dataset.act;b.onpointerleave=()=>cardHover=-1
 }
}
function emblem(i,tm){
 const c=spec[i].c,base=spec[i].c;
 ctx.save();ctx.translate(53+298*i,145);ctx.beginPath();ctx.roundRect(0,0,280,471,30);ctx.clip();
 const g=ctx.createLinearGradient(0,0,0,477);
 g.addColorStop(0,['#22645d','#905335','#46407f','#1e5b82'][i]);g.addColorStop(.56,'#102839');g.addColorStop(1,'#0a1d2a');rect(0,0,280,471,g);
 ctx.save();ctx.globalAlpha=.27;ctx.drawImage(i%2?art.storm:art.deck,0,0,280,262);ctx.restore();
 const fade=ctx.createLinearGradient(0,182,0,268);fade.addColorStop(0,'#10283900');fade.addColorStop(1,'#102839');rect(0,182,280,86,fade);
 ctx.save();ctx.translate(140,143);if(cardHover===i)ctx.scale(1.05,1.05);
 const a=Math.sin(tm*2+i),dy=a*5;
 halo(0,0,168,c,.63);halo(0,0,103,c,.36);
 for(let j=0;j<17;j++){
  const an=j*2.43+tm*.09;star(122*Math.cos(an),106*Math.sin(an),3+Math.sin(an+tm*2)*2,'#fff4d599')
 }
 function friend(k,x,y,w,rot=0,flip=false){
  ctx.save();ctx.shadowColor='#0c12278f';ctx.shadowBlur=11;ctx.shadowOffsetY=8;
  stamp(k<6?spr.pilots[k]:spr.pals[k-6],x,y+dy,w,w,rot,flip);ctx.restore()
 }
 function trail(x,y,i,j,k,l,c){
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(i,j,k,l);
  ctx.lineWidth=17;ctx.strokeStyle=c+'48';ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle=c;ctx.stroke();
  ctx.setLineDash([8,7]);ctx.lineDashOffset=-tm*45;ctx.strokeStyle=ivory;ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
 }
 if(i===0){
  trail(-145,-30,-35,132,111,42,c);trail(-95,-80,-21,31,83,9,gold);
  friend(4,-88,9,87,.08);friend(5,-26,-44,89,-.12);friend(3,43,23,150,-.06)
 }else if(i===1){
  for(const side of [-1,1]){
   trail(side*160,-71,side*101,13,0,68,c);trail(side*135,77,side*88,21,0,48,ivory)
  }
  friend(4,-85,-8,89,.16);friend(5,86,-36,91,-.15,true);friend(0,1,25,149);
  arc(14,54,58+6*Math.sin(tm*4),c+'72',2)
 }else if(i===2){
  trail(-138,65,-17,157,66,-42,c);trail(-89,59,-130,-100,73,-46,gold);
  friend(1,-26,20,153,-.08);const u=35+Math.sin(tm*2.6)*10;
  halo(66,-u,51,gold);oval(66,-u,27,27,gold);arc(66,-u,26,ivory,2.7);
  arc(38,-u,23,ivory,3,-1,1);arc(94,-u,23,ivory,3,Math.PI-1,Math.PI+1);star(64,-u-8,9,'#ffffff')
 }else{
  trail(-127,-64,0,183,111,-94,c);trail(-99,50,-5,161,107,-58,ivory);
  friend(10,-31,1,142,-.18);friend(9,73,-45,87,.09,true);
  arc(-31,dy,71,'#c4faffbd',2.4);arc(73,-45+dy,47,'#fff6dbba',1.9);star(-81,-46+dy,12,ivory)
 }
 ctx.restore();ctx.restore()
}
function coverDraw(tm){
 ctx.drawImage(art.room,0,0);rect(0,0,W,H,'#02182acc');
 halo(817,33,484,'#2d82aa',.28);mist(tm,42,true);
 for(let i=0;i<4;i++)emblem(i,tm)
}
function loadGame(i){
 clear();particles.length=0;t=0;clock=0;which=i;game=spec[i].create();mode='ready';hud();sfx('tap')
}
function hud(){
 const s=spec[which];
 stage.style.setProperty('--c',s.c);
 ui.innerHTML=`<div id="hud">${round('back','home','选择玩法')}<div><h2>${s.name}</h2><small>${s.hint}</small></div>
 <div class="score" id="score"></div>${round('pause','pause','暂停')}</div>
 <div id="timer">36</div>
 <div class="soft">${which===3?'左右 / 拖动移艇':'WASD / 拖动走位'}</div><div id="hint"></div>
 <button id="skill" aria-label="发动技能"><span>空格</span><b></b></button>`;
 refresh(game.status())
}
function refresh(s){
 const k=read('skill');if(!k)return;
 const num=Math.ceil(36-t-1e-5);
 if(read('timer').textContent!==String(num))read('timer').textContent=Math.max(0,num);
 const text=`救回 <b>${s.saved}</b>击破 <b>${s.kills}</b>${spec[which].stat} <b>${s.best}</b>`;
 if(read('score').innerHTML!==text)read('score').innerHTML=text;
 const hint=mode==='ready'?['移动引怪，沿着脚印发动追击','按住预览，松开让全队冲向你','按空格发球，跑到落点接球','左右移艇，按住弹回，松开接回'][which]:s.hint;
 if(read('hint').textContent!==hint)read('hint').textContent=hint;
 if(k.lastChild.textContent!==s.button)k.lastChild.textContent=s.button;
 k.classList.toggle('off',!s.ready);k.style.transform=state.held?'scale(.94)':''
}
function overlay(end){
 const s=game.status(),k=spec[which];
 clear();mode=end?'over':'pause';
 if(end){records[which]=s;sfx('pet')}
 ui.innerHTML=`<div class="veil"><div class="dialog">
 <strong>${end?'本次救援记录':'暂停行动'}</strong><h1>${k.name}</h1>
 <p>${end?['下次试试绕一个弯，让追兵沿脚印排成一列。','下次试试让两条归队路线穿过同一只大怪。','下次试试等满八传，再站稳接住它。','落点靠近弹床边缘时，伙伴会斜着飞出去。'][which]:k.action}</p>
 <div class="stats">${[[s.saved,'救回伙伴'],[s.kills,'击破'],[s.best,k.stat]].map(([v,h])=>`<div><b>${v}</b>${h}</div>`).join('')}</div>
 <div class="row">${button('home','选玩法')}${button('retry','再来一局')}${end?button('next','换一种试试','primary'):button('continue','继续','primary')}</div>
 </div></div>`
}
function playDraw(dt){
 ctx.drawImage(which===2||which===3?art.storm:art.deck,0,0);
 rect(0,0,W,H,'#05192823');mist(t,22);
 const fade=ctx.createLinearGradient(0,0,0,720);
 for(const [p,v] of [[0,'fc'],[.11,'be'],[.18,'00'],[.81,'00'],[.9,'d4'],[1,'ff']])fade.addColorStop(p,'#061526'+v);
 rect(0,0,W,H,fade);
 ctx.save();game.draw();ctx.restore();effects(dt);
 if(mode==='play'||mode==='ready'){
  if(stick&&which!==3){
   oval(stick.x,stick.y,54,54,'#06162880');arc(stick.x,stick.y,54,'#baddffaa',2);oval(stick.x+state.x*36,stick.y+state.y*36,20,20,'#d9faffc9')
  }
  const s=game.status(),c=spec[which].c;
  pill(519,75,242,5,'#d5e8ff35');pill(519,75,242*(1-t/36),5,c);
  pill(460,684,360,5,'#cedff638');pill(460,684,360*clamp(s.meter,0,1),5,c);refresh(s);
  if(mode==='ready'){
   const txt=which===3?'左右移动或按住弹回，开始救援':'移动或出招后开始计时';
   const y=which===3?412:565;pill(431,y-29,418,57,'#05192def',29);textAt(txt,640,y,21,c)
  }
 }
}
function transition(k){
 openAudio();sfx('tap');
 if(['0','1','2','3'].includes(k))loadGame(Number(k));
 else if(k==='home')hub();
 else if(k==='pause')overlay(false);
 else if(k==='continue'){mode='play';hud()}
 else if(k==='retry')loadGame(which);
 else if(k==='next')loadGame((which+1)%4);
 else if(k==='mute'){mute=!mute;hub()}
 else if(k==='full')(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>{})
}
function fit(){
 turn=innerHeight>innerWidth;
 scale=Math.min((turn?innerHeight:innerWidth)/W,(turn?innerWidth:innerHeight)/H);
 stage.style.transform='translate(-50%,-50%) '+(turn?'rotate(90deg) ':'')+'scale('+scale+')'
}
function at(e){
 const a=stage.getBoundingClientRect();
 return turn?{x:(e.clientY-a.top)/scale,y:(a.right-e.clientX)/scale}:{x:(e.clientX-a.left)/scale,y:(e.clientY-a.top)/scale}
}
function updateHeld(){
 const h=skillFinger!==null||keys.has('Space');
 if(h&&!state.held)state.press=true;
 if(!h&&state.held)state.release=true;
 state.held=h
}
function begin(){if(mode==='ready')mode='play'}
ui.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el)transition(el.dataset.act)});
stage.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('pointerdown',e=>{
 openAudio();
 if(!['ready','play'].includes(mode))return;
 if(e.target.closest('#skill')||e.button===2){
  e.preventDefault();begin();skillFinger=e.pointerId;stage.setPointerCapture(e.pointerId);updateHeld()
 }else if(e.target===canvas&&!stick){
  begin();stage.setPointerCapture(e.pointerId);stick={...at(e),id:e.pointerId};state.pointer=at(e)
 }
});
stage.addEventListener('pointermove',e=>{
 if(stick?.id===e.pointerId)state.pointer=at(e)
});
for(const n of ['lostpointercapture','pointerup','pointercancel'])stage.addEventListener(n,e=>{
 if(skillFinger===e.pointerId){skillFinger=null;updateHeld()}
 if(stick?.id===e.pointerId){stick=null;state.pointer=null}
});
const moves=['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if(mode==='hub'&&'1234'.split('').includes(e.key)){transition(String(Number(e.key)-1));return}
 if(mode==='boot')return;
 if(e.code==='Escape'||e.code==='KeyP'){
  if(mode==='pause')transition('continue');else if(mode==='play')transition('pause');else hub();return
 }
 if(e.code==='KeyR'&&mode!=='hub'){transition('retry');return}
 if(mode==='ready'||mode==='play'){
  if(e.code==='Space'||moves.includes(e.code)){
   e.preventDefault();openAudio();begin();keys.add(e.code);updateHeld()
  }
 }
});
window.addEventListener('keyup',e=>{keys.delete(e.code);updateHeld()});
window.addEventListener('blur',()=>{if(mode==='play')overlay(false)});
window.addEventListener('resize',fit);
function frame(ms){
 let dt=clamp((ms-(startAt||ms))*.001,0,.086);startAt=ms;
 ctx.lineCap='round';ctx.lineJoin='round';
 if(mode==='hub')coverDraw(ms*.001);
 else if(game){
  if(mode==='play'){
   const has=(a,b)=>+(keys.has(a)||keys.has(b));
   let x=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft'),y=has('KeyS','ArrowDown')-has('KeyW','ArrowUp');
   if(stick){x=(state.pointer.x-stick.x)/42;y=(state.pointer.y-stick.y)/42}
   const mag=Math.max(Math.hypot(x,y),1);state.x=x/mag;state.y=y/mag;
   if(mag>2&&stick){stick.x=state.pointer.x-state.x*74;stick.y=state.pointer.y-state.y*74}
   clock+=dt;
   while(clock>=1/60&&t<36-1e-6){
    t+=1/60;clock-=1/60;game.step(1/60,state);state.press=false;state.release=false
   }
   if(t>=36-1e-6)overlay(true)
  }
  playDraw(mode==='play'?dt:0)
 }
 frameId=requestAnimationFrame(frame)
}
(async()=>{
 fit();
 await Promise.all(Object.entries(sources).map(async([k,src])=>{const im=new Image();im.src=src;await im.decode();art[k]=im}));
 prepare();hub();requestAnimationFrame(frame)
})().catch(e=>{ui.textContent='请重新打开试玩文件。';console.error(e)});
