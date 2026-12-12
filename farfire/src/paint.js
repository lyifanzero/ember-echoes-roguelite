const stage=document.getElementById('stage'),screenCanvas=document.getElementById('scene'),ui=document.getElementById('ui');
const ctx=screenCanvas.getContext('2d',{alpha:false}),atlas={},smallIcons=[],spr={};
function canvas(w,h,paint){
 const obj=document.createElement('canvas');obj.width=w;obj.height=h;
 const c=obj.getContext('2d');c.imageSmoothingEnabled=false;paint(c);return obj;
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function oval(x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=c;ctx.fill()}
function arc(x,y,r,c,w=2,start=0,end=TAU){
 ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=w;ctx.arc(x,y,r,start,end);ctx.stroke()
}
function line(x,y,ex,ey,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke()}
function print(txt,x,y,size=20,color='#fff4d4',align='center',weight=700,stroke=4){
 ctx.font=weight+' '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
 if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle='#061525d9';ctx.strokeText(txt,x,y)}
 ctx.fillStyle=color;ctx.fillText(txt,x,y)
}
function glow(x,y,r,c){const gradient=ctx.createRadialGradient(x,y,0,x,y,r);gradient.addColorStop(0,c);gradient.addColorStop(1,c.slice(0,7)+'00');rect(x-r,y-r,r*2,r*2,gradient)}
function stamp(im,x,y,w,h=w,angle=0,flip=false){
 ctx.save();ctx.translate(Math.round(x),Math.round(y));if(angle)ctx.rotate(angle);if(flip)ctx.scale(-1,1);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore()
}
function sparkle(x,y,r,color){
 const n=Math.max(1,Math.round(r*.25));rect(x-n,y-r,n*2,r*2,color);rect(x-r,y-n,r*2,n*2,color)
}
function populate(){
 function split(key,cols,rows,xs,ys){
  const im=atlas[key];spr[key]=[];
  for(let row=0;row<rows;row++)for(let i=0;i<cols;i++){
   const a=xs?.[row],x=a?a[i]:im.width*i/cols,y=ys?ys[row]:im.height*row/rows,w=(a?a[i+1]:im.width*(i+1)/cols)-x,h=(ys?ys[row+1]:im.height*(row+1)/rows)-y;
   const k=key==='pets'?244:192,s=(k-1)/Math.max(w,h);
   spr[key].push(canvas(k,k,c=>{c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(im,x,y,w,h,(k-w*s)/2,(k-h*s)/2,w*s,h*s)}))
  }
 }
 split('pets',3,2);split('buddies',3,2,[[0,545,1030,1536],[0,525,1040,1536]],[0,536,1024]);split('foes',3,2,[[0,500,1007,1536],[0,468,1008,1536]],[0,453,1024]);
 split('relics',4,2,[[0,445,880,1325,1774],[0,440,891,1325,1774]],[0,439,887]);
 split('kit',3,2,null,[0,480,1024]);spr.gear=spr.kit;
 for(const set of Object.values(spr))for(const o of set)o.uri=o.toDataURL();
 for(let i=0;i<routes.length;i++)smallIcons.push(makePlanet(i));
 makeLogo()
}
function makePlanet(i){
 const k=canvas(104,64,c=>{
  let seed=218*(i+3),random=()=>((seed=seed*16807%2147483647)/2147483647);
  const size=i===6?28:24;
  for(let j=0;j<42;j++){c.fillStyle=j%3?'#87b9c8':'#ffdeb1';c.fillRect(Math.floor(random()*100),Math.floor(random()*60),1,1)}
  c.save();c.beginPath();c.arc(51,32,size,0,TAU);c.clip();
  c.fillStyle=routes[i].color;c.fillRect(15,0,70,64);
  for(let j=0;j<53;j++){c.fillStyle=random()<.5?'#fffacc55':'#5a294244';c.fillRect(Math.floor(16+random()*69),Math.floor(7+random()*52),Math.floor(random()*34)+6,1+Math.floor(random()*4))}
  c.beginPath();c.arc(51,32,size+1,0,TAU);c.arc(40,23,size+3,0,TAU);c.fillStyle='#03132c8a';c.fill('evenodd');c.restore();
  if(i%2||i===6){c.beginPath();c.ellipse(52,32,49,9,-.31,-.5,3.55);c.lineWidth=3;c.strokeStyle='#ffe6b0';c.stroke()}
 });k.uri=k.toDataURL();return k
}
let logo;
function makeLogo(){
 // Hand-pixelled logotype, read from the upper left in 16 x 16 ems.
 const chars=[
 ['000001111000000','000011111100000','000111001110000','001110000111000','111100000011111','110111111111011','000111111111000','000000111000000','011111111111110','011111111111110','000000111000000','001110111011100','011100111001110','111000111000111','010011111000010','000001110000000'],
 ['000000111000000','000000111000000','000000111000000','001100111000110','001110111001110','000110111011100','000110111011000','000001111100000','000001111100000','000011101110000','000011101110000','000111000111000','001110000011100','011100000001110','111000000000111','010000000000010'],
 ['000000000000000','111111111111111','111111111111111','111000000000111','111011111110111','111011111110111','111011000110111','111011000110111','111011000110111','111011000110111','111011111110111','111011111110111','111000000000111','111111111111111','111111111111111','111000000000111'],
 ['000000001110000','000000011100000','000000011000000','000001111111111','111101111111111','111101100000011','100101101110011','100101101110011','100101101010011','100101101010011','100101101010011','111101101110011','111101101110011','100101100000011','000001100001111','000001100001111']];
 logo=canvas(386,131,c=>{
  const draw=(off,col,spread)=>chars.forEach((rows,a)=>rows.forEach((v,y)=>[...v].forEach((on,x)=>{
   if(on==='0')return;
   c.fillStyle=typeof col==='string'?col:col[y];
   c.fillRect(15+a*91+x*5+Math.floor((16-y)/2)-spread,14+off+y*6-spread,5+2*spread,6+2*spread)
  })));
  draw(9,'#101624',8);draw(0,'#101624',8);draw(8,'#ab3c25',3);draw(3,'#783121',2);
  draw(0,['#fffce0','#fffce0','#fffce0','#fffce0','#fffce0','#fffce0','#fff4bc','#fff4bc','#ffeca4','#ffeca4','#ffda80','#ffda80','#ffc15e','#ffc15e','#ffa344','#ff8d36'],0)
 })
}
function paintTitle(t){
 ctx.drawImage(atlas.cover,0,0,W,H);
 const tint=ctx.createLinearGradient(0,0,611,0);
 tint.addColorStop(0,'#07132d4d');tint.addColorStop(1,'#05112500');rect(0,0,622,H,tint);
 for(let i=1;i<63;i++){
  let x=((i*181+t*12)%1313),y=H-(i*337+t*(8+i%10))%758;
  ctx.globalAlpha=.57+.35*Math.sin(t*2+i);if(i%9)sparkle(x,y,i%4===0?3:1.1,y>314?'#ffca70':'#bbfafa');
  else{rect(x,y,4,4,'#ffde88');glow(x,y,13,'#ff994668')}
 }
 ctx.globalAlpha=1;
 ctx.drawImage(logo,46,122,487,165);
 const y=298;
 for(const x of [81,463]){line(x,y,x+36,y,'#ffc86b',2);sparkle(x+(x<150?0:36),y,5,'#ffcf79')}
 ctx.save();ctx.font='bold 20px Consolas,monospace';ctx.fillStyle='#ffeba9';ctx.textAlign='center';ctx.letterSpacing='7px';ctx.shadowColor='#090e23';ctx.shadowBlur=5;ctx.fillText('EMBER ECHOES',290,y+6);ctx.restore();
}
