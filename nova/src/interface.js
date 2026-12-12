const glyphs={
 lock:'M6 10H18V21H6ZM8 10V7C8 1 16 1 16 7V10M12 14V17',swap:'M4 10A8 8 0 0 1 18 6L20 8M20 4V8H16M20 14A8 8 0 0 1 6 18L4 16M4 20V16H8',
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

const row=s=>`<div class="row">${s}</div>`,labelTop=s=>`<div class="eyebrow">${s}</div>`,right=pathIcon('right');
const spread=(l,r,cl='spread')=>`<div class="${cl}">${l}${r}</div>`;
const page=(s,c='')=>`<div class="page ${c}">${s}</div>`;
const head=(l,r)=>spread(l,r,'head'),foot=(l,r)=>spread(l,r,'foot');
const dialog=(s,w=785)=>`<div class="shade"><div class="panel pop" style="width:${w}px">${s}</div></div>`;
const locked=k=>k>2&&!profile.found.includes(k);
const check=(v,k,txt)=>action((v?'✓  ':'')+txt,k,v?'on':'');
function titleView(){
 const primary=checkpoint?'继续远征':'开始远征';
 return page(head('',controls())+`<img alt="余火回响" class="logo" src="${sources.logo}"><div class="coverMain pop">
 <div class="piece">冲进星火，带伙伴回家</div>
 ${action(pathIcon('go')+primary+right,checkpoint?'resume':'crew','gold')}
 <div class="row">${checkpoint?action('新远征','crew'):action(pathIcon('book')+'怎么玩','guide')}${action(pathIcon('home')+'生活舱','home')}</div>
 ${checkpoint?action('怎么玩','guide','ghost'):''}
 </div><div class="chapter">星火救援　 /　 尾迹号　·　${profile.wins?'已击退日蚀 '+profile.wins+' 次':'序章'}</div>`)
}
function crewView(){
 const pet=pets[profile.pet],pal=pals[profile.pal],m=pals[goal];
 return page(head(row(sq('back','title','返回主画面')+'<h2>组建小队</h2>'),controls())+
 `<div class="pick"><h3>领队　·　${pet.shot}</h3>
 ${row(pets.map((p,i)=>action(icon('pilots',i,91)+p.name,'pet:'+i,'hero '+(profile.pet===i?'on':''))).join(''))}
 <h2><b style="color:${pet.color}">${pet.verb}</b>　${pet.style}</h2><p>${pet.action}</p>
 <h3 style="margin-top:29px">搭档　·　救出新伙伴可加入小队</h3>
 <div class="row friends">${pals.map(([name],i)=>action(icon('pals',i,58)+(locked(i)?pathIcon('lock'):''),'pal:'+i,'friend '+(locked(i)?'locked':profile.pal===i?'on':''),`title="${name}" aria-label="${name}"`)).join('')}</div>
 <h2><b>${pal[0]}</b>　${pal[1]}</h2><p>${pal[2]}</p></div>
 <div class="tryout"><div class="row"><span>${pet.advice}</span>${action('空格试招','try','mint')}</div></div>
 <div class="rescue spread">${row(icon('pals',goal,85)+`<div><h3><b>求救信号　</b>${m[0]}　·　${m[1]}</h3><p>${m[2]}</p></div>`)}${sq('swap','target','更换救援目标')}</div>`+
 foot(row(check(profile.assist,'assist','自动出招')+check(risk,'risk','高危模式')),row(`<small>${checkpoint?'出发将替换已保存的远征':'三场战斗　·　第二场后可撤离'}</small>`+action('出 发'+pathIcon('go'),'launch','gold'))),'crew')
}
function buildList(r){
 const items=(r.stage>1?'<span><b>'+mutations[r.pet][r.branch][0]+'</b></span>':'')+r.cores.map((n,i)=>n?`<span>${icon('cores',i,30)}${cores[i][n===2?3:1]}</span>`:'').join('')+r.fusions.map(i=>`<span><b>✦ ${fusions[i][2]}</b></span>`).join('');
 return `<div class="build">${items||'<small>拾取青色星火，升级后选择能力。</small>'}</div>`
}
function upgradeView(){
 const r=run,b=battle;
 const cards=b.draft.map((k,j)=>{
  const {a,b:comp,title,desc,tag,color,hint}=card(r,k),combo=k>=6;
  return action(`<div class="spread"><span class="cap">${tag}</span><span class="no">0${j+1}</span></div>
  <div class="row">${icon('cores',a,combo?108:134)}${combo?icon('cores',comp,108):''}</div><h2>${title}</h2><p>${desc}</p><div class="hint">${hint||'融合技　·　保留原有能力'}</div>`,'take:'+k,'card '+(combo?'fusion':''),`style="--c:${color}"`)
 }).join('');
 return `<div class="shade"><div class="pop" style="width:1043px">
 ${spread(row(`<h1>选择强化</h1><b>Lv. ${r.level+1}</b>`),row(`<small>按 1 / 2 / 3 选择</small>`+action(pathIcon('swap')+'重抽　'+r.rerolls,'roll','',!r.rerolls?'disabled':'')))}
 <div class="cards">${cards}</div>
 ${spread(buildList(r),action(pathIcon('heart')+'放弃强化，恢复 22','heal'))}</div></div>`
}
function guideView(){
 const section=(t,d)=>`<div class="note"><b>${t}</b><p>${d}</p></div>`;
 return dialog(spread('<h1>第一场远征</h1>',sq('x','title','关闭'))+
 `<div class="details">${section('走位与自动射击','用 WASD、方向键或拖动屏幕移动。领队自动瞄准最近的敌人。')}${section('空格或右下角按钮','朝移动方向出招。停下时自动瞄准。一次命中 5 只，立即返还一格。')}${section('星火爆燃','击破和冲阵积攒星火。满槽后按住空格，连续出招 5.5 秒，单次击破 40 只可额外获得星砂。')}${section('能力融合','拾取青色碎片升级。电弧配双星，有机会合成会放电的星环。Esc 可暂停。')}</div>
 <div class="note"><b>救援与撤离</b><p>打碎紫色晶笼，靠近伙伴将它接走。第二站后可带全队撤离。挑战首领失败，只有救生舱里的伙伴先回家，其余伙伴会再次发出信号。</p></div>
 <div class="center" style="margin-top:21px">${action('试试搭配'+right,'crew','gold')}</div>`,900)
}
function pauseView(){
 return dialog(spread('<h1>暂停</h1>',row(audioBtn()+sq('play','unpause','继续')))+
 `<div class="ribbon">${row(icon('pilots',run.pet,70)+icon('pals',run.pal,60)+`<div><h3>${pets[run.pet].verb}　·　${pals[run.pal][1]}</h3><p>${pets[run.pet].action}${pals[run.pal][2]}${run.stage>1?mutations[run.pet][run.branch][1]:''}</p></div>`)}</div>
 ${buildList(run)}
 <p style="margin:26px 0">一次命中 5 只返还一格。爆燃时按住空格持续出招。<br>返回主画面会保留本站开始时的进度。</p>
 ${spread(row(action('主画面','title')+check(profile.assist,'assist','自动出招')),action('继续战斗'+right,'unpause','gold'))}`,798)
}
function settingsView(){
 const slider=(txt,key)=>spread(`<h3>${txt}</h3>`,row(`<input aria-label="${txt}" type="range" min="0" max="100" value="${profile[key]}" data-volume="${key}"><b style="width:43px" id="${key}">${profile[key]}</b>`));
 return dialog(spread('<h2>声音与画面</h2>',sq('x','close','关闭'))+`<div class="ribbon">${slider('音乐','music')}<br>${slider('音效','fx')}</div>`+spread(check(profile.mute,'mute','静音'),check(profile.calm,'calm','减弱震动与闪光')),560)
}
function travelView(){
 const r=run,targets=[3,4,5].filter(i=>i!==r.target&&i!==r.pal);
 if(targets.length===1)targets.push(targets[0]);
 const moves=mutations[r.pet];if(r.seed%2)targets.reverse();
 return dialog(`${labelTop('01　/　花海遗址')}<h1 style="margin-top:10px">${r.rescued.length?pals[r.rescued[0]][0]+' 已经上船':'离开花海遗址'}</h1>
 <p style="margin-top:10px">${r.rescued.length?'获救的伙伴会在这次远征中助战。':'没能接走的伙伴会再次发出信号。'}修整恢复 14 点生命。</p>
 <div class="choices">${targets.map((i,j)=>action(icon('pals',i,89)+`<div><h3>${['雾港前哨','逆风峡谷'][j]}</h3><p>${j?'避开陨石，迎战冲锋群':'穿过远程弹幕'}</p><p><b>${pals[i][0]} · ${pals[i][1]}</b></p><div style="border-top:1px solid var(--bd);margin:12px 0;padding-top:12px"><h3 style="color:var(--aqua)">${moves[j][0]}</h3><p>${moves[j][1]}</p></div></div>`,'travel:'+i+':'+j)).join('')}</div>
 ${spread('<p>选择救援路线，同时获得领队变招</p>',`<small>${r.kills} 击破　·　最高 ${r.best} 连破</small>`)}`,964)
}
function forkView(){
 const r=run;
 return dialog(`${labelTop('02　/　最后的返航窗口')}<h1 style="margin-top:12px">现在撤离，还是直面日蚀？</h1>
 <p style="margin:10px 0">继续前进恢复 20 点生命。击败首领，全员回家并多得 2 枚星砂。</p>
 <div class="note">${r.rescued.length?'选择一位伙伴坐进救生舱。挑战失败时，它也能安全回家。':'本次没有接到伙伴。仍可撤离，或挑战首领取得星砂。'}</div>
 <div class="choices">${r.rescued.map((k,j)=>action(icon('pals',k,77)+`<div><h3>${pals[k][0]}</h3><p>${j===r.safe?'救生舱 · 已保护':'随队冒险'}</p></div>`,'safe:'+j,j===r.safe?'on':'')).join('')}</div>
 ${spread(action('全员撤离','leave'),action('挑战蚀日之王'+right,'boss','gold'))}`,810)
}
function endView(){
 const o=result,r=run;
 const caption=o.won?'我们把黎明带回来了':o.leave?'尾迹号，平安返航':o.time?'日蚀吞没了航道':'紧急返航';
 const nums=[[r.kills,'击破'],[r.best,'最高连破'],[r.refunds,'返还招式'],[r.feverBest,'单次爆燃击破'],['+'+o.dust,'星砂']];
 const more=r.rescued.length-o.saved.length;
 return dialog(`${labelTop('远征记录　 /　 '+pets[r.pet].name+'  ×  '+pals[r.pal][0])}
 <h1 style="margin:10px 0">${caption}</h1>
 <div class="stats">${nums.map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
 <div class="note">${row(o.saved.map(i=>icon('pals',i,80)).join('')+`<div><h3>${o.newFaces.length?'新搭档　'+o.newFaces.map(i=>pals[i][0]).join('、'):o.saved.length?'伙伴已经抵达生活舱':'下一次再去接它们'}</h3>
 <p>${more?'未撤出的伙伴会再度求救。':o.newFaces.length?'下次可直接带出战。'+pals[o.newFaces[0]][0]+'说「'+pals[o.newFaces[0]][3]+'」':o.won?'生活舱现在可以制作星图仪。':r.stage===3?'首领扑击后有短暂破绽，此时伤害翻倍。':'晶笼碎开后，靠近伙伴接它上船。'}</p></div>`)}</div>
 <div class="ribbon">${buildList(run)}</div>
 ${spread(row(action('换个搭配','crew')+action('再来一局','again')),action(pathIcon('home')+'回生活舱','home','gold'))}`,877)
}
