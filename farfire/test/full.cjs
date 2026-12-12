const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const dest=pathToFileURL(path.join(__dirname,'../余火回响.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(4000);
 const shot=async id=>page.screenshot({path:path.join(__dirname,'run-'+id+'.jpg'),quality:92});
 const click=act=>page.locator('[data-act="'+act+'"]').click();
 const ev=s=>page.evaluate(s);
 await page.goto(dest);await click('crew');await click('pet:1');await click('launch');
 const start=Date.now(),done=new Set(),keys=new Set();
 let last='';
 while(Date.now()-start<295000){
  const s=await ev(`(()=>{const b=battle,c=b.claim&&!b.claim.got&&b.claim,box=b.drops.find(d=>d.type==='box');return {x:b.x,y:b.y,mode,stage:run.stage,t:b.t,sec:b.limit-b.t,hp:run.hp,cargo:run.cargo,loot:b.choices,slots:run.gear.map(g=>g.id),end:b.end,phase:b.core?.phase,goal:box||c||null}})()`);
  if(last!==s.mode){console.log(new Date().toISOString(),s.mode,s.stage,Math.floor(s.t),s.hp,s.cargo);last=s.mode}
  if(s.mode==='fight'){
   const q=s.goal||{x:640+355*Math.sin(s.t*.535),y:365+196*Math.cos(s.t*.535)};
   const dx=q.x-s.x,dy=q.y-s.y;
   const desired=new Set([dx>16?'d':dx< -16?'a':'',dy>16?'s':dy< -16?'w':''].filter(Boolean));
   for(const k of keys)if(!desired.has(k)){await page.keyboard.up(k);keys.delete(k)}
   for(const k of desired)if(!keys.has(k)){keys.add(k);await page.keyboard.down(k)}
   const id=s.stage+'-'+(s.phase||Math.floor(s.t/15));
   if(!done.has(id)){done.add(id);await shot(id)}
   await page.waitForTimeout(70);
   continue;
  }
  for(const k of keys)await page.keyboard.up(k);
  keys.clear();
  if(s.mode==='box'){
   const options=await page.locator('button[data-act^="take:"]:enabled').evaluateAll(nodes=>nodes.map(n=>n.dataset.act));
   const wanted=[0,5,1,3,4,2].find(k=>options.includes('take:'+k));
   await click(wanted===undefined?'salvage':'take:'+wanted)
  }
  else if(s.mode==='perk'){await click('skip')}
  else if(s.mode==='path'){await page.locator('button[data-act^="travel:"]').first().click()}
  else if(s.mode==='fork'){await shot('risk');await click('deeper')}
  else if(s.mode==='end'){
   await shot('result');const result=await ev('outcome');console.log(result,'real time',Math.floor((Date.now()-start)/1000));
   await click('home');await page.waitForTimeout(3700);await shot('home');await page.reload();await click('home');
   assert.deepEqual(await ev('profile.owned'),result.found);assert.equal(await ev('suspend'),null);assert.deepEqual(errors,[]);assert(result.win);return
  }
  else throw Error('Unexpected mode '+s.mode);
 }
 throw Error('Timeout '+errors);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
