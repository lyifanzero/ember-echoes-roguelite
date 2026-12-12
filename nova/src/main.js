function paintPreview(dt){
 ctx.drawImage(art.deck,0,0);rect(0,0,W,H,'#041b29b9');
 if(trial.t>trial.reset)preview();
 const b=trial;
 while(dt>0){
  const h=Math.min(dt,1/60);
  step(b,h,0,0,b.t>b.playAt&&!b.r.casts);dt-=h
 }
 if(b.playAt<.1)for(const k of b.sounds)sound.play(k);
 b.sounds.length=0;
 ctx.save();ctx.beginPath();ctx.roundRect(586,99,648,343,36);ctx.clip();
 ctx.translate(196,-109);ctx.scale(1,1);paintBattle(b);ctx.restore();
 const g=ctx.createLinearGradient(0,342,0,441);g.addColorStop(0,'#041b2800');g.addColorStop(1,'#031624cc');
 ctx.save();ctx.beginPath();ctx.roundRect(586,99,648,343,36);ctx.clip();rect(585,342,649,101,g);ctx.restore()
}
function playStep(dt){
 const down=(a,b)=>+(keys.has(a)||keys.has(b)),b=battle;
 const dx=stick?.dx??(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'));
 const dy=stick?.dy??(down('KeyS','ArrowDown')-down('KeyW','ArrowUp'));
 while(dt>0&&!b.end&&!b.draft){
  const h=Math.min(dt,1/60),before=run.casts;
  step(b,h,dx,dy,buffer>0||b.surge>0&&(pressed||skillId!==null),profile.assist);
  if(before!==run.casts)buffer=0;
  buffer=Math.max(0,buffer-h);dt-=h
 }
 for(const k of b.sounds)sound.play(k);
 b.sounds.length=0;
 sound.song(b.surge?'burst':b.boss?'boss':'field');
 if(b.end==='next')screen(run.stage===1?'route':'fork');
 else if(b.end==='win'){
  if(!b.victory){
   b.victory=1.24;ring(b,b.core,ivory,486,1.14);sparks(b,b.core,gold,54,824);
   banner(b,'日蚀消散','全员返航',1.26);sound.play('boom')
  }
  b.victory-=dt||1/60;
  for(const v of b.visual)v.t-=dt||1/60;
  b.visual=b.visual.filter(v=>v.t>0);
  if(b.banner)b.banner.left=b.victory;
  if(b.victory<=0)finish(true,false)
 }else if(b.end)finish(false,false);
 else if(b.draft)screen('upgrade')
}
let last;
function frame(ms){
 const dt=clamp((ms-(last??ms))/1000,0,.096);last=ms;
 if(ms>tipUntil&&toast.textContent)toast.textContent='';
 sound.update();
 if(mode==='fight')playStep(dt);
 const m=mode==='audio'?previous:mode;
 if(m==='home'||m==='edit'){roomTime+=dt;paintRoom(roomTime,dt)}
 else if(m==='crew')paintPreview(dt);
 else if(m==='end')ctx.drawImage(art.room,0,0);
 else if(m==='title'||m==='guide')titleArt(ms*.001);
 else if(battle)paintBattle(battle);
 requestAnimationFrame(frame)
}
(async()=>{
 fit();
 await Promise.all(Object.entries(sources).map(async([k,src])=>{
  const im=new Image();im.src=src;await im.decode();art[k]=im
 }));
 prepare();screen('title');requestAnimationFrame(frame)
})().catch(e=>{ui.textContent='载入失败，请重新打开游戏。';console.error(e)});
