'use strict';
const W=1280,H=720,TAU=Math.PI*2,clamp=(v,min,max)=>Math.min(max,Math.max(min,v)),D=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2,dir=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const gold='#ffbe57',mint='#71ffda',snow='#8edfff',red='#ff606b',iris='#c69aff',ivory='#fff3ce';
const pets=[
 {name:'橘子',color:'#ffb452',hp:96,speed:241,verb:'瞬斩',style:'穿过整条敌阵',action:'沿移动方向突进，回身再斩一次。',shot:'自动飞出穿透星镖',advice:'把追兵引成一排，掉头反切。'},
 {name:'煤球',color:'#79d7ff',hp:136,speed:195,verb:'震地',style:'把包围变成陷阱',action:'吸住四周的敌人，跃起砸向地面。',shot:'近身散射火花',advice:'贴近敌群中心再出手，落地时无敌。'},
 {name:'月饼',color:'#d4a9ff',hp:84,speed:275,verb:'折跃',style:'让追兵撞上电网',action:'向前闪现，留下持续放电的残影。',shot:'自动锁定两名敌人',advice:'来回折跃，铺出一片交叉火网。'}
];
const mutations=[
 [['十字回斩','瞬斩途中，向两侧追加一道横斩。'],['赤焰脚印','在落点留下一颗延时引爆的火种。']],
 [['地脉回声','落地后再震一次，震荡范围更大。'],['折返力场','落地反弹附近的敌方飞弹，追击敌人。']],
 [['双生残影','折跃起点留下一个射击的分身。'],['极寒轨迹','电网会冻住撞上来的敌人。']]
];
const pals=[
 ['啾啾','连锁闪电','出招时，闪电在敌群中连跳 6 次。','我想把大家的歌录下来。','听见了吗？这一段是我唱的！',3],
 ['栗栗','旋转星刺','两颗星刺绕身。出招时向外扩张。','树下的风，还记得森林的味道吗？','我把最后一颗榛子藏在树下了。',1],
 ['泡泡','分身齐射','出招时，原地留下自动射击的分身。','我想在水里数星星。','水里也有一条银河。看，小鱼游过去了。',7],
 ['小满','烟花接力','每击倒 5 只，下一只会炸成一圈烟花。','我怕黑。能陪我在火炉边待会儿吗？','我认得我们的船啦。最亮的那扇窗就是。',9],
 ['雪团','冰封时刻','出招时冻住附近敌人，冻住后双倍伤害。','在冰里冻了太久，好想泡个热水澡。','再泡五分钟。我的胡子终于化冻了。',10],
 ['阿砂','第二次心跳','濒危时回满生命并爆发，每局一次。','家乡这个时候，花该开了。','我想给以后回家的人，留一朵花。',11]
];
const furniture=[
 ['落日沙发',242,0],['舷窗绿洲',165,1],['双人茶桌',146,0],['回声唱机',151,1],['阅读帐篷',205,2],['寻星望远镜',161,2],
 ['甜甜圈窝',151,0],['小小海洋',160,1],['星图仪',184,2],['炭火暖炉',173,1],['露天温泉',203,1],['故乡的花树',215,1]
];
const cores=[
 [mint,'电弧','每三轮攻击，闪电跳向附近 4 个目标。','雷暴','闪电再跳 4 次，击中首领会再次落雷。'],
 ['#aeff99','双星','两颗星刃环绕你，出招时向外扫一圈。','星盘','内外双环，额外三颗星刃。'],
 [gold,'引线','每第四只倒下的敌人引发范围爆炸。','连环爆破','爆炸中的敌人会再炸一次。'],
 [iris,'分光','每轮射击增加两道斜射，主弹伤害降低 15%。','万花筒','再多两道斜射，所有弹道额外穿透。'],
 ['#ff8b97','血契','牺牲 14 点生命上限。每击倒 14 只回复 5 点。','红潮','每次回血都冲击四周，并补充一格招式。'],
 [snow,'冰核','每 5 秒冰封周围敌人，冻住后双倍伤害。','碎冰','打碎冰封敌人，向四周迸出冰锥。']
];
const fusions=[
 [0,1,'磁暴星环','星刃环绕时持续向附近敌群放电。'],
 [0,5,'极光','闪电冻结沿途的敌人，下一击翻倍。'],
 [1,3,'星河','每隔一轮，星刃也跟着你一起射击。'],
 [2,3,'流星雨','每轮射击，第一颗星弹命中时爆炸。'],
 [2,5,'冰火两重天','出招时冰封全场，被冻住的敌人会殉爆。'],
 [1,4,'绯红之月','贴身每击倒 6 只，汲取生命并震退敌人。'],
 [0,2,'雷鸣','每次闪电结束，都在落点引爆一颗雷星。'],
 [3,4,'搏命齐射','生命上限再降 12，射击时同时朝背后扇射。'],
 [4,5,'霜心','每次回复生命，冻结全场并清除飞弹。']
];
function fresh(){
 return {pet:0,pal:0,stage:0,owned:[0,2,6],layout:[[0,361,501,1],[2,545,555,1],[6,894,545,1]],found:[],dust:1,bonds:[],wins:0,flights:0,best:0,night:false,mute:false,music:52,fx:65,assist:false,calm:false};
}
function runState(pet,pal,target=3,risk=0,seed=42){
 const max=pets[pet].hp;
 return {pet,pal,target,risk,seed,stage:1,branch:0,max,hp:max,kills:0,level:1,xp:0,cores:Array(6).fill(0),fusions:[],rescued:[],safe:0,fevers:0,feverBest:0,energy:0,best:0,casts:0,refunds:0,revive:true,rerolls:2};
}
function random(r){r.seed=(Math.imul(r.seed,1664525)+1013904223)>>>0;return r.seed/4294967296}
function shuffle(r,a){
 a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random(r)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a
}
const needed=r=>[0,16,28,37,52,67,76,82,96,103,120][r.level]||120;
function draft(r,avoid=[]){
 const possible=shuffle(r,fusions.map((_,i)=>i+6).filter(k=>{const [a,b]=fusions[k-6];return r.cores[a]&&r.cores[b]&&!r.fusions.includes(k-6)}));
 const pool=shuffle(r,cores.map((_,i)=>i).filter(i=>r.cores[i]<2));
 const first=r.level===1&&avoid.length===0;
 let choices=first?[0,1,3]:[...possible.slice(0,1),...pool,...possible.slice(1)];
 if(avoid.length)choices.sort((a,b)=>Number(avoid.includes(a))-Number(avoid.includes(b)));
 return choices.slice(0,3)
}
function card(r,k){
 if(k>=6){const [a,b,title,desc]=fusions[k-6];return {a,b,title,desc,tag:cores[a][1]+' × '+cores[b][1],color:gold}}
 const [color,title,desc,n,d]=cores[k],strong=r.cores[k];
 const next=fusions.find(([a,b],i)=>!r.fusions.includes(i)&&((a===k&&r.cores[b])||(b===k&&r.cores[a])));
 const potential=fusions.filter(([a,b])=>a===k||b===k).map(([a,b])=>cores[k===a?b:a][1]);
 return {a:k,title:strong?n:title,desc:strong?d:desc,tag:strong?'进化 Ⅱ':'新能力',hint:next?'可合成「'+next[2]+'」':'可搭配  '+potential.slice(0,3).join(' / '),color}
}
function adopt(r,k){
 if(k<6)r.cores[k]++;else r.fusions.push(k-6);
 if((k===4&&r.cores[4]===1)||k===13){r.max-=k===4?14:12;r.hp=Math.min(r.max,r.hp)}
}
function settle(p,r,won,leave){
 const saved=won||leave?r.rescued.slice():r.rescued.slice(r.safe,r.safe+1);
 const newFaces=saved.filter(i=>!p.found.includes(i));p.found.push(...newFaces);
 const dust=saved.length+(won?2:0)+(r.kills>=50?1:0)+(r.feverBest>=40?1:0);
 p.dust+=dust;p.wins+=Number(won);p.flights++;p.best=Math.max(p.best,r.best);
 return {won,leave,saved,newFaces,dust}
}
