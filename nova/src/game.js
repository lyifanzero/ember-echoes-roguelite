const SAVE='emberEcho.rescue.2',keys=new Set();
let profile=fresh(),checkpoint=null,mode='loading',previous='title',run,battle,result,trial,stick=null,turn=false,scale=1,goal=3,risk=0;
let pressed=false,skillId=null,buffer=0,tipUntil=0,storeOK=true;
try{
 const data=JSON.parse(localStorage.getItem(SAVE));
 if(data){profile=Object.assign(profile,data.profile);checkpoint=data.checkpoint}
}catch{storeOK=false}
function validTarget(k){return k===profile.pal?3+(k-2)%3:k}
const nextTarget=()=>[3,4,5].find(locked)??validTarget(3+profile.flights%3);
goal=nextTarget();risk=profile.stage||0;
function tip(s,ms=2450){toast.textContent=s;tipUntil=performance.now()+ms}
function persist(){
 if(editSave)return;
 try{localStorage.setItem(SAVE,JSON.stringify({profile,checkpoint}))}catch{storeOK=false}
}
function clearInput(){stick=null;drag=null;skillId=null;pressed=false;buffer=0;keys.clear()}
function preview(force=false){
 trial=combat(runState(profile.pet,profile.pal),true);
 trial.fire=1.15;trial.playAt=force?.02:.81;trial.reset=force?3.65:4.38;
 if(profile.pet===1){trial.x=715;for(let i=0;i<8;i++)spawn(trial,0,633+Math.cos(i*1.3)*70,362+Math.sin(i*1.3)*113)}
 for(let i=0;i<7;i++)spawn(trial,0,790+i*27,288+i*17)
}
const views={title:titleView,crew:crewView,guide:guideView,audio:settingsView,pause:pauseView,upgrade:upgradeView,route:travelView,fork:forkView,end:endView,home:drawHomeUI,edit:drawHomeUI,
 fight:()=>sq('pause','pause','暂停').replace('class="sq"','class="sq fightBtn"')+action('','cast','cast','aria-label="释放招式"')};
function screen(m){
 if(mode!==m){clearInput();toast.textContent=''}
 mode=m;
 if(m==='crew'){goal=validTarget(goal);preview()}
 if(m==='fight'&&run.casts===0&&battle.t===0)banner(battle,'向敌群出招','WASD 或拖动走位　·　按空格或点右下角',2.45);
 if(m==='home'&&!roster().includes(resident))resident=roster()[0];
 if(m==='fight')sound.song(battle.boss?'boss':'field');
 else if(m==='home'&&placed(3))sound.song('vinyl');
 else if(m!=='audio')sound.song(['title','guide','home','edit'].includes(m)?'cabin':'rest');
 ui.innerHTML=views[m]();
 if(!storeOK&&m==='title')tip('当前浏览器未开放本地存档，本次进度只在此页面有效。',5100)
}
function travel(r){
 run=r;checkpoint=JSON.parse(JSON.stringify(run));persist();battle=combat(run);screen('fight');sound.play('go')
}
function launch(){
 profile.stage=risk;const seed=(Math.random()*4294967296)>>>0;travel(runState(profile.pet,profile.pal,goal,risk,seed))
}
function finish(won,leave){
 result=settle(profile,run,won,leave);checkpoint=null;goal=nextTarget();
 resident=result.newFaces[0]??result.saved[0]??profile.pal;walkers=[];persist();screen('end');sound.play(won||leave?'win':'dead')
}
function act(code){
 sound.init();
 const [cmd,value,choice]=code.split(':'),v=Number(value);
 if(cmd!=='cast')sound.play('tap');
 switch(cmd){
  case 'title':case 'home':case 'guide':case 'crew':case 'pause':screen(cmd);break;
  case 'audio':previous=mode;screen('audio');break;
  case 'close':screen(previous);break;
  case 'mute':case 'calm':case 'assist':profile[cmd]=!profile[cmd];sound.set();persist();screen(mode);break;
  case 'fullscreen':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>tip('此浏览器不支持全屏'));break;
  case 'pet':profile.pet=v;persist();screen('crew');break;
  case 'pal':
   if(locked(v)){goal=v;screen('crew');tip('已选中'+pals[v][0]+'的求救信号。带回家后可结伴出发。')}
   else{profile.pal=v;persist();screen('crew')}
   break;
  case 'target':goal=3+(goal-2)%3;screen('crew');break;
  case 'risk':risk=1-risk;screen('crew');if(risk)tip('敌群更密集，生命和伤害提高。');break;
  case 'try':preview(true);break;
  case 'again':case 'launch':launch();break;
  case 'resume':if(checkpoint)travel(checkpoint);break;
  case 'cast':break;
  case 'unpause':screen('fight');break;
  case 'roll':
   if(run.rerolls){run.rerolls--;battle.draft=draft(run,battle.draft);screen('upgrade')}
   break;
  case 'take':case 'heal':
   if(mode!=='upgrade')break;
   takeUpgrade(battle,cmd==='heal'?-1:v);screen('fight');break;
  case 'travel':run.stage=2;run.target=v;run.branch=Number(choice);run.hp=Math.min(run.max,run.hp+14);travel(run);break;
  case 'safe':run.safe=v;screen('fork');break;
  case 'leave':finish(false,true);break;
  case 'boss':run.stage=3;run.hp=Math.min(run.max,run.hp+20);travel(run);break;
  default:if(mode==='edit'||mode==='home')activateRoom(cmd,v)
 }
}
const taps=new Map();
let lastTap=-1000;
ui.addEventListener('pointerdown',e=>{
 const el=e.target.closest('button[data-act]');
 if(e.pointerType!=='touch'||!el||el.disabled||el.dataset.act==='cast')return;
 taps.set(e.pointerId,{el,x:e.clientX,y:e.clientY})
});
ui.addEventListener('pointercancel',e=>taps.delete(e.pointerId));
ui.addEventListener('pointerup',e=>{
 const tap=taps.get(e.pointerId);if(!tap)return;
 taps.delete(e.pointerId);lastTap=performance.now();
 if(Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<20&&tap.el.isConnected&&!tap.el.disabled)act(tap.el.dataset.act)
});
ui.addEventListener('click',e=>{
 if(e.detail!==0&&performance.now()-lastTap<450)return;
 const el=e.target.closest('button[data-act]');if(el&&!el.disabled)act(el.dataset.act)
});
ui.addEventListener('input',e=>{
 const k=e.target.dataset.volume;if(!k)return;
 profile[k]=Number(e.target.value);document.getElementById(k).textContent=profile[k];sound.set();persist()
});
function fit(){
 turn=innerHeight>innerWidth*1.06;
 scale=turn?Math.min(innerHeight/W,innerWidth/H):Math.min(innerWidth/W,innerHeight/H);
 stage.style.transform='translate(-50%,-50%) '+(turn?'rotate(90deg) ':'')+'scale('+scale+')'
}
function point(e){
 const a=stage.getBoundingClientRect();
 return turn?{x:(e.clientY-a.top)/scale,y:(a.right-e.clientX)/scale}:{x:(e.clientX-a.left)/scale,y:(e.clientY-a.top)/scale}
}
stage.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('pointerdown',e=>{
 sound.init();
 if(mode==='fight'&&(e.target.closest('.cast')||e.button===2)){
  e.preventDefault();stage.setPointerCapture(e.pointerId);skillId=e.pointerId;buffer=.19;return
 }
 if(e.target!==canvas)return;
 if(mode==='home'||mode==='edit')return roomPointer(point(e),e.pointerId);
 if(mode!=='fight'||stick)return;
 e.preventDefault();canvas.setPointerCapture(e.pointerId);
 stick={...point(e),dx:0,dy:0,id:e.pointerId}
});
canvas.addEventListener('pointermove',e=>{
 if(drag&&drag.id===e.pointerId&&mode==='edit'){
  const p=point(e);arrange(selected,p.x+drag.dx,p.y+drag.dy);return
 }
 if(stick?.id!==e.pointerId)return;
 const p=point(e),dx=p.x-stick.x,dy=p.y-stick.y,len=Math.hypot(dx,dy),n=Math.max(36,len);
 stick.dx=dx/n;stick.dy=dy/n;
 if(len>88){stick.x=p.x-80*stick.dx;stick.y=p.y-80*stick.dy}
});
for(const k of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(k,e=>{
 if(drag?.id===e.pointerId)drag=null;
 if(stick?.id===e.pointerId)stick=null;
 if(skillId===e.pointerId)skillId=null
});
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(mode==='fight'&&['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){keys.add(e.code);e.preventDefault()}
 if(e.code==='Space'&&(mode==='fight'||mode==='crew')){
  e.preventDefault();if(e.repeat)return;
  if(mode==='crew')act('try');else{pressed=true;buffer=.19}return
 }
 if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyP'){
  const k={fight:'pause',pause:'unpause',audio:'close',guide:'title',crew:'title',home:'title',edit:'cancelEdit'}[mode];if(k)act(k)
 }
 if(mode==='upgrade'&&['1','2','3'].includes(e.key)){
  const i=battle.draft[Number(e.key)-1];if(i!==undefined)act('take:'+i)
 }
 if(e.key==='Enter'&&document.activeElement.tagName!=='BUTTON'&&['title','crew'].includes(mode))act(mode==='crew'?'launch':checkpoint?'resume':'crew')
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')pressed=false});
window.addEventListener('resize',fit);
function loseFocus(){clearInput();if(mode==='fight')screen('pause')}
window.addEventListener('blur',loseFocus);document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()});
