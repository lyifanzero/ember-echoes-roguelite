const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const dest=pathToFileURL(path.join(__dirname,'../余火回响.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',err=>console.error('pageerror',err));
 page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 page.setDefaultTimeout(4200);
 const shot=async id=>{await page.waitForTimeout(340);await page.screenshot({path:path.join(__dirname,id+'.jpg'),quality:90})};
 const click=act=>page.locator('[data-act="'+act+'"]').click();
 const ev=s=>page.evaluate(s);
 await page.goto(dest);await page.waitForTimeout(560);await shot('title');
 await click('guide');await shot('guide');await click('crew');await shot('crew');
 await click('pet:2');await click('length:10');await shot('crew2');await click('pet:0');await click('length:3');
 await click('launch');await page.keyboard.down('w');await page.waitForTimeout(600);await page.keyboard.up('w');
 await shot('battle');await page.keyboard.press('Escape');await shot('pause');
 assert.equal(await ev('mode'),'pause');await click('unpause');await ev('battle.t=7');await page.waitForTimeout(300);
 await ev(`const box=battle.drops.find(x=>x.type==='box'); battle.x=box.x;battle.y=box.y`);await shot('box');
 await page.locator('button[data-act^="take:"]').first().click();await ev('battle.t=18');await page.waitForTimeout(220);await shot('claim');
 await ev(`battle.claim.time=1.59;battle.x=battle.claim.x;battle.y=battle.claim.y`);await page.waitForTimeout(245);
 await ev('battle.t=battle.limit-.001');await shot('perk');await click('skip');await shot('path');
 await page.locator('button[data-act^="travel:"]').first().click();
 await ev('battle.r.cargo.push(1);battle.t=battle.limit-.01');await click('skip');await shot('fork');
 await click('protect:1');await click('deeper');await ev('battle.core.cd=.08');await page.waitForTimeout(510);await shot('boss');
 await ev('battle.core.hp=1; battle.core.phase=3; hit(battle,battle.core,1e6)');await shot('end');await click('home');await shot('room');await click('cabinet');await shot('cabinet');
 console.log(await ev('[profile,mode]'))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
