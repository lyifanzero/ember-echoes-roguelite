const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
async function test(browser){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4100);
 const ev=s=>page.evaluate(s),btn=k=>page.locator(`[data-act="${k}"]`),tap=k=>btn(k).first().tap(),sel=s=>page.locator(s).first().tap();
 const wait=s=>page.waitForFunction(s);
 const check=async(m,shot=false)=>{
  await wait('mode==="'+m+'"');await page.waitForTimeout(290);
  const overflow=await ev(`Array.from(document.querySelectorAll("button,.dialog")).filter(e=>{let a=e.getBoundingClientRect();return a.top<-1||a.left<-1||a.bottom>innerHeight+1||a.right>innerWidth+1}).map(e=>e.textContent)`);
  assert.deepEqual(overflow,[],m);
  if(shot)await page.screenshot({path:path.join(__dirname,'touch-'+m+'.jpg')});
 };
 await page.goto(pathToFileURL(path.join(__dirname,'../余火回响.html')).href);
 await wait('atlas.room&&document.querySelector("[data-act=crew]")');
 await check('title',true);await tap('audio');await tap('mute');await tap('closeAudio');assert(await ev('profile.mute'));
 await tap('guide');await check('guide');await tap('crew');await tap('pet:2');await tap('kit:1');assert(await btn('launch').isDisabled());await tap('kit:0');
 await check('crew',true);await tap('launch');await check('fight',true);
 const cdp=await page.context().newCDPSession(page);
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[{x:200,y:285}]);await touch('touchMove',[{x:200,y:355}]);await page.waitForTimeout(425);await touch('touchEnd',[]);
 assert(await ev('battle.x>690'));await tap('pause');await check('pause');const frozen=await ev('battle.t');await page.waitForTimeout(140);assert.equal(await ev('battle.t'),frozen);
 await tap('saveTitle');await page.reload();await tap('resumeRun');await check('fight');assert(await ev('run.pet===2&&battle.t<3'));
 await ev('battle.choices=[0,1,3];switchTo("box")');await check('box',true);await tap('extra:0');assert(await ev('run.gear.length===3'));
 await ev('battle.choices=[0,1,3];switchTo("box")');await tap('take:0');assert(await ev('run.gear[1].lv===2'));
 await ev('run.gear.push({id:2,lv:1},{id:1,lv:2},{id:4,lv:2});battle.choices=[0,5,3];switchTo("box")');await tap('take:5');await check('box');await tap('swap:5');assert(await ev('run.gear[5].id===5'));
 const clear=()=>ev('battle.t=battle.limit-.002;battle.inv=2');
 await ev('run.cargo=[0]');await clear();await check('perk');await sel('button[data-act^="learn:"]');await check('path');await sel('button[data-act^="travel:"]');
 await ev('run.cargo.push(4)');await clear();await tap('skip');await check('fork');await tap('protect:1');await tap('deeper');
 await ev('battle.inv=0;battle.shields=0;hurt(battle,2000,"测试")');await check('end');assert.deepEqual(await ev('outcome.saved'),[4]);assert.deepEqual(await ev('outcome.lost'),1);
 await tap('again');await ev('run.cargo=[1]');await clear();await tap('skip');await sel('button[data-act^="travel:"]');await ev('run.cargo.push(5)');await clear();await tap('skip');await tap('extract');await check('end');assert.deepEqual(await ev('outcome.saved'),[1,5]);assert(await ev('outcome.escaped'));
 await tap('home');await check('home');await tap('cabinet');await tap('inspect:4');await tap('place:2');await tap('cabinet');await tap('inspect:1');await tap('remove');assert.deepEqual(await ev('profile.stands'),[5,null,4]);
 await tap('crew');await tap('length:10');await tap('launch');
 const stops=[];
 for(let s=1;s<10;s++){
  await check('fight');assert.equal(await ev('run.stage'),s);
  await ev('run.cargo=[0,1,2,3,4,5]');await clear();await sel('button[data-act^="learn:"]');
  if([3,6].includes(s)){await check('fork');stops.push(s);await tap('protect:5');await tap('deeper')}
  if(s<9){await check('path');await sel('button[data-act^="travel:"]')}
 }
 await check('fight');assert(await ev('battle.boss&&run.stage===10'));
 await tap('pause');await check('pause');await tap('unpause');await ev('battle.core.phase=3;battle.core.hp=1;hit(battle,battle.core,3000)');await check('end');
 assert.equal(await ev('profile.owned.length'),7);assert.equal(await ev('profile.wins'),1);
 await tap('home');await tap('cabinet');await check('cabinet');await page.reload();await tap('home');await check('home');assert.deepEqual(await ev('profile.stands'),[5,0,4]);
 assert.deepEqual(errors,[]);console.log('Portrait touch, save, pause, merges, duplicate, swap, death, evacuation, long journey branches, shelf, audio: PASS',stops)
}
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{await test(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
