const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const errors=[];
 for(const mobile of [false,true]){
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{if(errors.length<3)console.error(e);errors.push(e.message)});
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'../再救一只.html')).href);
  const until=k=>page.waitForFunction(`mode==='${k}'`),ev=s=>page.evaluate(s);
  const tap=async k=>{const el=page.locator(`[data-act="${k}"]`);await (mobile?el.tap():el.click())};
  async function shot(name){await page.waitForTimeout(145);await page.screenshot({path:path.join(__dirname,(mobile?'m-':'')+name+'.jpg'),quality:93})}
  await until('hub');await shot('hub');
  if(mobile){
   await tap('1');const cdp=await page.context().newCDPSession(page);
   const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([u,v],id)=>({x:390-v*390/720,y:75.33+u*390/720,id}))});
   await touch('touchStart',[238,380]);await touch('touchMove',[307,380]);await touch('touchStart',[307,380],[1135,654]);
   await page.waitForTimeout(220);assert(await ev('state.held&&state.x>0'));await touch('touchEnd');await shot('fire');
   assert(await ev('!state.held&&t>0&&game.status().meter<1'));await tap('pause');await until('pause');await tap('continue');await until('play');await tap('home');await until('hub');await page.close();continue
  }
  await tap('mute');await tap('mute');
  for(let i=0;i<4;i++){
   await tap(String(i));await until('ready');await shot('intro'+i);
   await page.keyboard.down('Space');await page.waitForTimeout(220);await page.keyboard.up('Space');await until('play');
   if(i===2)await page.waitForTimeout(1593);
   if(i===3)await page.waitForTimeout(1022);
   await shot('go'+i);
   await page.keyboard.press('Escape');await until('pause');await tap('continue');
   const stats=await ev(`(()=>{
    for(let z=0;z<2080;z++){
     const u=z/60;
     game.step(1/60,{x:Math.sin(1.6*u),y:Math.sin(1.4*u),pointer:null,press:z%177===0,held:z%177<48,release:z%177===48});
     if(z%7===0){ctx.save();game.draw();ctx.restore();effects(7/60)}
    }
    t=35.96;return game.status()
   })()`);
   console.log(i,stats);assert(stats.kills>0);await until('over');if(i===0)await shot('results');
   await tap('next');await until('ready');assert.equal(await ev('which'),(i+1)%4);await tap('home')
  }
  await page.close()
 }
 assert.deepEqual(errors,[]);console.log('All four rounds, pause, replay, rotated touchscreen and simultaneous controls passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
