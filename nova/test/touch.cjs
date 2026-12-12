const start=require('./ui.cjs'),assert=require('node:assert/strict');
start(async({ev,click,until,wait,shot,page,btn})=>{
 const tapAt=(x,y)=>page.touchscreen.tap(...point(x,y)),point=(x,y)=>[390-y*390/720,75.33+x*390/720];
 const mode=m=>until('mode==="'+m+'"');
 const session=await page.context().newCDPSession(page);
 const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([u,v],id)=>{const [x,y]=point(u,v);return {x,y,id}})});
 await click('audio');await click('mute');await click('calm');await click('close');
 await click('crew');await click('pal:4');assert(await ev('goal===4&&profile.pal===0'));
 await click('pet:2');await click('pal:2');await shot('crew');await click('try');await wait(310);assert(await ev('trial.r.casts===1'));
 await click('launch');await mode('fight');
 await touch('touchStart',[241,409]);await touch('touchMove',[330,409]);await wait(150);
 await touch('touchStart',[330,409],[1172,610]);await wait(220);await touch('touchEnd');
 assert(await ev('run.casts>0&&battle.x>745'));await click('pause');await mode('pause');const t=await ev('battle.t');await wait(200);assert.equal(await ev('battle.t'),t);
 await click('title');await page.reload();await click('resume');await mode('fight');
 assert(await ev('run.pet===2&&run.pal===2&&run.target===4&&battle.t<3&&profile.mute&&profile.calm'));
 await ev('battle.draft=draft(run);screen("upgrade")');await click('roll');await shot('draft');assert.equal(await ev('run.rerolls'),1);
 await page.locator('button.card').first().tap();await mode('fight');
 const clear=()=>ev('battle.t=battle.limit-.003;battle.inv=1');
 await ev('run.rescued=[4]');await clear();await mode('route');await shot('route');await page.locator('button[data-act^="travel:"]').last().tap();await mode('fight');
 const i=await ev('run.target');await ev('run.rescued.push(run.target)');await clear();await mode('fork');await click('safe:1');await click('boss');await mode('fight');
 await ev('battle.inv=0;run.revive=false;damage(battle,500)');await mode('end');assert.deepEqual(await ev('result.saved'),[i]);
 await click('again');await ev('run.rescued=[3]');await clear();await mode('route');await page.locator('button[data-act^="travel:"]').first().tap();
 await ev('run.rescued.push(4)');await clear();await mode('fork');await click('leave');await mode('end');
 assert.deepEqual(await ev('result.saved'),[3,4]);await click('home');await mode('home');await click('edit');await click('select:9');await click('craft');await click('cancelEdit');assert(!(await ev('profile.owned.includes(9)')));
 await click('edit');await click('select:9');await click('craft');await click('flip');await shot('edit');
 await tapAt(732,515);await wait(85);
 await touch('touchStart',[732,465]);await touch('touchMove',[847,523]);await touch('touchEnd');
 const o=await ev('placed(9)');assert(o[1]>834&&o[3]===-1,JSON.stringify(o));
 await click('done');await mode('home');await click('night');await page.reload();await click('home');await mode('home');await shot('home');
 assert.deepEqual(await ev('placed(9)'),o);assert(await ev('profile.bonds.includes(3)&&profile.night'));
 await click('crew');await click('pal:3');assert.equal(await ev('profile.pal'),3);
 for(let j=0;j<4;j++){await click('target');assert.notEqual(await ev('goal'),3)}
 await click('launch');await clear();await mode('route');
 assert.equal(await ev(`Array.from(document.querySelectorAll('[data-act^="travel:"]')).filter(x=>!x.dataset.act.startsWith('travel:3:')).length`),2)
 console.log('Portrait, simultaneous movement & skill, resume, reroll, branch, death, rescue pod, evacuation, home drag, wishes, persistence and new partner passed.')
},true).catch(e=>{console.error(e);process.exitCode=1})
