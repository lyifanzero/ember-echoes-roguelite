const fs=require('node:fs'),path=require('node:path'),{Script}=require('node:vm');
const dir=__dirname,read=p=>fs.readFileSync(path.join(dir,p),'utf8');
const body=['data','world','skills','enemies','audio','paint','battlefield','interface','voyage','game','main'].map(k=>read('src/'+k+'.js')).join('\n');
new Script(body);
const files=["relics","decor","cores","deck","naps","foes","room","storm","cover","logo","pilots","pals"],entries={};
async function build(){
let sharp;
try { sharp=require('sharp') } catch {}
for(const k of files){
 const src=path.join(dir,'art',k+'.png');
 entries[k]=sharp?'data:image/webp;base64,'+(await sharp(src).webp({quality:93,alphaQuality:98,effort:3}).toBuffer()).toString('base64'):'data:image/png;base64,'+fs.readFileSync(src).toString('base64')
}
const html=read('src/frame.html').replace('/*ASSETS*/',()=>JSON.stringify(entries)).replace('/*APP*/',()=>body);
fs.writeFileSync(path.join(dir,'余火回响·星火救援.html'),html);
console.log('Built 余火回响·星火救援.html',Buffer.byteLength(html));
}
build().catch(e=>{console.error(e);process.exitCode=1})
