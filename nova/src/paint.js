const stage=document.getElementById('stage'),canvas=document.getElementById('scene'),ui=document.getElementById('ui'),toast=document.getElementById('tip');
const ctx=canvas.getContext('2d',{alpha:false}),art={},spr={},glows={},sprites=new WeakMap();
const font='"Microsoft YaHei UI","Microsoft YaHei","PingFang SC",system-ui,sans-serif';
function surface(w,h,paint){
 const o=document.createElement('canvas');o.width=w;o.height=h;const g=o.getContext('2d');g.imageSmoothingQuality='high';paint(g);return o
}
function prepare(){
 for(const k of ['pilots','naps','pals','foes','cores','decor','relics']){
  spr[k]=[];const img=art[k],mid=k==='foes'?500:k==='naps'?530:512;
  for(let i=0;i<6;i++){
   const j=i%3,row=i>2,cut=k==='foes'?(row?[0,515,1011,1536]:[0,510,1024,1536]):k==='pilots'&&!row?[0,512,1008,1536]:[0,512,1024,1536];
   const elem=surface(392,392,g=>g.drawImage(img,cut[j],row?mid:0,cut[j+1]-cut[j],row?1024-mid:mid,0,0,392,392));
   elem.uri=elem.toDataURL('image/webp',.945);spr[k].push(elem)
  }
 }
 spr.objects=[...spr.decor,...spr.relics];
 for(const key of ['deck','storm','room','cover'])art[key]=surface(W,H,g=>g.drawImage(art[key],0,0,W,H));
 for(const c of [mint,iris,gold,snow,red,ivory,'#fffbee'])halo(0,0,1,c)
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function pill(x,y,w,h,c,r=h/2){
 if(w<=0)return;
 ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(r,w/2));ctx.fillStyle=c;ctx.fill()
}
function oval(x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=c;ctx.fill()}
function arc(x,y,r,c,w=2,a=0,z=TAU){
 ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=w;ctx.arc(x,y,r,a,z);ctx.stroke()
}
function line(x,y,x2,y2,c,w=2){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}
function textAt(txt,x,y,size=20,c='#fff8df',align='center',weight=750,outline=0){
 ctx.font=weight+' '+size+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
 if(outline){ctx.lineWidth=outline;ctx.strokeStyle='#041324cc';ctx.strokeText(txt,x,y)}
 ctx.fillStyle=c;ctx.fillText(txt,x,y)
}
function halo(x,y,r,c,opacity=.65){
 const o=glows[c]??=surface(128,128,g=>{
  const a=g.createRadialGradient(64,64,0,64,64,64);
  a.addColorStop(0,c);a.addColorStop(.28,c+'88');a.addColorStop(1,c+'00');g.fillStyle=a;g.fillRect(0,0,128,128)
 });
 const prev=ctx.globalAlpha;ctx.globalAlpha*=opacity;ctx.drawImage(o,x-r,y-r,r*2,r*2);ctx.globalAlpha=prev
}
function stamp(im,x,y,w,h=w,rot=0,flip=false){
 if(w<146&&im.width>160){
  const src=im;
  if(!sprites.has(src))sprites.set(src,surface(146,146,g=>g.drawImage(src,0,0,146,146)));
  im=sprites.get(src)
 }
 if(!rot&&!flip){ctx.drawImage(im,x-w/2,y-h/2,w,h);return}
 ctx.save();ctx.translate(x,y);if(rot)ctx.rotate(rot);if(flip)ctx.scale(-1,1);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore()
}
function star(x,y,r,color){
 ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.24,y-r*.23);ctx.lineTo(x+r,y);ctx.lineTo(x+r*.24,y+r*.23);ctx.lineTo(x,y+r);
 ctx.lineTo(x-r*.24,y+r*.23);ctx.lineTo(x-r,y);ctx.lineTo(x-r*.24,y-r*.23);ctx.closePath();ctx.fillStyle=color;ctx.fill()
}
function mist(t,n,warm=false){
 for(let i=0;i<n;i++){
  const x=(t*(7+i%8)+i*551.3)%1320-18,y=744-(t*(7+i%13)+i*173)%760,r=1.6+1.3*Math.sin(i*2.5+t*2);
  halo(x,y,r*5,warm?gold:mint,.4);oval(x,y,r*.85,r*.85,'#ffe7a4c0');
  if(i%8===0)star(x,y,r*2.2,'#fff4d5b8')
 }
}
function titleArt(t){
 ctx.drawImage(art.cover,0,0);
 const grad=ctx.createLinearGradient(0,0,802,180);grad.addColorStop(0,'#031a2a95');grad.addColorStop(.58,'#06172954');grad.addColorStop(1,'#05203500');rect(0,0,W,H,grad);
 const g=ctx.createLinearGradient(0,428,0,723);g.addColorStop(0,'#06192a00');g.addColorStop(1,'#031629b3');rect(0,428,W,300,g);
 mist(t,51,true);
 for(let i=0;i<3;i++){
  const a=(t*.22+i/3)%1;if(a>.29)continue;
  const x=200+530*i-770*a,y=24+416*a;
  ctx.globalAlpha=Math.sin(a/.29*Math.PI)*.6;line(x,y,x+71,y-39,'#b9f6ff70',1.4);star(x,y,4,'#ffffec');ctx.globalAlpha=1
 }
}
function strokeBolt(v,progress){
 const dx=v.x2-v.x,dy=v.y2-v.y;
 ctx.beginPath();ctx.moveTo(v.x,v.y);
 for(let i=1;i<=7;i++){
  const n=i===7?0:Math.sin(i*23.37+v.seed+progress*4)*10;
  ctx.lineTo(v.x+dx*i/7+n,v.y+dy*i/7+n*Math.cos(i))
 }
 ctx.lineWidth=8;ctx.strokeStyle=v.color+'66';ctx.stroke();ctx.lineWidth=2.5;ctx.strokeStyle='#f3ffff';ctx.stroke()
}
function effects(b,labels=false){
 for(const v of b.visual){
  if((v.kind==='label')!==labels)continue;
  const u=v.t/v.life,a=1-u,x=v.x,y=v.y,c=v.color;
  ctx.globalAlpha=Math.min(1,u*1.8);
  switch(v.kind){
   case 'spark':{
    const f=v.life*a*(1-.33*a),x2=x+v.dx*f,y2=y+v.dy*f;
    line(x2,y2,x2-v.dx*.044*u,y2-v.dy*.044*u,c,1.9*u+.5);break
   }
   case 'pop':
    halo(x,y,v.r*(.62+a*.63),c,.86*u);
    star(x,y,v.r*.57*u,ivory);break;
   case 'ring':{
    const r=v.r*(1-u*u);arc(x,y,r,c+'71',Math.max(1,15*u));arc(x,y,r,c,Math.max(1,4*u));
    if(v.r>110)for(let i=0;i<12;i++){const t=i/12*TAU+.12*a;arc(x,y,r*.94,'#fff4ca',u*2.1,t,t+.12)}
    break
   }
   case 'label':
    textAt(v.msg,clamp(x,53,W-53),Math.max(75,y-48*a),Math.ceil(v.sz*(1+.31*Math.sin(Math.min(a*5,1)*Math.PI))),c,'center',900,4.7);break;
   case 'ray':
    line(x,y,v.x2,v.y2,c+'65',v.w*2);line(x,y,v.x2,v.y2,ivory,v.w*.65);break;
   case 'bolt':strokeBolt(v,a);break;
   case 'cut':{
    const dx=v.x2-x,dy=v.y2-y,q=Math.atan2(dy,dx),w=Math.hypot(dx,dy);
    ctx.save();ctx.translate(x,y);ctx.rotate(q);
    for(let i=0;i<5;i++){
     const offset=(i-2)*v.w*.39*u;
     ctx.beginPath();ctx.moveTo(-30+i*16,offset);ctx.quadraticCurveTo(w*.5,offset-69*u,w+30-i*11,offset);
     ctx.quadraticCurveTo(w*.55,offset+23*u,w*.17,offset);ctx.closePath();
     ctx.fillStyle=i===2?'#fffee7':c+(i%2?'b0':'42');ctx.fill()
    }
    ctx.restore();break
   }
  }
 }
 ctx.globalAlpha=1
}
