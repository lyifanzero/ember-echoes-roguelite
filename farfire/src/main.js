function paintRoom(t){
 ctx.drawImage(atlas.room,0,0,W,H);
 for(let j=1;j<=23;j++){
  const a=j*28.5;ctx.globalAlpha=.5+.42*Math.sin(t*1.5+a);
  sparkle(368+(j*361%512),67+j*43%192,1+(j%4),'#dfecff')
 }
 ctx.globalAlpha=1;
 for(let i=0;i<3;i++){
  const k=profile.stands[i],x=444+198*i;
  if(k==null){
   oval(x,330,19,19,'#06152ba4');arc(x,330,19,'#ffe1a19c',1.5);print('+',x,329,23,'#ffe6a6');continue
  }
  oval(x,355,53,8,'#140e1855');glow(x,313,105,loot[k][4]+(k===6||k===1?'aa':'47'));stamp(spr.relics[k],x,303,121);
  const dt=t*2+i;
  sparkle(x+Math.sin(dt)*46,251+Math.cos(dt*.57)*8,4,'#ffe6b2')
 }
 for(let i=0;i<3;i++){
  const love=affection>t&&i===companion,phase=i*4.88+t*.46;
  const step=Math.sin(phase),moving=Math.abs(Math.cos(phase))>.55&&!love,nap=!moving&&step<0&&!love;
  const x=285+i*344+step*98,y=529+Math.cos(phase*2)*35;
  const bounce=love?Math.abs(Math.sin(8*t))*22:moving?Math.abs(Math.sin(t*6))*6:Math.cos(t*3)*1.5;
  oval(x,y+57,54,12,'#21122361');
  const sprite=nap?spr.buddies[i+3]:moving?spr.buddies[i]:spr.pets[i+3];
  stamp(sprite,x,y-bounce+(nap?18:0),144,144,moving?.04*Math.cos(t*6):0,Math.cos(phase)<0);
  if(love)print('♥',x,y-103-bounce,31,'#ff9181');
  else if(nap)print('z Z',x+32,y-79+Math.cos(t*2)*5,20,'#fff2c7');
  const btn=document.getElementById('buddy'+i);
  if(btn){btn.style.left=(x-76)+'px';btn.style.top=(y-84)+'px'}
 }
 for(let i=0;i<19;i++){
  const x=(t*(7+i%6)+i*793)%1280,y=700-((t*(8+i%6)+i*531)%620);
  rect(x,y,3,3,'#ffde8d8c')
 }
}
function updateFight(dt){
 const down=(a,b)=>+(keys.has(a)||keys.has(b));
 const x=stick?.dx??(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'));
 const y=stick?.dy??(down('KeyS','ArrowDown')-down('KeyW','ArrowUp'));
 while(dt>0){const h=Math.min(dt,1/60);step(battle,h,x,y);dt-=h}
 for(const k of new Set(battle.sounds))sound.play(k);
 battle.sounds.length=0;
 if(battle.end)afterBattle();else if(battle.choices)switchTo('box')
}
let prevTime;
function frame(ms){
 const dt=Math.max(0,Math.min(.095,(ms-(prevTime??ms))/1000));prevTime=ms;
 if(ms>tipUntil&&toast.textContent)toast.textContent='';
 sound.update();
 if(mode==='fight')updateFight(dt);
 const m=mode==='audio'?previous:mode;
 if(m==='home'||m==='cabinet'){if(mode==='home')homeT+=dt;paintRoom(homeT)}
 else if(['fight','pause','box','confirm','perk','path','fork'].includes(m))paintBattle(battle);
 else if(m==='title'||m==='guide')paintTitle(ms*.001);
 else ctx.drawImage(m==='end'?atlas.room:atlas.cover,0,0,W,H);
 requestAnimationFrame(frame)
}
(async()=>{
 fit();
 await Promise.all(Object.entries(sources).map(async([k,src])=>{
  const im=new Image();im.src=src;await im.decode();atlas[k]=im
 }));
 populate();switchTo('title');requestAnimationFrame(frame)
})().catch(e=>{ui.textContent='读取游戏资源失败，请重新打开文件。';console.error(e)});
