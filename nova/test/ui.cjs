const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const url=pathToFileURL(path.join(__dirname,'../余火回响·星火救援.html')).href;
async function start(action,mobile=false){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:720}});
 const errors=[];page.on('pageerror',e=>{if(errors.length<4)console.log('ERROR',e.stack);errors.push(e.message)});page.setDefaultTimeout(5500);
 const ev=s=>page.evaluate(s),until=s=>page.waitForFunction(s),wait=dt=>page.waitForTimeout(dt);
 const btn=cmd=>page.locator(`[data-act="${cmd}"]`),click=cmd=>mobile?btn(cmd).first().tap():btn(cmd).first().click();
 const shot=async(k,ms=330)=>{
  await wait(ms);await page.screenshot({path:path.join(__dirname,(mobile?'m-':'')+k+'.jpg'),quality:92});
  const bad=await ev(`Array.from(document.querySelectorAll("button,.panel,.card,.foot,.pick,.rescue,.work")).filter(e=>{let a=e.getBoundingClientRect();return a.top<-1||a.left<-1||a.bottom>innerHeight+1||a.right>innerWidth+1||e.scrollWidth>e.clientWidth+5||e.scrollHeight>e.clientHeight+5}).map(e=>[e.className,e.textContent.slice(0,19),e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])`);
  if(bad.length)console.log('bounds',k,bad)
 };
 try{
  await page.goto(url);await until('mode==="title"');
  await action({page,ev,click,btn,shot,wait,until});assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
if(require.main===module)start(async({ev,click,shot,wait,page,until})=>{
 await shot('title');await click('guide');await shot('guide');await click('crew');await shot('crew');
 await click('pet:1');await click('pal:1');await click('try');await shot('dog',370);await click('pet:0');await click('pal:0');
 await click('launch');await shot('fight');await page.keyboard.press('Space');await shot('hit',124);
 await ev(`crowd(battle,24,253);battle.banner=null`);await shot('swarm',220);
 await ev(`battle.draft=draft(run);screen("upgrade")`);await shot('upgrade');await click('take:1');
 await ev(`adopt(run,0);battle.draft=[6,1,4];screen('upgrade')`);await shot('fuse');await click('take:6');
 await ev(`ignite(battle);crowd(battle,35,330)`);await shot('fever',580);await click('pause');await shot('pause');
 await ev(`run.rescued=[3];screen('route')`);await shot('route');await ev(`document.querySelector('[data-act^="travel:"]').click()`);
 await ev(`run.rescued=[3,4];screen('fork')`);await shot('fork');await click('boss');
 await ev('battle.t=5;battle.banner=null;circleDanger(battle,battle.x,battle.y,155,1.12,21,true);crowd(battle,22,297)');await shot('boss',458);
 await ev('finish(true,false)');await shot('end');await click('home');await shot('home');await click('wish');await shot('edit');await click('craft');await click('done');await shot('wish',1250);
 await ev(`profile.dust=30;profile.found=[3,4,5];profile.owned=Array.from({length:12},(_,i)=>i);for(const i of [1,4,7,10,11,3])suggest(i);profile.bonds=[0,1,2,3,4,5];profile.night=true;resident=3;updateHome()`);
 await shot('finished',1410);await click('edit');await shot('edited');
 console.log('UI PASS')
}).catch(e=>{console.error(e);process.exitCode=1});
module.exports=start;
