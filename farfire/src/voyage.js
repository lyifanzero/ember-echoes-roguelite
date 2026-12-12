function perkView(){
 return dialog(`<div class="subtitle"><h2>第 ${run.stage} 站完成 · 选择强化</h2><em>已恢复 ${recovery} 点生命　♥ ${run.hp}/${run.max}</em></div>
 <p>本次远征持续生效。${battle.claim?.got?'已带上「'+loot[battle.claim.item][0]+'」。':'这个区域还有没拿到的遗物。'}</p>
 <div class="cards">${perks.map(i=>{
  const [name,positive,price]=skills[i];
  return action(`<div class="art">${icon('gear',[0,5,1,4,3,2,0,3,1,2][i],76)}</div><h3>${name}</h3><strong style="font-size:19px">${positive}</strong><p style="color:#ffa48d">${price}</p>`,'learn:'+i)
 }).join('')}</div>
 <div class="actions">${action('跳过强化 · 修复 12 点生命','skip')}</div>`,1100)
}
function cargoSlots(){
 const r=run;
 if(!r.cargo.length)return `<small>货舱空着，下一站可以去金圈回收遗物。</small>`;
 return `<div class="items">${r.cargo.map((id,i)=>action(icon('relics',id,52)+(i===r.safe?'<small>安全</small>':''),'protect:'+i,i===r.safe?'selected':'',`aria-label="保护${loot[id][0]}"`)).join('')}</div>`
}
const wishes=[
 '月饼想在窗边种一棵真正的植物。','橘子说，回家时想看见一盏亮着的灯。','煤球修好了收音机，还缺一盘能听的磁带。',
 '月饼还没见过流星雨，给它带一点星砂吧。','橘子问，能不能把一小片海带回来？','煤球说，借一支望远镜，说不定就能找到故乡。'
];
function routeView(){
 const r=run;
 const wish=paths.find(i=>!profile.owned.includes(routes[i].c)&&!r.cargo.includes(routes[i].c));
 return page(head('选择着陆点','下一站  /  '+(r.stage+1),`<h3><em>♥ ${r.hp} / ${r.max}</em>　　 Lv.${r.lv}</h3>`)+
 `<p>${wish!=null?'<em>尾迹号来信　</em>'+wishes[routes[wish].c]:'每个区域都有一件家园遗物。局内重复拾取会修复生命。'}　<small>点击区域降落</small></p>
 <div class="cards navcards">${paths.map(i=>{
  const z=routes[i],item=loot[z.c];
  return action(`<span class="stripe" style="--tint:${z.color}"></span><span class="kind" style="color:${z.color}">${z.kind}${i===wish?'　✦ 同伴心愿':''}</span>${picture(smallIcons[i],166,102)}<h2>${z.name}</h2><p>${z.hint}</p><div class="row">${icon('relics',z.c,43)}<em>${item[1]}${profile.owned.includes(z.c)||r.cargo.includes(z.c)?' · 已有':''}</em></div>`,'travel:'+i)
 }).join('')}</div>`+footer(cargoSlots(),`<div style="text-align:right"><small>点选货物放入安全格</small><p>战败后只保留这一件</p></div>`))
}
function forkView(){
 const r=run,final=r.stage===r.len-1;
 return dialog(`<div class="subtitle"><h2>收到尾迹号的返航信号</h2><em>♥ ${r.hp} / ${r.max}</em></div>
 <div class="line">${icon('pets',r.pet+3,114)}<div><h3>「${r.cargo.length?'带回这些，船上就更像家了。':'空着手回来也没关系。'}」</h3><p>${r.cargo.length?'可带回　'+r.cargo.map(i=>loot[i][1]).join('、'):'目前货舱里没有遗物。'}</p></div></div>
 <div class="line">${cargoSlots()}</div>
 <p>${r.cargo.length?'点击一件货物放进安全格。失败时保住 <em>'+loot[r.cargo[r.safe]][1]+'</em>，其余 '+(r.cargo.length-1)+' 件遗失。':'战败后只有安全格内的遗物能带回。'}</p>
 <div class="line">${final?icon('relics',6,74):pathIcon('star')}<div><b>${final?'最后一站 · 余烬看守':'下一段 · 继续搜索'}</b><p>${final?'击破核心可带走全部货物，还能为飞船点亮一颗小太阳。':'下个撤离点在第 '+(r.stage===3?6:10)+' 站。'}</p></div></div>
 <div class="actions">${action(pathIcon('home')+'现在撤离','extract')}${action(final?'挑战看守':'继续远征','deeper','primary')}</div>`,965)
}
function endView(){
 const {win,escaped,saved,found,lost,last}=outcome;
 const p=pets[run.pet],v=win?'余火重燃':escaped?'平安返航':'紧急救援';
 return dialog(`<div class="subtitle"><h1>${v}</h1><span class="kicker">${win?'VICTORY':escaped?'EXTRACTED':'RESCUED'}</span></div>
 <div class="line">${icon('pets',run.pet+3,126)}<div><h3>${win?'余烬看守已沉睡。今晚，尾迹号有了自己的太阳。':escaped?'你带着同伴的牵挂，安全离开了星球。':'尾迹号找到了'+p.name+'。下次再试试吧。'}</h3>
 <p style="margin-top:10px">第 ${run.stage} 站　·　击破 ${run.kills}　·　用时 ${timeText(run.elapsed)}　·　等级 ${run.lv}</p>
 ${!win&&!escaped?`<p style="color:#ffa28b">最后威胁　${last}　　遗失 ${lost} 件货物</p>`:''}</div></div>
 <div style="min-height:136px;padding-top:15px"><div class="row"><b>带回家园</b><small>${found.length?'新发现 '+found.length+' 件，已收入收藏柜':saved.length?'这些物件已在收藏柜中':'这次没有带回遗物。下次试着在金圈停留。'}</small></div>
 <div class="row" style="margin-top:10px">${saved.map(i=>`<div style="text-align:center">${icon('relics',i,55)}<br><small style="font-size:16px;color:${loot[i][4]}">${loot[i][1]}</small></div>`).join('')}</div></div>
 <div class="actions">${action('标题','title')}${action('重新整备','crew')}${action('原搭配再来','again')}${action(pathIcon('home')+'回家看看','home','primary')}</div>`,1056)
}
function homeView(){
 return page(head('','',`<div class="row">${audioBtn()}${back()}</div>`).replace('<h1></h1>','<h2>尾迹号　<em>生活舱</em></h2>')+
 [0,1,2].map(i=>action('','stand:'+i,'homebtn',`style="top:220px;left:${370+i*198}px;width:145px;height:149px" aria-label="布置展位${i+1}"`)).join('')+
 pets.map((p,i)=>action('','stroke:'+i,'homebtn',`id="buddy${i}" aria-label="摸摸${p.name}" style="top:454px;left:${200+330*i}px;width:152px;height:144px"`)).join('')+
 footer(action(pathIcon('bag')+'收藏柜　'+profile.owned.length+' / 7','cabinet'),action(pathIcon('go')+(suspend?'继续远征':'去远征'),suspend?'resumeRun':'crew','primary')),'home clear')
}
function cabinetView(){
 const l=displayItem==null?null:loot[displayItem];
 return dialog(`<div class="subtitle"><h2>尾迹号收藏柜　<small>${profile.owned.length} / 7</small></h2>${sq('x','home','关闭')}</div>
 <div class="items" style="gap:16px">${loot.map((_,i)=>action(icon('relics',i,86),'inspect:'+i,displayItem===i?'selected':'',`aria-label="${loot[i][1]}" style="width:121px;height:111px;${profile.owned.includes(i)?'':'filter:grayscale(1);opacity:.53'}"`)).join('')}</div>
 <div class="line" style="margin:11px 0 19px;height:110px"><div><h3><em>${l[1]}</em>　<small>${l[0]} · ${routes.find(z=>z.c===displayItem).name}</small></h3><p>${profile.owned.includes(displayItem)?l[3]:l[2]+(displayItem===6?'  击破首领取得。':'  在对应区域的金圈回收后，安全返航。')}</p></div></div>
 <p>${profile.owned.includes(displayItem)?'选择要摆放的展位，换下来的物件会放回收藏柜。':'这件物品还没找到。'}</p>
 <div class="actions">${profile.stands.map((x,i)=>action((x!=null?icon('relics',x,42):'＋')+['左边','中间','右边'][i],'place:'+i,i===focusStand?'selected':'',profile.owned.includes(displayItem)?'':'disabled')).join('')}${profile.stands.includes(displayItem)?action('收回柜中','remove'):''}</div>`,1080)
}
