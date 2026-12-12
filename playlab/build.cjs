const fs=require('node:fs'),path=require('node:path'),{Script}=require('node:vm');
const read=k=>fs.readFileSync(path.join(__dirname,k),'utf8');
async function build(){
 let sharp;try{sharp=require('sharp')}catch{}
 const files=['deck','storm','room','pilots','pals','foes'],assets={};
 for(const k of files){
  const src=path.join(__dirname,'../nova/art/'+k+'.png');
  assets[k]=sharp?'data:image/webp;base64,'+(await sharp(src).webp({quality:92,alphaQuality:98,effort:3}).toBuffer()).toString('base64'):'data:image/png;base64,'+fs.readFileSync(src).toString('base64')
 }
 const paint=read('../nova/src/paint.js').split('function titleArt')[0].replace("'pilots','naps','pals','foes','cores','decor','relics'","'pilots','pals','foes'").replace('spr.objects=[...spr.decor,...spr.relics];','').replace("'room','cover'","'room'");
 const body=["'use strict';const W=1280,H=720,TAU=Math.PI*2,mint='#5fffd2',gold='#ffb752',iris='#c490ff',red='#ff6254',snow='#81d8ff',ivory='#fff7d8',clamp=(v,a,b)=>Math.max(a,Math.min(b,v));",paint,...['pack','fetch','bounce','host'].map(k=>read(k+'.js'))].join('\n');
 new Script(body);
 const html=read('index.tpl').replace('/*ART*/',()=>JSON.stringify(assets)).replace('/*GAME*/',()=>body);
 fs.writeFileSync(path.join(__dirname,'再救一只.html'),html);
 console.log('OK',Buffer.byteLength(html))
}
build().catch(e=>{console.error(e);process.exitCode=1});
