const sound=(()=>{
 let ac,main,music,fx,clock=0,index=0,track='',last={};
 const lines={
  vinyl:[[48,52,55,59],[45,52,55,60],[41,48,52,55],[43,50,53,57],[40,47,50,55],[45,52,55,60],[38,45,48,53],[43,50,55,59]],
  burst:[[45,52,57,60],[41,48,53,57],[43,50,55,59],[47,54,57,62]],
  cabin:[[50,57,62,66],[45,52,57,64],[47,54,59,62],[43,50,57,59],[50,57,62,66],[40,47,55,59],[43,50,55,62],[45,52,57,64]],
  field:[[40,47,52,55],[36,43,48,52],[43,50,55,59],[38,45,50,54]],
  boss:[[35,42,47,50],[35,42,47,53],[31,38,43,47],[30,37,42,46]],
  rest:[[45,52,57,61],[42,49,54,57],[38,45,50,54],[40,47,52,59]]
 };
 function set(){
  if(!ac)return;
  for(const [g,v] of [[main,profile.mute?0:.68],[music,profile.music/100],[fx,profile.fx/100]])g.gain.setTargetAtTime(v,ac.currentTime,.035)
 }
 function init(){
  if(!window.AudioContext)return;
  if(!ac){
   ac=new AudioContext();main=ac.createGain();main.connect(ac.destination);
   music=ac.createGain();fx=ac.createGain();music.connect(main);fx.connect(main);set()
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
 }
 function tone(hz,dur,v,type='sine',end=0,when=0,bus=fx,attack=.005){
  if(!ac||profile.mute||!hz)return;
  const at=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,at);
  if(end)o.frequency.exponentialRampToValueAtTime(end,at+dur);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(v,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+dur);
  o.connect(g).connect(bus);o.start(at);o.stop(at+dur+.03)
 }
 let rush;
 function noise(pitch,seconds,v,delay=0){
  if(!rush){rush=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const buf=rush.getChannelData(0);for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1}
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain(),at=ac.currentTime+delay;
  src.buffer=rush;filter.type='bandpass';filter.frequency.setValueAtTime(pitch,at);filter.frequency.exponentialRampToValueAtTime(pitch*.16,at+seconds);
  g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(v,at+.017);g.gain.exponentialRampToValueAtTime(.001,at+seconds);
  src.connect(filter).connect(g).connect(fx);src.start(at);src.stop(at+seconds+.01)
 }
 const hz=m=>440*Math.pow(2,(m-69)/12);
 function song(id){if(id!==track){index=0;clock=0;track=id}}
 function update(){
  if(!ac||ac.state!=='running'||!track||profile.mute||ac.currentTime<clock-.08)return;
  const extra=track==='burst',b=track==='boss',battle=extra||b||track==='field',len=extra?.098:b?.115:battle?.145:track==='rest'?.215:.285;
  const chords=lines[track],j=index%16,ch=chords[Math.floor(index/16)%chords.length],at=Math.max(0,clock-ac.currentTime);
  const play=(n,l,v,t='sine',a=.015)=>tone(hz(n),l,v,t,0,at,music,a);
  if(j%8===0){
   for(const m of ch)play(m+12,len*10,.041,'sine',.21);
   play(ch[0]-12,len*7,.115,'triangle');
  }
  if(battle){
   if(j%2===0)play(ch[[0,0,1,0,3,0,2,1][j/2]],.21,.14,'triangle');
   if(j%4===0)tone(143,.24,.28,'sine',35,at,music);
   if(extra&&j%2===0)play(ch[j/2%4]+24,.3,.083,'triangle');
   if(j%4===2)tone(1290,.063,.018,'square',110,at,music);
   if([2,5,8,11,13,14].includes(j))play(ch[(j+Math.floor(index/16))%4]+12,.34,.044,'square');
  }else{
   const riff=[1,2,3,-1,2,-1,0,1,3,-1,2,0,-1,2,1,-1][j];
   if(riff>=0){play(ch[riff]+12,1.4,.145,'sine');play(ch[riff]+24,.45,.018,'triangle')}
   if(j===0||j===6||j===12)play(ch[j===6?2:3]+12,2.8,.046,'triangle',.36)
  }
  clock=Math.max(clock,ac.currentTime)+len;index++;
 }
 const bank={
  tap:[617,.09,.11,'triangle',895],shot:[630,.095,.045,'triangle',166],scatter:[236,.135,.065,'sawtooth',49],
  kill:[132,.1,.06,'triangle',48],blade:[570,.06,.048,'sine',92],beam:[995,.096,.046,'sine',260],deploy:[198,.11,.12,'square',396],
  xp:[1034,.107,.064,'sine',1570],foe:[400,.12,.043,'sine',136],hurt:[243,.23,.2,'sawtooth',38],pulse:[420,.3,.1,'sine',48],
  shield:[350,.2,.14,'triangle',1050],impact:[115,.32,.26,'triangle',30],boom:[189,.57,.31,'sawtooth',23],
  warn:[401,.19,.095,'triangle',758],alarm:[181,.61,.155,'triangle',502]
 };
 const tunes={fever:[52,59,64,67,71,76,79,83],refund:[72,79,84],go:[50,57,62,66,69],heal:[67,74],signal:[69,74,69],loot:[64,71,76],level:[74,78,81],win:[62,66,69,74,73,76,81],dead:[59,57,52,47],pet:[76,81,85]};
 function play(k){
  if(!ac||profile.mute)return;
  if(last[k]&&ac.currentTime-last[k]<(k==='warn'?.55:k==='xp'?.14:.078))return;
  last[k]=ac.currentTime;
  if(k==='cut'||k==='warp'||k==='pull'){
   noise(k==='cut'?4000:1650,.29,.21);
   tone(k==='cut'?1280:490,.235,.123,'triangle',k==='pull'?937:81);
   tone(k==='warp'?101:224,.31,.23,'sine',k==='warp'?1036:33);
   if(k==='cut')tone(763,.23,.066,'sawtooth',68,.122)
  }
  if(k==='fever'||k==='boom'||k==='impact'){
   noise(1140,.64,.29);
   tone(203,.59,.41,'sine',26);tone(70,.81,.23,'triangle',32,.074)
  }
  if(bank[k])tone(...bank[k]);
  else if(tunes[k])tunes[k].forEach((m,i)=>tone(hz(m),.54,.144,'triangle',0,i*(k==='dead'?.19:.094)))
 }
 return {init,set,song,update,play}
})();
