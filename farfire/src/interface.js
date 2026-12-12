const glyphs={
 go:'M3 17L6 12L12 11C15 5 18 4 21 3C21 9 20 12 14 15L13 20L8 22L8 17ZM15 9H16M3 21L5 19',
 home:'M2 12L12 3L22 12M5 10V21H19V10M10 21V14H14V21',
 right:'M8 4L16 12L8 20',back:'M16 4L8 12L16 20',pause:'M8 5V19M16 5V19',play:'M6 3L20 12L6 21Z',x:'M6 6L18 18M18 6L6 18',
 book:'M12 6Q6 2 2 4V19Q6 17 12 21Q18 17 22 19V4Q18 2 12 6V21',
 audio:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',
 muted:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
 full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
 star:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z',bag:'M3 7H21V21H3ZM8 7V3H16V7M3 13H21M10 11V15H14V11',
 heart:'M12 21L3 12Q-1 3 8 4L12 7L16 4Q25 3 21 12Z',
 shield:'M12 3L21 6V11Q21 18 12 22Q3 18 3 11V6ZM8 12L11 15L16 9',
 bars:'M3 6H21M3 12H21M3 18H21M15 4V8M7 10V14M13 16V20'
};
const pathIcon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[k]}"/></svg>`;
const picture=(img,w,h=w)=>`<img class="ico" draggable="false" src="${img.uri}" width="${w}" height="${h}" alt="">`;
function icon(k,i,w){return picture(spr[k][i],w)}
const timeText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const action=(label,cmd,cls='',attrs='')=>`<button class="${cls}" data-act="${cmd}" ${attrs}>${label}</button>`;
const sq=(ic,cmd,label)=>action(pathIcon(ic),cmd,'sq',`aria-label="${label}" title="${label}"`);
const back=(act='title')=>action(pathIcon('back')+'返回',act);
const audioBtn=()=>sq(profile.mute?'muted':'audio','audio','声音设置');
const controls=()=>`<div class="tools">${audioBtn()}${sq('full','fullscreen','切换全屏')}</div>`;
function dialog(body,w=0){return `<div class="page center veil"><div class="dialog" style="${w?'width:'+w+'px':''}">${body}</div></div>`}
function page(body,cls=''){return `<div class="page ${cls}">${body}</div>`}
function head(title,sub,right=''){return `<div class="head"><div class="row"><h1>${title}</h1><span class="kicker">${sub}</span></div>${right}</div>`}
function footer(left,right){return `<div class="foot"><div class="row">${left}</div><div class="row">${right}</div></div>`}
function titleView(){
 const option=(ic,txt,cmd,cls='')=>action(pathIcon(ic)+txt+pathIcon('right'),cmd,cls);
 return `<div class="menu">${option('go',suspend?'继续远征':'开始远征',suspend?'resumeRun':'crew','primary')}
 ${option('home','尾迹号家园','home')}${option('book','远征手册','guide')}</div>${controls()}
 <div class="footnote">${suspend?'已保存 · '+pets[suspend.pet].name+'   /   第 '+suspend.stage+' 站':'尾迹号   ✦   第 '+String(profile.flights+1).padStart(3,'0')+' 次航行'}</div>`
}
function crewView(){
 const p=pets[lead];
 return page(head('远征整备','CREW  /  01',back(fromHome?'home':'title'))+
 `<div class="crew">
 <section class="panel"><div class="tabs">${pets.map((p,i)=>action(p.name,'pet:'+i,i===lead?'selected':'')).join('')}</div>
 <div class="petshow">${icon('pets',lead,197)}<span class="flex">♥ ${p.hp}</span></div>
 <h2 style="color:${p.color}">${p.job} <small>· ${p.trait}</small></h2>
 <p style="margin-top:9px"><b style="color:${p.color}">${p.perk}</b>　${p.tip}</p>
 </section>
 <section class="panel"><div class="subtitle"><h3>携带两件装备 <em>　${kit.length} / 2</em></h3><small>点亮装备，点已选项可卸下</small></div>
 <div class="kits">${gear.map((g,i)=>action(`${icon('gear',i,59)}<div><b>${g.name}</b><small>${g.tip}</small></div>${kit.includes(i)?'<span class="check">✓</span>':''}`,'kit:'+i,'kit '+(kit.includes(i)?'selected':''))).join('')}</div>
 </section></div>`+footer(`<div class="tabs">${[3,10].map((l,i)=>action(i?'长航 · 十站':'短途 · 三站','length:'+l,l===lengthChoice?'selected':'')).join('')}</div>`,
 `<small>${lengthChoice===3?'第二站可撤离，第三站挑战首领':'第三、六站可撤离，终点挑战首领'}</small>`+action(pathIcon('go')+'出发','launch','primary',kit.length===2?'':'disabled')))
}
function guideView(){
 const rules=[
 ['go','只管走位','用 WASD、方向键或拖动屏幕移动。装备自动攻击，注意躲开红线和红圈。'],
 ['star','收集补给','青色晶片积满后升级，加速攻击 4 秒。绿色十字回血。走近装备箱，暂停战斗挑选装备。'],
 ['bag','找回遗物','进入金色回收圈，累计停留 1.6 秒。撤离时把遗物带回尾迹号，布置舱室，摸摸同伴。'],
 ['shield','选择归途','短途第二站、长航第三和第六站可以撤离。安全格里的一件遗物一定能带回，战败会丢失其余货物。']
 ];
 return dialog(`<div class="subtitle"><h1>远征手册</h1>${sq('x','title','关闭')}</div>
 ${rules.map(([ic,k,txt])=>`<div class="line">${pathIcon(ic)}<div><b><em>${k}</em></b><p>${txt}</p></div></div>`).join('')}
 <div class="actions"><small>Esc 暂停　·　每站开始时自动存档</small>${action(suspend?'继续远征':'选择队员',suspend?'resumeRun':'crew','primary')}</div>`,1020)
}
function audioView(){
 const range=(k,label)=>`<div class="line"><b>${label}</b><input type="range" aria-label="${label}" data-level="${k}" min="0" max="100" value="${profile[k]}"><em id="${k}Label">${profile[k]}</em></div>`;
 return dialog(`<div class="subtitle"><h2>声音设置</h2>${sq('x','closeAudio','关闭')}</div>${range('music','音乐')}${range('fx','音效')}<div class="actions">${action(pathIcon(profile.mute?'muted':'audio')+(profile.mute?'开启声音':'静音'),'mute')}${action('完成','closeAudio','primary')}</div>`,600)
}
function bagRow(run,change=false){
 return `<div class="items">${Array.from({length:6},(_,i)=>{
  const g=run.gear[i],s=g?icon('gear',g.id,51)+`<small>Lv.${g.lv}</small>`:'';
  return change?action(s,'swap:'+i,'',`aria-label="替换${gear[g.id].name}"`):`<span class="slot" ${g?'title="'+gear[g.id].name+'"':''}>${s}</span>`
 }).join('')}</div>`
}
function pauseView(){
 const r=run;
 return dialog(`<div class="subtitle"><h2>远征暂停　<small>第 ${r.stage} 站 / ${routes[r.route].name}</small></h2><div class="row">${audioBtn()}${sq('full','fullscreen','切换全屏')}</div></div>
 <div class="line">${icon('pets',r.pet,90)}<div><h3>${pets[r.pet].name}　<em>Lv.${r.lv}</em>　<span style="color:#ff978b">♥ ${r.hp}/${r.max}</span></h3><p>${pets[r.pet].tip}</p></div></div>
 <div class="line">${bagRow(r)}<small>伤害 ${Math.round(r.dmg*(1+(r.lv-1)*.05)*100)}%　攻速 ${Math.round(r.rate*100)}%<br>移速 ${Math.round(r.speed*100)}%　暴击 ${Math.round(r.crit*100)}%</small></div>
 <p>${r.gear.map(({id,lv})=>gear[id].name+(lv>1?' · '+gear[id].effect:'')).join('　/　')}</p>
 <p style="margin:15px 0"><em>强化</em>　${r.mods.map(x=>skills[x][0]).join('　')||'暂无'}<br><em>货舱</em>　${r.cargo.map((x,i)=>loot[x][0]+(i===r.safe?' (安全)':'')).join('　')||'暂无'}</p>
 <small>走位自动攻击　·　拾取绿十字回血　·　金圈停留可回收遗物</small>
 <div class="actions">${action('放弃本局','abandon')}${action('回到标题','saveTitle')}${action(pathIcon('play')+'继续战斗','unpause','primary')}</div>`,960)
}
function boxView(){
 const r=run;
 if(swapId!==null)return dialog(`<h2>六格已满 · 选择替换位置</h2><div class="line">${icon('gear',swapId,67)}<div><b>${gear[swapId].name}</b><p>${gear[swapId].tip}</p></div></div><div class="actions">${bagRow(r,true)}</div><div class="actions">${back('undoSwap')}</div>`,760);
 return dialog(`<div class="subtitle"><h2>打开装备箱</h2><small>同名合并解锁特效，另装一件可同时攻击</small></div>
 <div class="cards">${battle.choices.map(i=>{
  const g=gear[i],old=r.gear.find(x=>x.id===i&&x.lv<3)||r.gear.find(x=>x.id===i),lv=old?.lv||0;
  const tag=lv===1?'合并 · '+g.effect:lv===2?'合并 · '+(i===4?'快速充能':'威力增强'):lv===3?'已满级':r.gear.length<6?'加装 · Lv.1':'选择替换';
  const extra=lv&&i<4&&r.gear.length<6?action('另装一件 · 占一格','extra:'+i,'extra'):'';
  return '<div class="supply">'+action(`<span class="stripe" style="--tint:${g.color}"></span><span class="kind" style="color:${g.color}">${tag}</span>${icon('gear',i,80)}<h3>${g.name}</h3><p>${lv===1?g.plus:lv===2?(i===4?'充能缩短到 4.2 秒':'此装备的基础威力再提高 42%'):g.tip}</p>`,'take:'+i,'',lv===3?'disabled':'')+extra+'</div>'
 }).join('')}</div>
 <div class="subtitle" style="margin:28px 0 3px">${bagRow(r)}${action('拆解回血 +15','salvage')}</div>`,1080)
}
