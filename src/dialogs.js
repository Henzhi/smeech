'use strict';
const {units,pools,traits,items}=require('./data.js');
const R=require('./rules.js');
const G=require('./loadouts.js');
const P=require('./planner.js');
const V=require('./view.js');
const ico=require('./icons.js');
const {esc,face,traitIcon,starIcons,shortName,equipIcon}=V;
const {filterPools}=require('./catalog.js');

function frame(title,body,cls=''){
  return `<div class="modal-box ${cls}"><div class="modal-head"><h2 id="modal-title">${title}</h2>
    <button class="icon-btn" data-action="close" aria-label="关闭">${ico('close',21)}</button></div>${body}</div>`;
}
const content=html=>`<div class="modal-body">${html}</div>`;
function poolRows(o,q='',limit=true){
  const indices=filterPools(q,limit?o.pool:[]);
  return `<div class="row-count">${indices.length} 个匹配组合<span>点击一行整组使用</span></div>`+
  (indices.map(i=>`<button class="pool-row ${o.pool.length===pools[i].length&&o.pool.every(n=>pools[i].includes(n))?'chosen':''}" data-pick-pool="${i}">
    <b>#${String(i+1).padStart(2,'0')}</b><span class="pool-team">${pools[i].map(n=>
      `<span class="group-person ${o.pool.includes(n)?'known':''}">${face(n,42)}<span>${shortName(n)}</span></span>`).join('')}</span>${ico('arrow',15)}</button>`).join('')||
    `<div class="empty-msg">没有匹配的组合，可清空筛选或回到弈子池手选。<button class="btn" data-action="all-pools">查看全部</button></div>`);
}
function poolBox(o,limit){
  return frame('选择本局合奏',`<div class="pool-filters">
    <p class="muted">输入已知的弈子，用空格分隔，也可搜索组号。</p>
    <label class="search">${ico('search',17)}<input id="pool-search" type="search" placeholder="例如　莉莉娅 伊泽瑞尔" autocomplete="off" aria-label="搜索合奏组合"></label>
    ${o.pool.length?`<div class="filter-row"><button class="subtle" data-action="filter-pools">${ico(limit?'check':'add',15)}仅看包含已选弈子的组合</button><button class="subtle" data-action="clear-pool">清空合奏</button></div>`:''}
    </div><div id="pool-results" class="modal-body">${poolRows(o,'',limit)}</div>`,'groups-modal');
}
const traitTag=t=>`<span class="trait-label">${traitIcon(t)}${t} <small>${traits[t].unique?'专属':traits[t].levels.join('/')}</small></span>`;
function detail(o,n,view){
  const u=units[n];
  const selectable=R.eligible(n);
  const quest=!!u.quest;
  const access=!!(o.allow.includes(n)||o.have.includes(n)||o.lock.includes(n));
  const tokens=R.attached(n,o);
  const shown=[...u.traits,...(o.pool.includes(n)&&!u.traits.includes('合奏')?['合奏']:[])];
  const build=G.build(n);
  const canSwap=view?.o===o&&view?.level===9&&view.plan&&view.board.includes(n)&&!o.lock.includes(n);
  const swapCount=canSwap?P.replacements(view.board,n,o).length:0;
  const usableTokens=R.emblems.filter(t=>!u.traits.includes(t)&&!tokens.includes(t));
  const blocks=selectable?`<div class="settings-block">
    <div class="choice-label">本局状态 <span>${o.lock.includes(n)?'必上优先于其他偏好':'点击可切换'}</span></div>
    <div class="modes">${['pool','lock','have','ban'].map(k=>
       `<button class="mode ${k}" data-unit-mode="${k}" aria-pressed="${o[k].includes(n)}" ${k==='pool'&&u.cost>5?'disabled':''}>
       ${ico(V.modes[k][1],15)}${V.modes[k][0]}</button>`).join('')}</div>
    <div class="row-set"><b>星级</b><span class="explain">K/DA 以总星级计数</span><div class="star-set">
      ${[1,2,3].map(k=>`<button data-set-star="${k}" aria-pressed="${R.star(n,o)===k}">${k} 星</button>`).join('')}</div></div>
    <div class="row-set"><b>纹章</b><span class="explain">佩戴后自动必上</span>${tokens.length<3?`<select id="emblem" aria-label="选择纹章">
    <option value="">＋ 添加纹章</option>${usableTokens.map(t=>`<option value="${t}">${t}纹章</option>`).join('')}</select>`:'<small>装备已满</small>'}</div>
    ${tokens.length?`<div class="chipline">${tokens.map(t=>`<button data-remove-emblem="${t}" class="tag">${equipIcon(t+'纹章',20)}${t} ${ico('close',14)}</button>`).join('')}</div>`:''}
  </div>`:'';
  const questBox=quest?`<div class="mission">${ico('lock',16)}<span><b>解锁条件</b>　${u.quest}</span>
    ${selectable?`<button class="tiny-btn" data-unit-mode="allow" aria-pressed="${access}" ${o.have.includes(n)||o.lock.includes(n)?'disabled':''}>${access?'已可用':'标为可用'}</button>`:''}</div>`:'';
  return frame('弈子详情',content(`<div class="detail-title">${face(n,68)}
    <div><h3>${n.startsWith('阿卡丽')?n:u.full} <span class="cost-badge" ${V.attr(n)}>${u.cost} 费</span></h3>
    <p>${u.role}　·　${u.slots} 人口　·　${u.range} 格射程</p></div></div>
    <div class="chipline">${shown.map(traitTag).join('')}</div>
    ${canSwap?`<button class="swap-open" data-action="substitutes">${ico('swap',17)}只换这一张 <span>${swapCount?swapCount+' 张可替换':'查找替代方案'}</span> ${ico('arrow',14)}</button>`:''}
    ${questBox}${!selectable?`<p class="muted">${n==='娑娜'?'常规九级解锁阵不提前使用十级才能解锁的娑娜。':'史密奇在解锁后上场，不计入自己的解锁条件。'}</p>`:''}
    ${blocks}
    <h3 class="inner-title">推荐装备</h3>
    <div class="recipe-list">${[...tokens.map(t=>t+'纹章'),...build].slice(0,3).map(recipe).join('')}</div>
    ${n==='史密奇'?'<p class="muted">正面承伤交给主坦，史密奇放在第二排侧翼。优先补续航和防暴毙装备。</p>':''}
    ${n==='巴德'?'<p class="muted">把巴德当输出时，先别给他装备旅者号角。</p>':''}
    <button class="btn primary full" data-action="close">完成</button>`),'detail-modal');
}
function recipe(item){
  const parts=items[item].parts;
  return `<div class="recipe">${equipIcon(item,32)}<b>${G.label(item)}</b>
    <span class="parts">${parts.length?parts.map(n=>`<span>${equipIcon(n,21)}${G.label(n)}</span>`).join('<i>+</i>'):'不可合成'}</span></div>`;
}
function substitutes(view,n){
  const available=P.replacements(view.board,n,view.o);
  return frame('只换这一张',content(`<div class="intro">${face(n,47)}
   <div><h3>换下${n}</h3><p>保留其余 ${view.board.length-1} 张牌，仍满足九级解锁条件。</p></div></div>
   <div class="swap-choices">${available.map(s=>{
     const delta=[s.gain.length?'新开 '+s.gain.join('、'):'',s.loss.length?'失去 '+s.loss.join('、'):''].filter(Boolean).join('　');
     return `<button data-substitute="${s.name}">${face(s.name,40)}
       <span><b>${s.name} <small ${V.attr(s.name)}>${units[s.name].cost}费${view.o.have.includes(s.name)?' · 已有':''}</small></b>
       <span>${delta||'有效羁绊种类不变'}</span></span>
       <strong>${s.total} 羁绊</strong>${ico('arrow',15)}</button>`;
   }).join('')||`<p>保留其他弈子时，没有符合全部要求的单卡替换。可以将${n}排除，重新搭配其余位置。</p>
     <button class="btn primary full" data-action="exclude-focus">排除${n}并重算</button>`}</div>
     ${available.length?'<p class="muted">点一张牌查看新阵容和过渡。调整本局条件时会按新条件重新计算。</p>':''}
     <button class="btn full" data-action="back-detail">返回弈子详情</button>`));
}
function handoffAdvice(view,g){
  if(!g.needsRemover)return '';
  const future=view.plan.route.filter(r=>r.level>view.level);
  const when=future.find(r=>r.transfers.some(t=>t.from===g.name&&t.needsRemover));
  const sale=future.find(r=>!r.board.includes(g.name));
  const hint=sale?`也可以等${g.name}在 ${sale.level} 级下场后再转装。`:'没有时先让原卡穿着，或将散件留在备战席。';
  return `<p class="muted">${when?when.level+' 级':''}交接时${g.name}仍在场，立即转装需要拆卸器。${hint}</p>`;
}
function equipment(view,index=-1){
  const list=view.gear;
  const blocks=list.map((g,i)=>{
    if(index!==-1&&i!==index)return '';
    const name=g.name;
    const goal=g.target||name;
    const emblem=R.attached(name,view.o).map(t=>t+'纹章');
    const alt=G.build(goal).filter(k=>!g.items.includes(k)).slice(0,2);
    return `<div class="equip-section">
      <div class="line">${face(name,34)}<h3>${name}　<small>${g.role}</small></h3>${name!==goal?' → '+goal:''}</div>
      <div class="recipe-list">${[...emblem,...g.items].slice(0,3).map(recipe).join('')}</div>
      ${emblem.length===3?'':`<div class="chipline">备选 ${alt.map(n=>`<span class="tag">${equipIcon(n,21)}${G.label(n)}</span>`).join('')}</div>`}
      ${handoffAdvice(view,g)}
      ${goal==='史密奇'?'<p class="muted">先做汲取剑和血手保命。敌方爆发高时，可把泰坦换成夜之锋刃。</p>':''}
    </div>`;
  }).join('');
  const held=view.level<9&&index===-1?view.row.reserve.filter(t=>t.items.length).map(t=>
    `<div class="equip-section"><div class="line">${face(t.name,34)}<h3>先留给${t.name}</h3></div>
     <p class="muted">本级没有合适的打工牌，先保留这套装备。</p>
     <div class="recipe-list">${t.items.map(recipe).join('')}</div></div>`).join(''):'';
  const prep=index===-1&&view.plan?.after&&!view.after?
    `<button class="reserve-gear" data-detail="史密奇">${face('史密奇',38)}<span><b>给史密奇留装</b>
      <small>${G.build('史密奇').slice(0,3).map(G.label).join('、')}</small></span>${ico('arrow',16)}</button>`:'';
  return frame('装备合成与替换',content(blocks+held+prep+`<p class="muted">先做主 C 和主坦的核心装。准备上史密奇时，先留他的续航装，再考虑其余副 C。</p>`));
}
function compare({o,solution,idx}){
  const rows=solution.plans.map((plan,i)=>{
    const final=plan.route.at(-1);
    const buys=final.add.filter(n=>!o.have.includes(n));
    const spent=R.price(buys);
    const needs=plan.route.flatMap(r=>r.transfers.filter(t=>t.needsRemover));
    const core=G.gear(plan.board,o).filter(g=>g.role==='主 C'||g.role==='主坦');
    const report=R.inspect(plan.board,o);
    const pool=o.pool.length?` · 保留 ${plan.poolNow} 名合奏`:'';
    const moving=needs.length?'需 '+needs.length+' 个拆卸器':'无须拆卸器';
    return `<button class="comparison" data-choose-plan="${i}" aria-pressed="${idx===i}">
      <span class="compare-top"><b>${V.schemeLabel(plan,i,o)}</b><span>${report.active.length} 羁绊${pool}</span>${ico(idx===i?'check':'arrow',16)}</span>
      <span class="compare-core">${core.map(g=>`<span>${face(g.name,28)}${g.role} ${g.name}</span>`).join('')}</span>
      <span class="compare-cost">买牌 ${spent} 金币　换下 ${final.drop.length} 张　${moving}</span>
      <span class="compare-change">${V.lineupText(final.drop,'lose')}${V.lineupText(final.add,'gain')}</span>
    </button>`;
  });
  return frame('方案对比',content(`<p class="muted">点选方案直接看九级站位。换人和买牌按各自的 8 → 9 级路线计算。</p>
    ${rows.join('')}
    <p class="muted">买牌按新增弈子各买一张，扣除已标记的「已有」。不含刷牌、升级、卖牌收入和购买史密奇的 7 金币。拆卸器统计 6 至 9 级主 C 和主坦的装备交接。</p>`));
}
function traitsBox(view,which){
  const {report}=view;
  function block(items,title){
    const selected=items.filter(t=>!which||t.name===which);
    if(!selected.length)return '';
    return `<h3 class="inner-title">${title}</h3>${selected.map(t=>`<div class="trait-block">
      <div class="trait-line">${traitIcon(t.name)}<strong>${t.name}</strong><b>${t.count}${t.name==='K/DA'?' 星':''}</b>
      <small>${traits[t.name].unique?'专属':traits[t.name].levels.join(' / ')}</small></div>
      <div class="chipline">${t.members.map(n=>`<button class="tag" data-detail="${n}">${face(n,24)}${n}${R.attached(n,view.o).includes(t.name)?' · 纹章':''}${t.name==='K/DA'?' '+R.star(n,view.o)+'★':''}</button>`).join('')}</div>
      ${!t.tier?`<div class="muted">还差 ${t.next-t.count} ${t.name==='K/DA'?'星':'名成员'}可激活</div>`:''}
    </div>`).join('')}`;
  }
  return frame('羁绊核对',content(`<p class="summary">已激活 <b>${report.active.length}</b> 种非唯一羁绊。同一羁绊只计一次。</p>`+
    block(report.active,'已计入')+block(report.pending,'未激活')+block(report.solo,'专属羁绊 · 不计入')+
    (which?'<button class="btn full" data-action="traits">查看全部羁绊</button>':'')));
}
function routeBox({o,plan}){
  return frame('六至九级过渡路线',content(`<p class="muted">先凑齐替补再换人。打工牌仍需上场时，转装备需拆卸器。</p>
    ${plan.route.map((r,i)=>{
      const rep=R.inspect(r.board,o);
      const timeline=r.holders.filter(h=>h.name!==h.target).map(h=>`${shortName(h.name)} 带 ${shortName(h.target)} 的${h.role.includes('坦')?'肉装':'输出装'}${h.needsRemover?'（转装需拆卸器）':''}`);
      const next=r.transfers.map(t=>`${shortName(t.from)} → ${shortName(t.to)}${t.needsRemover?'（需拆卸器）':''}`);
      timeline.push(...r.reserve.filter(g=>g.items.length).map(g=>'先留'+shortName(g.name)+'的装备'));
      return `<div class="route-block"><div class="route-title"><b>${r.level} 级${i===3?' · 解锁':''}</b>
        <small>${rep.active.length} 羁绊${rep.collab>=3?'　'+rep.collab+' 合奏':''}</small>
        <button class="subtle" data-link-level="${r.level}">看站位 ${ico('arrow',14)}</button></div>
        <div class="mini-lineup">${r.board.map(n=>`<span title="${n}">${face(n,38)}<small>${shortName(n)}</small></span>`).join('')}</div>
        <div class="route-changes">${i?V.lineupText(r.drop,'lose')+V.lineupText(r.add,'gain'):(rep.collab>=3?'三合奏早开，稳住血量再升人口。':'保留两星和成对羁绊，先稳血量。')}</div>
        ${next.length?`<p class="transfer-text">装备交接　${next.join('，')}</p>`:''}
        ${timeline.length?' <p class="muted">'+timeline.join('，')+'。</p>':''}
      </div>`;
    }).join('')}
    <div class="mission">${face('史密奇',32)}<span>预留 7 金币。${plan.out?'确认解锁后，下一次商店出现史密奇时买入，替换'+plan.out+'。':'没有空位，先调整必上或保留合奏的要求。'}</span></div>`),'route-modal');
}

function manage(o){
  const list=R.unique([...o.lock,...o.have,...o.ban,...o.allow,...Object.keys(o.stars),...o.pool]);
  return frame('管理已选弈子',content(`<p class="muted">点弈子调整星级、纹章与状态。移除会清空该弈子的所有标记。</p>`+
    (list.map(n=>`<div class="manage-row"><button data-detail="${n}">${face(n,37)}<span>${n} ${R.star(n,o)}★<small>${V.tags(o,n)||'已设星级'}${o.allow.includes(n)?' · 已解锁':''} ${R.attached(n,o).join('、')}</small></span></button>
    <button class="subtle" data-clear-unit="${n}">移除 ${ico('close',14)}</button></div>`).join('')||'<p>还没有已选弈子。</p>')+
    `<button class="btn primary full" data-action="close">完成</button>`));
}
const help=()=>frame('使用说明',content(`<div class="intro">${face('史密奇',52)}<div><h3>9 级 · 9 种有效羁绊</h3><p>在游戏里摆出解锁阵，等任务达标后再换人。</p></div></div>
  <div class="prose">
    <h3>先选本局合奏</h3><p>认识一两张牌就可以筛选预设组合，也可直接点选已知成员。只有上场 3 名成员才开合奏，5 名也只算 1 个羁绊。需要全程挂合奏时打开「保留 3 合奏」约束九级解锁阵。</p>
    <h3>标记来牌</h3>
    <p><b>必上</b> 在九级解锁和换入史密奇时都会留下。<b>已有</b> 优先当打工牌，可换下。<b>排除</b> 各级都不会推荐。<b>不追五费</b> 只保留已设为必上或已有的五费及以上弈子。</p>
    <p>某一张没来时，点九级站位图里的非必上弈子，再点「只换这一张」。工具会保留其他位置，列出仍能达标的换人办法。</p>
    <p>点站位图或用「图鉴」调整星级、任务卡和纹章。带小锁的任务卡默认不参与，确认可用、必上或已有后才会推荐。合奏池里的任务卡也遵守此规则。</p>
    <h3>对照解锁</h3>
    <p>非唯一羁绊达到第一档即计入，升档不重复。心之钢和 R&amp;B 可由一张牌启动。K/DA 按不同弈子总星级计算，默认一星。点击羁绊可查每位贡献者。</p>
    <h3>平滑换阵</h3>
    <p>点 6、7、8 级查看当级站位与打工牌。升级前看「过渡路线」留好替补。第一个方案优先战力，第二个优先少追高费。解锁后预留 7 金币，买到史密奇再换人。</p>
    <p>工具只在本地计算，不读取或操控游戏。选择会保存在当前浏览器中。「重置本局」后可短暂撤销。</p>
  </div><button class="btn full" data-action="sources">查看版本、资料与计算说明</button>`));
const sources=()=>frame('资料与计算说明',content(`<div class="prose">
  <h3>金铲铲之战 · S19 棱彩音乐盛典</h3><p>19.2d 版本快照，2026 年 12 月 27 日核对。94 个弈子条目含阿卡丽两种形态，40 组合奏。更新后请以游戏面板为准。</p>
  <h3>推荐排序</h3><p>先筛掉不满足等级、人口、羁绊和必上条件的方案。再对解锁前与替换后的战力、输出及坦度、爵士乐、已持有弈子、需要更换的数量综合排序。星级默认一星，标注后参与评分。</p>
  <p>限量搜索候选，再尝试单卡替换并复核计数。结果是启发式推荐，无法保证全局最优或实际胜率。未找到时仍可能存在其他解法。装备与站位请结合散件、强化符文和对手调整。</p>
  <h3>资料来源</h3>
  <p>外链需联网，日常配阵可离线使用。弈子、羁绊、装备及图标权利归相应权利人所有。本工具为非官方玩家作品。</p>
  ${[
    ['国服 19.2d 更新公告','https://weibo.com/ttarticle/p/show?id=2309405379363272523837'],
    ['腾讯赛季弈子与图鉴数据','https://game.gtimg.cn/images/lol/act/img/tft/js/chess.js'],
    ['腾讯特质数据','https://game.gtimg.cn/images/lol/act/img/tft/js/race.js'],
    ['腾讯职业数据','https://game.gtimg.cn/images/lol/act/img/tft/js/job.js'],
    ['腾讯装备与合成数据','https://game.gtimg.cn/images/lol/act/img/tft/js/equip.js'],
    ['金铲铲大数据 · 弈子统计','https://www.dataj.cc/hero'],
    ['金铲铲阵容库 · 合奏组合','https://jcc.np5.top/tools/s19-odds?topic=ensemble'],
    ['Mobalytics · 40 组合奏交叉核对','https://mobalytics.gg/tft/guides/set-19-collab-combinations'],
    ['Mobalytics · 史密奇与示例阵容','https://mobalytics.gg/tft/guides/set-19-unlock-smeech'],
    ['Mobalytics · 任务弈子','https://mobalytics.gg/tft/guides/set-19-unlockable-champions'],
    ['Riot · 19.2 的 R&B 计数修复','https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-2/']
   ].map(([name,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${name} ${ico('arrow',14)}</a>`).join('')}
</div>`));
module.exports={frame,content,poolBox,poolRows,detail,traitsBox,help,sources,equipment,routeBox,manage,substitutes,compare};
