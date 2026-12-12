const fs=require('node:fs'),path=require('node:path'),{Script}=require('node:vm');
const dir=__dirname,read=p=>fs.readFileSync(path.join(dir,p),'utf8');
const body=['data','world','enemies','audio','paint','battlefield','interface','voyage','game','main'].map(k=>read('src/'+k+'.js')).join('\n');
new Script(body);
const files=['cover','room','field','pets','foes','relics','frost','heart','yard','kit','buddies'],entries={};
async function build(){
let sharp;
try { sharp=require('sharp') } catch {}
for(const k of files){
 const src=path.join(dir,'art',k+'.png');
 entries[k]=sharp?'data:image/webp;base64,'+(await sharp(src).webp({quality:94,alphaQuality:100,effort:4}).toBuffer()).toString('base64'):'data:image/png;base64,'+fs.readFileSync(src).toString('base64')
}
const html=read('src/frame.html').replace('/*ASSETS*/',()=>JSON.stringify(entries)).replace('/*APP*/',()=>body);
fs.writeFileSync(path.join(dir,'余火回响.html'),html);
console.log('Built 余火回响.html',Buffer.byteLength(html));
}
build().catch(e=>{console.error(e);process.exitCode=1})
