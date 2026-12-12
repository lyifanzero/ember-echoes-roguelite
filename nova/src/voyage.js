let resident=0,selected=0,drag=null,roomTime=0,walkers=[],talkUntil=0,visiting=-1,changedAt=-10,editSave=null;
const roster=()=>[0,1,2,...profile.found];
const placed=k=>profile.layout.find(o=>o[0]===k);
const owner=k=>pals.findIndex(p=>p[5]===k);
function condition(k){
 const i=owner(k);
 if(k===8&&!profile.wins)return '击退蚀日之王后解锁';
 if(i!==-1&&locked(i))return '救回'+pals[i][0]+'后解锁';
 return ''
}
function price(k){return profile.owned.includes(k)?0:furniture[k][2]}
function drawHomeUI(){
 const p=profile,edit=mode==='edit',pal=pals[resident],k=pal[5],wish=furniture[k],obj=placed(selected);
 const loc=placed(k),done=profile.bonds.includes(resident);
 const left=row((edit?action('取消','cancelEdit'):sq('back','title','返回主画面'))+`<div class="info row"><h3>尾迹号</h3><small>✦ 星砂 ${p.dust}　·　心愿 ${p.bonds.length} / 6</small></div>`);
 const tools=edit?row(action(pathIcon('swap')+'翻转','flip','',obj?'':'disabled')+action('收起','store','',obj?'':'disabled')+action('完成布置','done','gold')):row(action(p.night?'看日落':'看星空','night')+audioBtn());
 if(!edit){
  const wishButton=action(icon('pals',resident,70)+`<div><b>${pal[0]}　·　${loc?'心愿已实现':wish[0]}</b><p>${pal[loc?4:3]}</p></div>`+right,'wish','line');
  return page(head(left,tools)+wishButton+
   foot(row(action(pathIcon('swap')+'换位伙伴','cycle')+action(pathIcon('bars')+'布置生活舱','edit')),row((!p.found.length?'<span class="info">救援可接回新伙伴</span>':'')+action(pathIcon('go')+'准备出发','crew','gold'))),'home')
 }
 const bar=furniture.map(([name],i)=>{
  const txt=condition(i)?'未解锁':price(i)?'✦ '+price(i):placed(i)?'已摆放':'可摆放';
  return action(icon('objects',i,62)+txt,'select:'+i,(i===selected?'on ':'')+(condition(i)?'locked':''),`aria-label="${name}" title="${name}"`)
 }).join('');
 const n=price(selected),reason=condition(selected);
 const txt=reason|| (obj?'拖动家具，或点击地板挪动':n?'花费 '+n+' 星砂制作':'点击地板摆放');
 return page(head(left,tools)+`<div class="editNote row"><b>${furniture[selected][0]}</b><span>${txt}</span>${reason?'':n?action('制作','craft','mint'):!obj?action('摆放','place','mint'):''}</div><div class="work row">${bar}</div>`,'home')
}
function updateHome(){ui.innerHTML=drawHomeUI()}
function arrange(k,x,y){
 let o=placed(k);
 if(!o){o=[k,0,0,1];profile.layout.push(o)}
 const w=furniture[k][1]/2;
 o[1]=Math.round(clamp(x,w+4,1276-w));o[2]=Math.round(clamp(y,408,596));
 return o
}
function suggest(k){
 const i=owner(k),spot=[[361,485],[166,455],[536,552],[1090,479],[864,465],[701,457],[891,569],[641,458],[1031,444],[223,534],[745,554],[1073,521]][k];
 let [x,y]=spot,score=-1e4;
 for(const [u,v] of [spot,...[440,505,582].flatMap(v=>Array.from({length:10},(_,j)=>[120+j*115,v]))]){
  const d=Math.min(265,...profile.layout.map(([a,l,z])=>Math.hypot(l-u,(z-v)*1.16)-furniture[a][1]*.39))-.19*Math.hypot(u-spot[0],v-spot[1]);
  if(d>score){x=u;y=v;score=d}
 }
 arrange(k,x,y);if(i>=0)resident=i;changedAt=roomTime;sound.play('loot')
}
function activateRoom(cmd,v){
 switch(cmd){
  case 'cycle':resident=roster()[(roster().indexOf(resident)+1)%roster().length];visiting=resident;talkUntil=roomTime+3.2;sound.play('pet');break;
  case 'night':profile.night=!profile.night;persist();break;
  case 'wish':case 'edit':
   selected=cmd==='wish'?pals[resident][5]:profile.layout[0]?.[0]??0;
   editSave=JSON.stringify({layout:profile.layout,owned:profile.owned,dust:profile.dust,resident});screen('edit');return;
  case 'cancelEdit':{
   const save=JSON.parse(editSave);profile.layout=save.layout;profile.owned=save.owned;profile.dust=save.dust;resident=save.resident;
   editSave=null;screen('home');return
  }
  case 'done':{
   const newWishes=roster().filter(i=>placed(pals[i][5])&&!profile.bonds.includes(i));
   profile.bonds.push(...newWishes);editSave=null;
   if(newWishes.length){resident=newWishes[0];visiting=resident;talkUntil=roomTime+5.5;changedAt=roomTime;sound.play('win')}
   persist();screen('home');
   if(newWishes.length)tip('心愿实现　·　'+newWishes.map(i=>pals[i][0]).join('、'),2600);return
  }
  case 'select':selected=v;break;
  case 'craft':
   if(condition(selected)||!price(selected))return;
   if(profile.dust<price(selected)){tip('星砂不足。接回伙伴或击破 50 只敌人可获得星砂。');return}
   profile.dust-=price(selected);profile.owned.push(selected);suggest(selected);break;
  case 'place':if(!price(selected)&&!condition(selected))suggest(selected);break;
  case 'flip':if(placed(selected))placed(selected)[3]*=-1;break;
  case 'store':profile.layout=profile.layout.filter(o=>o[0]!==selected);break
 }
 updateHome()
}
function roomPointer(p,id){
 if(mode==='edit'){
  const o=profile.layout.slice().sort((a,b)=>b[2]-a[2]).find(([k,x,y])=>Math.abs(p.x-x)<furniture[k][1]*.46&&p.y<y+6&&p.y>y-furniture[k][1]*.82);
  if(o){selected=o[0];drag={id,dx:o[1]-p.x,dy:o[2]-p.y}}
  else if(p.y>315&&p.y<610&&!price(selected)&&!condition(selected)){arrange(selected,p.x,p.y);drag={id,dx:0,dy:0}}
  else return;
  canvas.setPointerCapture(id);updateHome();return
 }
 const actor=walkers.slice().reverse().find(a=>Math.abs(p.x-a.x)<a.size*.49&&Math.abs(p.y-a.y+a.size*.4)<a.size*.56);
 if(!actor)return;
 visiting=actor.id;talkUntil=roomTime+3.3;sound.play('pet');
 if(visiting<6){resident=visiting;updateHome();tip(pals[visiting][0]+'　「'+pals[visiting][placed(pals[visiting][5])?4:3]+'」')}
 else tip(pets[visiting-6].name+'　「'+['下次探险也带上我吧！','今天我守着舱门，你们先睡。','快看，流星从我的耳朵中间穿过去了！'][visiting-6]+'」')
}
function roomItem(o,t,editing){
 const [k,x,y,facing]=o,w=furniture[k][1],chosen=editing&&k===selected;
 const base=y-[.042,.006,.015,.008,.04,.008,.06,.015,.012,.013,.09,.025][k]*w;
 oval(x,base,w*.41,w*.072,'#3215275c');
 if(chosen){oval(x,y-4,w*.5,w*.124,'#8fffff50');halo(x,y-w*.47,w*.73,mint,.47)}
 if([3,4,7,8,9,11].includes(k))halo(x,y-w*.41,w*.89,k===7?snow:gold,.5+Math.sin(t*3)*.09);
 stamp(spr.objects[k],x,base-w*[.42,.476,.46,.475,.405,.476,.413,.44,.456,.444,.313,.465][k],w,w,0,facing===-1);
 if(k===3)textAt('♪',x-18+Math.sin(t*3)*12,y-w+Math.sin(t*2)*9,28,gold);
 if(k===9)halo(x,y-w*.37,86,gold,.47+Math.sin(t*7)*.1);
 if(k===11||k===8)for(let i=0;i<9;i++)star(x+Math.cos(t*.34+i*4)*86,y-135+Math.sin(t+i*4)*57,3+2*Math.sin(i+t*4),ivory);
 if(chosen)textAt('▼',x,y-w-9,21,mint,'center',880,4)
}
function residents(t,dt){
 const ids=[6,7,8,...roster()];
 for(let i=0;i<ids.length;i++){
  const id=ids[i],hero=id>=6;
  const size=hero?133:85,phase=t*.49+i*7.89,home=hero?placed([6,0,4][id-6]):placed(pals[id][5]);
  const a=walkers[i]??={id,x:[705,273,987,424,814,1094,174,614,987][i],y:505+i%3*44,size,flip:false};
  const happy=t<talkUntil&&visiting===id,visit=home&&(happy||Math.sin(phase*.52)>.08||id===resident);
  const dest=visit?clamp(home[1]+(home[1]>640?-1:1)*(hero?67:81),72,1208):clamp((125+i*193)%1050+91+118*Math.sin(phase*.59),80,1200);
  const floor=visit?Math.min(615,home[2]+57):478+i%3*53+26*Math.cos(i+t*.31);
  const dx=dest-a.x,dy=floor-a.y,dist=Math.hypot(dx,dy),moving=dist>9;
  if(moving){const s=Math.min(1,dt*89/dist);a.x+=dx*s;a.y+=dy*s;if(Math.abs(dx)>8)a.flip=dx<0}
  a.nap=hero&&!moving&&!happy&&(visit||Math.sin(phase)<-.41);a.happy=happy;a.walk=moving;
  a.close=visit&&dist<26
 }
}
function roomPet(a,t){
 const {id,x,y,size,happy,walk,flip,nap,close}=a,p=id-6;
 const sprite=p<0?spr.pals[id]:nap?spr.naps[p+3]:walk?spr.pilots[p+3]:spr.naps[p];
 const bob=happy?Math.abs(Math.sin(t*7))*18:walk?Math.abs(Math.sin(8*t+id))*6:Math.sin(t*2+id)*1.7;
 oval(x,y-2,size*.38,size*.077,'#29101a6b');
 stamp(sprite,x,y-size*.443-bob+(nap?15:0),size,size,walk?.061*Math.sin(t*8+id):0,flip);
 if(happy||close&&!nap)textAt('♥',x,y-size-3-bob,25,'#ff8a8b','center',900,3);
 else if(nap)textAt('z Z',x+25,y-size*.72,19,ivory,'center',750,3)
}
function cabinLife(t){
 for(const [k,x,y] of profile.layout){
  if(k===3)for(let j=0;j<3;j++){
   const a=(t*.45+j/3)%1;ctx.globalAlpha=1-a;
   textAt(['♪','♫','♩'][j],x+Math.sin(a*9)*42,y-149-101*a,21,ivory);ctx.globalAlpha=1
  }
  if(k===7||k===10)for(let j=0;j<10;j++){
   const a=(t*.32+j*.29)%1;ctx.globalAlpha=.84*(1-a);
   arc(x+Math.sin(j*6.92+t)*48,y-(k===7?85:56)-140*a,2+6*a,'#e4ffff',1.6);ctx.globalAlpha=1
  }
  if(k===11||k===1)for(let j=0;j<(k===11?28:9);j++){
   const a=(t*.101+j*.17)%1;
   const xx=k===11?(j*167+1330-164*a)%1290:x+Math.sin(j*34.76)*105;
   ctx.save();ctx.translate(xx+Math.sin(a*10+j)*23,k===11?a*690:y-209+a*267);ctx.rotate(j+t*1.7);
   ctx.globalAlpha=Math.min(1,(1-a)*3);oval(0,0,5.3,2.7,k===11?'#ffb6b1':'#bccf6c');ctx.restore()
  }
  if(k===9)for(let j=0;j<19;j++){
   const a=(t*.38+j*.31)%1;
   halo(x+Math.sin(j*7+t*2)*42,y-126-156*a,8,gold,1-a);
   star(x+Math.sin(j*7+t*2)*42,y-126-156*a,3*(1-a),gold)
  }
 }
}
function paintRoom(t,dt){
 const editing=mode==='edit';
 ctx.drawImage(art.room,0,0);
 if(profile.night){rect(0,0,W,H,'#18255d87');halo(598,97,354,'#9feaff',.32);halo(265,518,310,gold,.58);halo(1080,544,315,gold,.48)}
 const n=profile.bonds.length;
 for(let i=0;i<27+n*8;i++){
  const x=252+(i*137.46)%791,y=55+i*39%233;
  star(x,y,1+2.8*(.5+.5*Math.sin(t*2+i)),'#fff9e1e6')
 }
 if(profile.wins||placed(5)){
  const z=(t*.36)%1;line(1049-744*z,62+211*z,1121-744*z,42+211*z,'#ffeec9ad',2);star(1049-744*z,62+211*z,7,ivory)
 }
 if(!editing)residents(t,dt);
 const list=profile.layout.map(o=>({y:o[2],o}));
 if(!editing)list.push(...walkers);
 for(const a of list.sort((v,w)=>v.y-w.y)){if(a.o)roomItem(a.o,t,editing);else roomPet(a,t)}
 mist(t,31,true);if(!editing)cabinLife(t);
 if(t-changedAt<3)for(let i=0;i<35;i++){
  const u=(t-changedAt)/3;star(639+Math.sin(7*i)*559*u,355+Math.cos(11*i)*282*u,6*(1-u),ivory)
 }
}
