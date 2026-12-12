const start=require('./ui.cjs'),assert=require('node:assert/strict');
start(async({ev,page,click,until,shot,wait})=>{
 await click('crew');await click('pet:0');await click('pal:0');await click('launch');
 await ev(`(()=>{
 const held=new Set();
 function control(){
  if(mode==='end')return;
  const next=new Set();
  if(mode==='fight'){
   const b=battle,t=b.t;
   let x=Math.cos(t*1.32)*267+659-b.x,y=Math.sin(t*1.32)*169+348-b.y;
   if(b.crystal){x=b.crystal.x-b.x;y=b.crystal.y-b.y}
   if(b.down){x=b.core.x-b.x;y=b.core.y-b.y}
   if(Math.abs(x)>18)next.add(x>0?'KeyD':'KeyA');
   if(Math.abs(y)>18)next.add(y>0?'KeyS':'KeyW');
   if(b.surge||t%.98<.22||t<.28)next.add('Space')
  }
  for(const code of held)if(!next.has(code)){window.dispatchEvent(new KeyboardEvent('keyup',{code}));held.delete(code)}
  for(const code of next)if(!held.has(code)){window.dispatchEvent(new KeyboardEvent('keydown',{code}));held.add(code)}
  requestAnimationFrame(control)
 }
 control()
})()`);
 const shots=new Set();let previous='',startTime=Date.now();
 while(Date.now()-startTime<240000){
  const [m,i,t,hp,draft,fever,chain,boss,down]=await ev('[mode,run.stage,battle.t,run.hp,battle.draft,battle.surge,battle.chain,battle.core?.hp,battle.down]');
  if(m!==previous){console.log(i,m,t.toFixed(2),hp,chain,boss);previous=m}
  if(m==='end')break;
  if(m==='upgrade'){
   const k=draft.find(k=>k>=6)??[0,1,2,3,5,4].find(x=>draft.includes(x));
   console.log('chose',k);await click('take:'+k)
  }else if(m==='route')await page.locator('button[data-act^="travel:"]').first().click();
  else if(m==='fork')await click('boss');
  else if(m==='fight'){
   const k=down?'weak':fever?'power':t>11&&t<12?'sos':t>30?'swarm':t>6?'build':'';
   if(k&&!shots.has(i+k)){shots.add(i+k);await shot('live-'+i+'-'+k,0)}
  }
  await wait(150)
 }
 await until('mode==="end"');console.log(await ev('({elapsed:performance.now()/1000,stats:run,result})'));
 await shot('live-end');await click('home');await shot('live-home');
 assert((await ev('profile.flights'))===1);console.log('Real time play complete')
}).catch(e=>{console.error(e);process.exitCode=1})
