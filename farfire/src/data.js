'use strict';
const W=1280,H=720,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),hypot=Math.hypot;
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y),aim=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const pets=[
 {name:'橘子',job:'瞭望员',color:'#ffaf61',hp:94,speed:237,perk:'猎手标记',tip:'盯住同一只敌人 1 秒后，攻击必定暴击。换目标重计。',kit:[0,2],trait:'集火追猎',line:'把灯留着，等大家回来。'},
 {name:'煤球',job:'舱外卫士',color:'#83c7f0',hp:124,speed:197,perk:'维修协议',tip:'炮台命中或护盾挡伤会蓄能。满格修复 5 点生命，震退周围敌人。',kit:[5,4],trait:'阵地反击',line:'尾迹号上的每台机器，我都能修！'},
 {name:'月饼',job:'拾荒航手',color:'#84e4c9',hp:86,speed:268,perk:'疾行节拍',tip:'连续移动 3 秒进入疾行，攻速翻倍。停下逐渐掉速，受伤清空节拍。',kit:[1,3],trait:'移动风暴',line:'从这里跑到月亮，只要三次起跳。'}
];
const gear=[
 {name:'余烬连弩',color:'#ffbf63',tip:'自动追射，贯穿成排敌人',effect:'分叉射击',plus:'两支斜向副箭，各造成 60% 伤害'},
 {name:'星环刃',color:'#8ff3e8',tip:'两把环刃绕身，擦过敌人造成伤害',effect:'双轨环流',plus:'增加两把外圈环刃，扩大斩击范围'},
 {name:'双弧短铳',color:'#ff947b',tip:'近距离扇形散射，贴身爆发',effect:'回马焰',plus:'同时向身后打出第二轮扇形弹幕'},
 {name:'脉冲线圈',color:'#acacff',tip:'周期震荡，击退周围敌人',effect:'延迟回声',plus:'每次脉冲后追加一道更宽的余波'},
 {name:'炽晶护盾',color:'#8ad9ff',tip:'每 7 秒抵挡一次伤害，挡伤时反击',effect:'极光屏障',plus:'护盾充能上限增加到两层'},
 {name:'折叠炮台',color:'#beeb8e',tip:'沿途架设炮台，交叉掩护',effect:'双子岗哨',plus:'每次部署两座炮台，左右夹击'}
];
const loot=[
 ['一粒种子','窗边菜园','绿色从玻璃瓶里探出了头。','橘子把第一片新叶当宝贝，守了整晚。','#92ec94'],
 ['旧灯芯','橘子夜灯','留给最后回家的那一位。','黑暗中亮起一小团橘光。今晚可以安心睡了。','#ffbf62'],
 ['半截磁带','鲸歌收音机','故乡的电台还在播歌。','滋啦……三短一长，煤球跟着音乐打起了拍子。','#ff9385'],
 ['星砂','星轨仪','把流星雨带回飞船。','月饼试着抓住每一颗绕过去的小星星。','#c4abff'],
 ['冰封鱼卵','小小海洋','一缸漂浮的蓝色星光。','橘子认真数了三次，每次数出的鱼都不一样。','#6edbff'],
 ['生锈镜筒','寻家望远镜','把故乡拉近一点。','镜筒里有一颗小小的蓝星。煤球说它认得路。','#e6b579'],
 ['恒星核心','口袋太阳','来自余烬看守的心脏。','小太阳照亮了尾迹号。原来我们也可以有自己的日出。','#ff9750']
];
const routes=[
 {name:'落星原',hint:'开阔的玄武岩平原，留意两侧的追击兽。',kind:'原野',hue:0,c:0,color:'#96e6d1'},
 {name:'旧信标港',hint:'远射兽列阵。绕开红色弹道，贴近反击。',kind:'火线',hue:36,c:2,color:'#ff9c78'},
 {name:'霜蓝冰谷',hint:'冰泉间歇喷发。离开红圈，喷发后捡取冰晶。',kind:'喷泉',hue:-26,c:4,color:'#92d5ff'},
 {name:'铁锈矿井',hint:'冲锋兽成群。侧移躲过红线，借机追击。',kind:'冲锋',hue:118,c:1,color:'#ffc27f'},
 {name:'失重天台',hint:'陨星坠落。冲击散去后会留下经验碎片。',kind:'陨落',hue:57,c:3,color:'#ccabff'},
 {name:'风暴中继站',hint:'孵化兽不断召唤援军。优先靠近双角的孵化兽。',kind:'增援',hue:-55,c:5,color:'#a0eb9f'},
 {name:'监守者核心',hint:'余烬看守苏醒。躲开扫射和震地，在时限内击破核心。',kind:'首领',hue:129,c:6,color:'#ffa366'}
];
const skills=[
 ['玻璃引擎','全部伤害 +36%','最大生命 −14','dmg',.36,'max',-14],
 ['过载齿轮','攻击速度 +32%','移动速度 −8%','rate',.32,'speed',-.08],
 ['追风靴','移动速度 +18%','全部伤害 −7%','speed',.18,'dmg',-.07],
 ['加固舱服','最大生命及生命 +30','攻击速度 −8%','max',30,'rate',-.08],
 ['回收磁极','拾取半径 +100，升级回血 7','全部伤害 −6%','magnet',100,'dmg',-.06],
 ['裂星镜片','暴击率 +25%','最大生命 −8','crit',.25,'max',-8],
 ['吸能模块','每击破 6 只恢复 2 生命','移动速度 −6%','drain',2,'speed',-.06],
 ['静电靴','移动时留下带电足迹','最大生命 −10','trail',1,'max',-10],
 ['棱镜分流','击杀时迸射 4 颗冰晶','攻击速度 −12%','shard',1,'rate',-.12],
 ['捕光器','攻击范围 +30%','移动速度 −6%','range',.3,'speed',-.06]
];
const enemies=['拾荒兽','冲锋兽','远射兽','孵化兽','矿区巡卫','余烬看守'];
function freshProfile(){return {owned:[],stands:[null,null,null],wins:0,best:0,flights:0,mute:false,music:45,fx:65,pet:0,kit:[0,2],length:3}}
function newRun(pet,kit,len,seed){
 const hp=pets[pet].hp;
 return {pet,len,kit:[...kit],stage:1,route:0,seed:seed||1337,gear:kit.map(id=>({id,lv:1})),mods:[],cargo:[],safe:0,
 hp,max:hp,dmg:1,rate:1,speed:1,range:1,magnet:86,crit:.08,drain:0,trail:0,shard:0,xp:0,lv:1,kills:0,elapsed:0};
}
function roll(r){r.seed=(Math.imul(1664525,r.seed)+1013904223)>>>0;return r.seed/4294967296}
function drawN(r,items,n){
 const pool=[...items],out=[];
 while(out.length<n&&pool.length)out.push(pool.splice(Math.floor(roll(r)*pool.length),1)[0]);
 return out;
}
function learn(r,i){
 const [, , ,k,x,m,y]=skills[i];
 r.mods.push(i);
 for(const [key,val] of [[k,x],[m,y]]){
  r[key]+=val;
  if(key==='max'){r.max=Math.max(38,r.max);r.hp=clamp(r.hp+Math.max(val,0),1,r.max)}
 }
 r.speed=clamp(r.speed,.65,1.65);r.rate=clamp(r.rate,.6,2.5);
}
function bank(profile,r,win,escaped){
 const saved=escaped||win?r.cargo.slice():r.cargo.slice(r.safe,r.safe+1);
 if(win)saved.push(6);
 profile.flights++;profile.best=Math.max(profile.best,r.kills);
 if(win)profile.wins++;
 const found=[];
 for(const item of saved)if(!profile.owned.includes(item)){
  profile.owned.push(item);found.push(item);
  const empty=profile.stands.indexOf(null);
  if(empty!==-1)profile.stands[empty]=item;
 }
 return {saved,found,lost:r.cargo.length-(win||escaped?r.cargo.length:saved.length)};
}
