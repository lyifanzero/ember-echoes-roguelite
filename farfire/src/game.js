const localKey='farfire.v1';
let persistent=true;
function readSave(){
 try{return JSON.parse(localStorage.getItem(localKey))||{}}catch{persistent=false;return {}}
}
const save=readSave(),profile=Object.assign(freshProfile(),save.profile||{});
let suspend=save.suspend||null;
let mode='title',run,battle,lead=profile.pet,kit=profile.kit.slice(),lengthChoice=profile.length;
let fromHome=false,previous='title',swapId=null,paths=[],perks=[],recovery=0,outcome;
let displayItem=0,focusStand=0,homeT=0,companion=-1,affection=0,stick=null,scale=1,turn=false;
let keys=new Set(),tipUntil=0;
const toast=document.getElementById('tip');
function showTip(s,duration=2400){toast.textContent=s;tipUntil=performance.now()+duration}
function persist(){
 try{localStorage.setItem(localKey,JSON.stringify({profile,suspend}));persistent=true}catch{persistent=false}
}
function saveStop(){suspend=structuredClone(run);persist()}
function release(){stick=null;keys.clear()}
function switchTo(m){
 release();mode=m;toast.textContent='';
 const render={title:titleView,guide:guideView,audio:audioView,crew:crewView,pause:pauseView,box:boxView,perk:perkView,path:routeView,fork:forkView,
  end:endView,home:homeView,cabinet:cabinetView,
  confirm:()=>dialog('<h2>确认放弃这次远征？</h2><p style="margin:20px 0">本局装备与货物将丢失，已摆放的收藏不受影响。</p><div class="actions">'+action('继续战斗','unpause','primary')+action('确认放弃','quit')+'</div>'),
  fight:()=>`<div style="position:absolute;top:25px;right:30px">${sq('pause','pause','暂停')}</div>`
 };
 ui.innerHTML=render[m]();
 if(m==='fight')sound.song(battle.boss?'boss':'field');
 else if(['title','home','guide','cabinet'].includes(m))sound.song('cabin');
 else if(m!=='audio')sound.song('rest');
 if(m==='title'&&!persistent)showTip('浏览器不支持本地存档，本次进度仅在当前页面保留。',4400)
}
function arrive(){
 saveStop();battle=startWorld(run);bakeGround(run.route);sound.play('go');switchTo('fight')
}
function launch(){
 if(kit.length!==2)return;
 profile.kit=kit.slice();profile.pet=lead;profile.length=lengthChoice;
 run=newRun(lead,kit,lengthChoice,Math.floor(Math.random()*4294967295));fromHome=false;
 arrive()
}
function finish(win,escaped){
 outcome={win,escaped,last:battle.lastHit,...bank(profile,run,win,escaped)};
 suspend=null;persist();sound.play(win||escaped?'win':'dead');switchTo('end')
}
function afterBattle(){
 if(battle.end==='win')return finish(true,false);
 if(battle.end==='dead')return finish(false,false);
 recovery=Math.min(17,run.max-run.hp);run.hp+=recovery;
 const pool=skills.map((_,i)=>i).filter(i=>!run.mods.includes(i));
 perks=drawN(run,pool,3);sound.play('level');switchTo('perk')
}
function navigate(){
 const available=routes.slice(0,-1).map((_,i)=>i).filter(i=>i!==run.route);
 paths=drawN(run,available,3);
 const unseen=available.filter(i=>!run.cargo.includes(routes[i].c)&&!profile.owned.includes(routes[i].c));
 if(unseen.length&&!paths.some(i=>unseen.includes(i)))paths[1]=drawN(run,unseen,1)[0];
 switchTo('path')
}
function chooseCourse(){
 if(run.len===3?run.stage===2:[3,6].includes(run.stage))switchTo('fork');
 else if(run.stage===run.len-1)travel(6);
 else navigate()
}
function travel(i){run.route=i;run.stage++;arrive()}
function closeBox(){
 battle.choices=null;swapId=null;battle.inv=Math.max(battle.inv,.88);switchTo('fight')
}
function takeGear(id){
 const r=run,slot=r.gear.find(g=>g.id===id&&g.lv<3);
 if(slot&&slot.lv<3){
  slot.lv++;if(id===4&&slot.lv===2)battle.shields++;
  note(battle,slot.lv===2?'解锁 · '+gear[id].effect:gear[id].name+'  Lv.3')
 }else if(!slot&&r.gear.length<6){
  r.gear.push({id,lv:1});if(id===4){battle.shields++;battle.cool[r.gear.length-1]=7}
  note(battle,'装配 · '+gear[id].name)
 }else{swapId=id;switchTo('box');return}
 sound.play('level');closeBox()
}
function openHome(){
 const intro=mode==='end'&&outcome.found.length?loot[outcome.found.at(-1)][3]:profile.owned.length?'点窗台换摆件，或摸摸你的伙伴。':'给窗台带回一点星光吧。点点伙伴，听听它们想说什么。';
 switchTo('home');showTip(intro,3550)
}
function act(str){
 const [cmd,num]=str.split(':'),v=Number(num);
 sound.init();sound.play('tap');
 switch(cmd){
  case 'title':fromHome=false;switchTo('title');break;
  case 'guide':switchTo('guide');break;
  case 'audio':previous=mode;switchTo('audio');break;
  case 'mute':profile.mute=!profile.mute;sound.set();persist();switchTo('audio');break;
  case 'closeAudio':switchTo(previous);break;
  case 'fullscreen':
   try{const prom=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
   prom.catch(()=>showTip('当前浏览器不支持全屏，请在系统浏览器打开。'))}catch{showTip('当前浏览器不支持全屏。')}break;
  case 'crew':fromHome=mode==='home';switchTo('crew');break;
  case 'pet':lead=v;kit=pets[v].kit.slice();switchTo('crew');sound.play('pet');break;
  case 'length':lengthChoice=v;switchTo('crew');break;
  case 'kit':if(kit.includes(v))kit=kit.filter(i=>i!==v);else{if(kit.length===2)kit.shift();kit.push(v)}switchTo('crew');break;
  case 'launch':case 'again':launch();break;
  case 'resumeRun':if(suspend){run=structuredClone(suspend);arrive()}break;
  case 'pause':if(mode==='fight')switchTo('pause');break;
  case 'unpause':switchTo('fight');battle.inv=Math.max(battle.inv,.52);break;
  case 'abandon':switchTo('confirm');break;
  case 'quit':suspend=null;persist();switchTo('title');break;
  case 'saveTitle':switchTo('title');showTip('已保存到本关开始处，继续远征时从这里出发。');break;
  case 'take':takeGear(v);break;
  case 'extra':
   if(v>=4||run.gear.length>=6)break;
   run.gear.push({id:v,lv:1});battle.cool[run.gear.length-1]=.19;
   note(battle,'并联 · '+gear[v].name);sound.play('level');closeBox();break;
  case 'undoSwap':swapId=null;switchTo('box');break;
  case 'swap':
   if(run.gear[v].id===4)battle.shields=0;
   if(run.gear[v].id===5)battle.guns=[];
   run.gear[v]={id:swapId,lv:1};battle.cool[v]=0;closeBox();break;
  case 'salvage':heal(battle,15);closeBox();break;
  case 'learn':learn(run,v);chooseCourse();break;
  case 'skip':run.hp=Math.min(run.max,run.hp+12);chooseCourse();break;
  case 'travel':travel(v);break;
  case 'deeper':if(run.stage===run.len-1)travel(6);else navigate();break;
  case 'extract':finish(false,true);break;
  case 'protect':run.safe=v;switchTo(mode);sound.play('shield');break;
  case 'home':openHome();break;
  case 'stroke':
   companion=v;affection=homeT+2.65;
   {const seen=profile.stands.filter(i=>i!==null&&[2,0,1,2,0,1,2][i]===v);
    const speech=['下次给我带点水，咱们在窗边种一片森林。','你看，灯亮着的时候，老远就能认出我们的船。','这段是鲸鱼的声音，嘘，听它唱完。','看，我伸手就能碰到一颗行星！','明明有两条鱼，刚才我还数到三条。','朝那颗蓝星再飞一点吧，说不定那就是家。','原来我们也可以有自己的日出。'];
    showTip(pets[v].name+'　「'+(seen.length?speech[seen[Math.floor(Math.random()*seen.length)]]:pets[v].line)+'」',2750)}
   sound.play('pet');break;
  case 'stand':case 'cabinet':
   focusStand=cmd==='stand'?v:profile.stands.findIndex(n=>n===null);
   displayItem=profile.stands[focusStand]??profile.owned.at(-1)??0;switchTo('cabinet');break;
  case 'inspect':displayItem=v;switchTo('cabinet');break;
  case 'place':{
   const prev=profile.stands.indexOf(displayItem);
   if(prev!==-1)profile.stands[prev]=profile.stands[v];
   profile.stands[v]=displayItem;persist();switchTo('home');sound.play('loot');showTip(loot[displayItem][3],3700);break
  }
  case 'remove':profile.stands[profile.stands.indexOf(displayItem)]=null;persist();switchTo('home');break
 }
}
ui.addEventListener('click',e=>{const btn=e.target.closest('button[data-act]');if(btn&&!btn.disabled)act(btn.dataset.act)});
ui.addEventListener('input',e=>{
 const k=e.target.dataset.level;if(!k)return;
 profile[k]=Number(e.target.value);document.getElementById(k+'Label').textContent=profile[k];sound.set();persist()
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
screenCanvas.addEventListener('pointerdown',e=>{
 if(mode!=='fight'||stick)return;
 e.preventDefault();screenCanvas.setPointerCapture(e.pointerId);
 stick={...point(e),dx:0,dy:0,id:e.pointerId}
});
screenCanvas.addEventListener('pointermove',e=>{
 if(stick?.id!==e.pointerId)return;
 const p=point(e),dx=p.x-stick.x,dy=p.y-stick.y,len=hypot(dx,dy),n=Math.max(38,len);
 stick.dx=dx/n;stick.dy=dy/n;
 if(len>87){stick.x=p.x-80*stick.dx;stick.y=p.y-80*stick.dy}
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(name,e=>{if(stick?.id===e.pointerId)stick=null});
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(mode==='fight'&&['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){keys.add(e.code);e.preventDefault()}
 if(e.repeat)return;
 if(e.key==='Escape'||e.code==='KeyP'&&['fight','pause'].includes(mode)){
  const cmd={fight:'pause',pause:'unpause',audio:'closeAudio',guide:'title',crew:fromHome?'home':'title',home:'title',cabinet:'home',confirm:'unpause'}[mode];if(cmd)act(cmd)
 }
 if(e.key==='Enter'&&document.activeElement.tagName!=='BUTTON'&&['title','crew'].includes(mode))act(mode==='crew'?'launch':suspend?'resumeRun':'crew')
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('resize',fit);
function blur(){release();if(mode==='fight')switchTo('pause')}
window.addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
