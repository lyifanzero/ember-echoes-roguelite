function startWorld(r) {
 const boss=r.stage===r.len, hard=r.len===3?r.stage-1:(r.stage-1)*.44;
 const b={r,boss,hard,t:0,next:.65,spawned:0,elite:false,supply:0,sweep:6,hazard:5,limit:boss?92:r.len===3?(r.stage===1?52:66):47,
  x:boss?380:640,y:384,vx:0,vy:0,walk:0,dir:1,hurt:0,inv:.8,shields:r.gear.reduce((a,g)=>a+(g.id===4?Math.min(g.lv,2):0),0),meter:0,lock:0,
  nextId:1,pulse:0,smoke:0,kick:0,heat:0,field:[],foes:[],shots:[],sparks:[],drops:[],words:[],rings:[],guns:[],beams:[],sounds:[],pending:[],blades:[],cool:[],traces:[],claim:null,lastHit:'',lastDrop:-5,note:'',noteT:0};
 r.gear.forEach((g,i)=>b.cool[i]=g.id===4?7:(g.id===5?0:.16));
 if(boss){b.core=spawn(b,5,886,360);b.core.cd=1.8}
 else for(let i=0;i<6;i++){const a=i*TAU/6;spawn(b,0,640+Math.cos(a)*440,360+Math.sin(a)*247)}
 return b;
}
function spawn(b,type,x,y) {
 const {r,hard}=b,id=b.nextId++;
 if(x==null){
  const s=roll(r)*4;
  if(s<2){x=s<1?28:1252;y=90+roll(r)*540}
  else {x=60+roll(r)*1160;y=s<3?91:640}
  if(hypot(x-b.x,y-b.y)<265){x=W-x;y=H-y}
 }
 const armor=r.len===10&&r.stage>=4?1+Math.pow(r.stage-3,1.5)*.15:1;
 const hp=type===5?(r.len===3?12800:52000):Math.floor([24,47,32,56,410][type]*(1+hard*.47)*armor);
 const e={id,type,hp,max:hp,x,y,r:[15,20,17,20,36,57][type],flash:0,dx:0,dy:0,cd:1+roll(r),stun:0,
 speed:[83,80,69,55,64,58][type]*(1+.115*hard)*(.85+roll(r)*.3),tele:0,age:0,phase:1,volley:0};
 b.foes.push(e);return e;
}
function note(b,msg,sec=2){b.note=msg;b.noteT=sec}
function word(b,o,s,c='#fff0c6',big=false){b.words.push({x:o.x,y:o.y-22,s,c,big,life:.7})}
function ring(b,o,r,c,life=.38){b.rings.push({x:o.x,y:o.y,r,c,total:life,life})}
function burst(b,o,c,count=8,k=1){
 for(let i=0;i<count;i++){
  const a=Math.random()*TAU,v=(30+Math.random()*178)*k,life=.16+Math.random()*.27;
  b.sparks.push({x:o.x,y:o.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life,c,size:2+Math.random()*4});
 }
}
function drop(b,o,type,value=1){b.drops.push({x:clamp(o.x,50,W-50),y:clamp(o.y,108,623),type,value,t:0})}
function heal(b,amount){
 const {r}=b,add=Math.min(amount,r.max-r.hp);
 if(add<=0)return;r.hp+=add;word(b,b,'+'+add,'#87ff94',true);ring(b,b,50,'#8de8a4');b.sounds.push('heal');
}
function hurt(b,damage,why){
 if(b.inv>0||b.r.hp<=0)return;
 if(b.shields>0){
  --b.shields;b.inv=.65;blast(b,b,160,38,230);repair(b,32);b.sounds.push('shield');word(b,b,'格挡','#8ceaff');return;
 }
 b.r.hp=Math.max(0,b.r.hp-damage);b.hurt=.36;b.kick=7;b.inv=.84;b.lastHit=why;
 if(b.r.pet===2)b.meter=0;
 b.sounds.push('hurt');word(b,b,'−'+damage,'#ff8677',true);burst(b,b,'#ff7959',12)
}
function repair(b,energy){
 if(b.r.pet!==1)return;
 b.meter+=energy;
 if(b.meter>=100){b.meter-=100;heal(b,5);blast(b,b,190,37,290);note(b,'维修完成 · 震荡反击',1.3)}
}
function hit(b,e,dmg,knock=0,source=b){
 if(e.hp<=0||e.guard>0)return;
 const r=b.r,crit=roll(r)<r.crit||(r.pet===0&&e.id===b.lock&&b.meter>=100);
 const n=Math.round(dmg*r.dmg*(1+.05*(r.lv-1))*(crit?1.8:1));
 e.hp-=n;e.flash=.085;burst(b,e,crit?'#ffda67':'#b3f6ff',3);
 if(e.type===5&&e.phase<3&&e.hp<=e.max*(e.phase===1?.66:.33)){
  e.hp=Math.max(1,Math.floor(e.max*(e.phase===1?.66:.33)));e.guard=1.8;
  b.shots=b.shots.filter(p=>!p.evil);
 }
 if((crit||e.type>=4||n>=29)&&!(e.textAt>b.t)){
  word(b,{x:e.x+Math.sin(e.id+b.t*9)*18,y:e.y-e.r*.4},String(n),crit?'#ffdc67':'#e7ffff',crit);e.textAt=b.t+.12
 }
 if(knock&&e.type<4){const a=aim(source,e);e.dx+=Math.cos(a)*knock;e.dy+=Math.sin(a)*knock}
 if(e.hp>0)return;
 ++r.kills;burst(b,e,'#ffa66b',e.type>=4?38:9);ring(b,e,e.r*1.55,'#ffd597',.2);
 b.sounds.push(e.type>=4?'boom':'kill');
 if(e.type===5){b.win=true;return}
 if(e.type===4){drop(b,e,'box');b.kick=6;note(b,'巡卫已击破 · 收取金色装备箱')}
 else if(b.t-b.lastDrop>13&&b.t>11&&roll(r)<.026){drop(b,e,'box');b.lastDrop=b.t}
 drop(b,e,'xp',e.type>=3?3:1);
 if(roll(r)<(r.hp<r.max*.4?.071:.025))drop(b,{x:e.x+19,y:e.y+10},'hp');
 if(r.drain&&r.kills%6===0)heal(b,r.drain);
 if(r.shard)for(let i=0;i<4;i++)bullet(b,e,i*1.571+b.t,350,11*r.shard,0,160,'#96fcff');
}
function blast(b,o,rad,dmg,k,col='#b890ff'){
 ring(b,o,rad,col);
 for(const e of b.foes)if(e.hp>0&&dist(e,o)<rad+e.r)hit(b,e,dmg,k,o);
}
function bullet(b,o,a,speed,damage,pierce,range,color,evil=false){
 b.shots.push({x:o.x,y:o.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,damage,pierce,life:range/speed,
  color,evil,ignore:[],why:evil?enemies[o.type]:''});
}
function closest(b,o,limit=1600){
 let best=null;
 for(const e of b.foes)if(e.hp>0){const d=dist(o,e)-e.r;if(d<limit){limit=d;best=e}}
 return best;
}
function gearStep(b,dt){
 const {r}=b,marked=b.foes.find(e=>e.id===b.lock&&e.hp>0&&dist(e,b)<490);
 let focus=r.pet===0&&marked?marked:closest(b,b);
 if(r.pet===0){
  const id=focus?.id||0;
  b.meter=id&&id===b.lock?Math.min(100,b.meter+100*dt):0;b.lock=id;
 }
 const rate=r.rate*(r.pet===2&&b.meter>=100?2:1)*(b.heat>0?1.38:1);
 b.pulse+=dt*rate;b.blades=[];
 for(let i=0;i<r.gear.length;i++){
  const {id,lv}=r.gear[i],plus=lv>=2,power=1+(lv-1)*.42;
  b.cool[i]=(b.cool[i]??0)-dt*rate;
  if(id===1){
   for(let k=0;k<(plus?4:2);k++){
    const a=b.pulse*(k<2?3.55:-2.85)+k*Math.PI+i*.8;
    const rad=(k<2?84:139)*r.range,pos={x:b.x+Math.cos(a)*rad,y:b.y+Math.sin(a)*rad,a,rad};
    b.blades.push(pos);
    for(const e of b.foes){
     const tag='blade'+i+'x'+k;
     if(e.hp>0&&dist(e,pos)<e.r+19&&(!e[tag]||b.t>e[tag])){
      e[tag]=b.t+.24;hit(b,e,22*power,52);b.sounds.push('blade');
     }
    }
   }
   continue
  }
  if(b.cool[i]>0)continue;
  if(id===4){
   const max=r.gear.reduce((v,g)=>v+(g.id===4?(g.lv>=2?2:1):0),0);
   if(b.shields<max){++b.shields;ring(b,b,57,'#70e3ff');b.sounds.push('shield')}
   b.cool[i]=lv>=3?4.2:7;continue
  }
  if(id===5){
   b.cool[i]=4.4;
   for(let j=0;j<(plus?2:1);j++)b.guns.push({x:clamp(b.x+(j?-39:39),24,1256),y:b.y-8,life:8.6,cd:0,power});
   b.sounds.push('deploy');continue
  }
  const range=[536,0,265,178][id]*r.range;
  const target=focus&&focus.hp>0&&dist(b,focus)-focus.r<=range?focus:closest(b,b,range);
  if(!target)continue;
  const a=aim(b,target);
  if(id===0){
   bullet(b,b,a,805,16*power,2,range+70,'#86faff');
   if(plus)for(const s of [-1,1])bullet(b,b,a+s*.19,760,10*power,1,range,'#86faff');
   b.cool[i]=.32;b.sounds.push('shot');
  }
  if(id===2){
   for(let k=0;k<(plus?2:1);k++)for(let s=-2;s<=2;s++)bullet(b,b,a+s*.143+k*Math.PI,650,9*power,0,range,'#ffe296');
   b.cool[i]=.72;b.sounds.push('scatter')
  }
  if(id===3){
   blast(b,b,range,37*power,220);b.sounds.push('pulse');b.cool[i]=1.7;
   if(plus)b.pending.push({t:.34,range:range*1.27,power});
  }
 }
 for(const p of b.pending)if((p.t-=dt)<=0)blast(b,b,p.range,26*p.power,130,'#8eefff');
 b.pending=b.pending.filter(p=>p.t>0);
 for(const gun of b.guns){
  gun.life-=dt;gun.cd-=dt*rate;
  if(gun.cd>0)continue;
  const target=closest(b,gun,445*r.range);if(!target)continue;
  gun.cd=.45;hit(b,target,12*gun.power);repair(b,3.5);
  b.beams.push({x:gun.x,y:gun.y,x2:target.x,y2:target.y,life:.1});b.sounds.push('beam')
 }
 b.guns=b.guns.filter(g=>g.life>0).slice(-12);
}
