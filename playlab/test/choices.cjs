const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function factory(file,fn,debug){
 const script=fs.readFileSync(path.resolve(__dirname,'../'+file+'.js'),'utf8').replace('return {step,draw,status}',`return {step,draw,status,inspect:()=>({${debug}})}`);
 return new Function(`const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),sfx=()=>{},burst=()=>{};${script}\nreturn ${fn}`)()
}
const fetch=factory('fetch','makeFetch','mode,hero,ball,target,n');
const boat=factory('bounce','makeBounce','x,balls,catchY,mirror,targets');
function loop(make,inputs){
 const game=make();
 for(let i=0;i<2160;i++)game.step(1/60,{x:0,y:0,press:false,release:false,held:false,pointer:null,...inputs(game.inspect(),i)});
 const {kills,saved,best}=game.status();return {kills,saved,best}
}
const chase=({mode,hero,target,n})=>{
 const d=Math.hypot(target?.x-hero.x,target?.y-hero.y);
 return {press:mode==='serve',...(mode==='return'&&d>14?{x:(target.x-hero.x)/d,y:(target.y-hero.y)/d}:{})}
};
const aim=(want)=>({x,balls,catchY,mirror})=>{
 const b=balls.filter(b=>b.vy>0).sort((u,v)=>v.y-u.y)[0];
 if(!b)return {held:want==='hold'};
 const px=mirror(b.x+b.vx*(catchY-b.y)/b.vy);
 return {pointer:{x:px,y:540},held:want==='hold'||(want==='once'&&!b.power)}
};
function plan({balls,targets,catchY,mirror}){
 const down=balls.filter(b=>b.vy>0).sort((a,b)=>b.y-a.y);
 if(!down.length)return {};
 const b=down[0],at=mirror(b.x+b.vx*(catchY-b.y)/b.vy);
 const q=targets.filter(m=>m.pet>=0&&m.shield&&m.delay<=.75).sort((a,b)=>Math.abs(a.x-at)-Math.abs(b.x-at))[0];
 const bounce=q&&!b.power&&balls.length<3&&Math.abs(q.x-at)<293;
 const dx=bounce?(q.x-at)*415/(catchY-q.y)*114/398:0;
 return {pointer:{x:at-dx,y:530},held:!!bounce}
}
const targeted=loop(boat,plan);
const idle=loop(fetch,({mode})=>({press:mode==='serve'}));
const chaseAll=loop(fetch,chase);
const hold=loop(boat,aim('hold')),once=loop(boat,aim('once')),catchAll=loop(boat,aim('catch'));
console.log({idle,chaseAll,hold,once,catchAll,targeted});
assert.equal(idle.saved,0);assert.equal(chaseAll.saved,2);assert.equal(hold.saved,0);assert(once.saved>0&&catchAll.saved>0);
