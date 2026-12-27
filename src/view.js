'use strict';
const D=require('./data.js');
const {units,items,traits,pools}=D;
const R=require('./rules.js');
const G=require('./loadouts.js');
const ico=require('./icons.js');
const catalog=require('./catalog.js');
const modes={
  pool:['合奏','music'],lock:['必上','lock'],have:['已有','have'],ban:['排除','ban'],info:['图鉴','book']
};
const colors={1:'#a5b4cd',2:'#36cc95',3:'#52a8ff',4:'#bb8bff',5:'#ffc261',7:'#ff8964'};
let src;
const setup=images=>{src=images;};
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shortName=n=>({'阿卡丽·K/DA':'阿卡丽 K','阿卡丽·真伤':'阿卡丽 真','蒙多医生':'蒙多','纳什男爵':'男爵','弗拉基米尔':'吸血鬼','莫德凯撒':'铁男','厄斐琉斯':'月男','萨勒芬妮':'萨勒芬妮'})[n]||n;
const attr=n=>`data-name="${n}" style="--cost:${colors[units[n].cost]}"`;
const img=(e,alt='')=>`<img src="${src[e.icon]}" alt="${alt}" draggable="false">`;
function face(n,dim=32,extra=''){
  return `<span class="face ${extra}" style="--s:${dim}px;--cost:${colors[units[n].cost]}">${img(units[n])}</span>`;
}
const traitIcon=t=>`<span class="trait-icon">${img(traits[t])}</span>`;
const starIcons=num=>num<=1?'':`<span class="stars">${ico('star',11).repeat(num)}</span>`;
const tags=(o,n)=>['lock','have','ban','pool'].filter(k=>o[k].includes(n)).map(k=>modes[k][0]).join('、');
const toggle=(k,label,on)=>`<button type="button" class="switch" role="switch" aria-checked="${on}" data-toggle="${k}"><span></span>${label}</button>`;

function renderPool(o){
  const match=R.matchPools(o.pool);
  const chosen=!!o.pool.length;
  const exact=match.find(i=>pools[i].length===o.pool.length);
  const cue=exact!=null?`第 ${exact+1} 组`:chosen&&match.length?`匹配 ${match.length} 组`:chosen?'自定义':'';
  return `<div class="section-title">
    <h2>${ico('sound',21)}本局合奏 ${cue?`<button class="count-chip" data-action="choose-pool">${cue}</button>`:''}</h2>
    <button class="subtle pick-pool" data-action="choose-pool">${ico('list',16)}${match.length===1&&exact==null?'补齐组合':'选合奏组合'}${ico('arrow',14)}</button>
  </div>
  <div id="pool-slots" class="${exact!=null&&o.pool.length===5?'complete-five':''}">${Array.from({length:exact!=null?o.pool.length:6},(_,i)=>{
    const n=o.pool[i];
    return n?`<button class="slot filled" data-remove-pool="${n}" aria-label="移除合奏 ${n}" title="移除 ${n}">
      ${face(n,46)}<b>${ico('close',12)}</b><small>${shortName(n)}</small></button>`:
      `<button class="slot empty" data-action="choose-pool" aria-label="选择合奏第 ${i+1} 位">${ico('add',20)}</button>`;
  }).join('')}</div>
  <div class="pool-hint">${!chosen?'点下方弈子标记合奏，也可直接选择整组':exact!=null?
    '本局合奏已选好，场上至少 3 名成员才激活':match.length?`可按已选 ${o.pool.length} 人匹配整组，仅计算已选弈子`:'未匹配预设组合，按手选成员计算'}</div>
  <div class="switch-row">${toggle('keep','保留 3 合奏',o.keep)}${toggle('noFive','不追五费',o.noFive)}</div>
  <div id="quick-open" class="mobile-only">${['pool','lock','have','ban'].map(k=>modeButton(k,o,'open-mode')).join('')}</div>`;
}
function selection(o){
  const all=R.unique([...o.lock,...o.have,...o.ban,...o.allow,...Object.keys(o.stars)]);
  if(!all.length)return '';
  return `<div class="selected panel"><div class="selected-list">${all.map(n=>{
    const key=['lock','have','ban','allow'].find(k=>o[k].includes(n))||'rating';
    const label=[n,tags(o,n),o.allow.includes(n)?'任务已解锁':'',R.star(n,o)>1?R.star(n,o)+' 星':''].filter(Boolean).join(' · ');
    return `<button class="mini-hero ${key}" aria-label="${label}" title="${label}" data-detail="${n}">${face(n,30)}
      ${key==='rating'?'':ico(modes[key]?.[1]||'unlock',12)}${starIcons(R.star(n,o))}</button>`;
  }).join('')}</div><button class="subtle" data-action="manage">管理 ${all.length} ${ico('arrow',14)}</button></div>`;
}
function modeButton(k,o,tag='mode',active=false){
  const ct=o[k]?.length||0;
  return `<button class="mode ${k}" data-${tag}="${k}" aria-pressed="${active}">${ico(modes[k][1],15)}${modes[k][0]}${ct?`<b>${ct}</b>`:''}</button>`;
}
const tabs=(o,mode)=>['pool','lock','have','ban'].map(k=>modeButton(k,o,'mode',mode===k)).join('');
const costs=cost=>[0,1,2,3,4,5,7].map(c=>`<button data-cost="${c}" aria-pressed="${cost===c}" style="--cost:${colors[c]||'var(--mint)'}">${c?`${c}费`:'全部'}</button>`).join('');
function grid(o,mode,cost,q){
  const list=catalog.filterGrid(mode,cost,q,o.pool);
  const html=list.map(n=>{
    const u=units[n];
    const k=[mode,'lock','have','ban','pool'].find(key=>o[key]?.includes(n));
    const task=!!u.quest && !o.allow.includes(n) && !o.lock.includes(n) && !o.have.includes(n);
    const inMode=o[mode]?.includes(n)||false;
    const badge=k?ico(modes[k][1],12):task?ico('lock',11):'';
    const summary=`${n} · ${u.cost} 费 · ${u.traits.join(' / ')}${tags(o,n)?' · '+tags(o,n):''}${task?'\n解锁条件  '+u.quest:''}`;
    return `<button class="card ${k||''} ${task?'quest':''} ${!R.eligible(n)?'special':''}" data-card="${n}" ${attr(n)}
      aria-label="${n}，${u.cost}费，${modes[mode][0]}" aria-pressed="${inMode}" title="${esc(summary)}">
      <span class="card-img">${img(u)}<span class="price">${u.cost}</span>
      ${badge?`<span class="card-badge">${badge}</span>`:''}${starIcons(R.star(n,o))}
      ${R.attached(n,o).length?`<span class="token-dot"></span>`:''}</span>
      <span class="card-name">${shortName(n)}</span></button>`;
  }).join('');
  const missing=mode==='pool'?'没有符合条件的合奏弈子':'没有找到符合条件的弈子';
  return {count:list.length,html:html||`<div class="empty-msg">${ico('search',25)}<p>${missing}</p><button class="btn" data-mode="info">查看全部弈子</button></div>`};
}
const hints={
  pool:'仅列出 40 组中出现的弈子，点选后自动重算',
  lock:'必上会保留至九级，点已选头像可改星级和纹章',
  have:'已有优先用于过渡，允许在后续升级中替换',
  ban:'排除的弈子不会出现在任何一级的阵容里',
  info:'点头像查羁绊、装备和解锁任务'
};
function pickerFoot(mode){return `<div>${ico(mode==='info'?'book':'help',14)}${hints[mode]}</div>`;}

function planView(o,solution,idx,level) {
  const plan=solution.plans[idx]||solution.plans[0];
  const after=level===10&&!!plan?.after;
  const row=plan?.route.find(r=>r.level===level);
  const board=after?plan.after:row?.board||plan?.board||solution.preview||[];
  const report=R.inspect(board,{...o,level:Math.min(level,9)});
  const gear=level<9&&row?row.holders:G.gear(board,o,after?G.gear(plan.board,o):[]);
  return {o,solution,idx,level,plan,after,row,board,report,gear};
}

function placement(view){
  const {board,gear,o}=view;
  const cells=Array(28).fill(null);
  const slot=(n,options)=>{
    const i=options.find(k=>!cells[k])??cells.findIndex(k=>!k);
    if(i>=0)cells[i]=n;
  };
  const role=n=>gear.find(g=>g.name===n)?.role;
  const sorted=board.slice().sort((a,b)=>G.power(b,o)-G.power(a,o));
  const tanks=sorted.filter(G.isTank).sort((a,b)=>(role(b)==='主坦')-(role(a)==='主坦'));
  const melee=sorted.filter(n=>!G.isTank(n)&&G.isFront(n));
  const back=sorted.filter(G.isRanged).sort((a,b)=>(role(b)==='主 C')-(role(a)==='主 C'));
  const wall=tanks.length===1?[3]:tanks.length===2?[4,2]:[3,1,5,2,4,0,6,10];
  for(const n of tanks)slot(n,wall);
  for(const n of melee){
    if(n==='史密奇')slot(n,[11,8,12,7,5]);
    else if(units[n].role.includes('刺客'))slot(n,[7,13,8,12,0,6]);
    else slot(n,[5,1,4,2,8,11,0,6,3,7,13]);
  }
  for(const n of back)slot(n,[27,21,24,22,26,17,19,15,23,25]);
  return cells;
}

function boardHTML(view){
  const {o,gear,report,level,after,solution,plan}=view;
  const good=solution.status==='ok',isReady=level===9&&good&&report.canUnlock;
  const status=after?'已上史密奇':level<9?level+' 级过渡':isReady?'可解锁史密奇':report.deficit?'还差 '+report.deficit+' 个羁绊':'请调整条件';
  const style=after?'post':level<9?'early':isReady?'pass':'fail';
  const cells=placement(view);
  return `<div class="arena">
    <div class="arena-top">
      <div class="outcome ${style}">${face('史密奇',36)}
        <span>${ico(after?'check':level<9?'trail':isReady?'unlock':'lock',16)}${status}</span>
      </div>
      <div class="board-stats"><span title="已用人口">${ico('group',16)}${report.slots}<small>/${Math.min(level,9)}</small></span>
        <span title="按一星基础费用相加">${ico('coin',16)}${report.cost}<small>金币</small></span></div>
    </div>
    <div class="field" aria-label="建议站位，上方为前排">
    ${Array.from({length:4},(_,r)=>`<div class="hex-row row-${r}">${cells.slice(r*7,r*7+7).map(n=>{
      if(!n)return '<span class="hex vacant"></span>';
      const role=gear.find(x=>x.name===n)?.role;
      const lock=o.lock.includes(n),collab=o.pool.includes(n);
      return `<button class="hex piece ${n==='史密奇'?'hero':''}" ${attr(n)} data-detail="${n}" data-star="${R.star(n,o)}"
       aria-label="${n}，${role||units[n].role}，查看弈子" title="${n} · ${units[n].cost} 费 · ${units[n].traits.join(' / ')}">
        <span class="portrait">${img(units[n])}</span>
        ${lock||collab?`<span class="marker">${lock?ico('lock',12):''}${collab?ico('music',12):''}</span>`:''}
        ${role?`<span class="role-tag ${role.includes('坦')?'tank':role.startsWith('副')?'secondary':''}">${role.replace(' ','')}</span>`:''}
        ${starIcons(R.star(n,o))}
        <span class="piece-name">${shortName(n)}</span></button>`;
    }).join('')}</div>`).join('')}</div>
    <div class="arena-foot"><span>${ico('focus',14)}点击弈子调整</span>
      <span class="field-key">${o.pool.length?ico('music',13)+'合奏':''}${o.lock.length?ico('lock',13)+'必上':''}</span>
      <span>${level<9?'先稳血量，留住核心牌':after?'解锁后可拆羁绊':good?'解锁前预留 7 金币':'当前为参考阵容'}</span>
    </div>
  </div>`;
}

function traitHTML(view){
  const {report,level}=view;
  return `<div class="trait-list">
    <div class="trait-title"><button class="subtle" data-action="traits">有效羁绊${ico('arrow',14)}</button>
      <strong class="${report.active.length>=9?'met':''}">${report.active.length}${level===9?'<small> / 9</small>':''}</strong></div>
    <div class="trait-grid">${report.active.map(t=>`<button class="active-trait ${t.name==='合奏'?'ensemble':''}" data-trait="${t.name}" title="${t.name} · ${t.members.join('、')}">
      ${traitIcon(t.name)}<b>${t.count}</b><span class="trait-name">${t.name==='音乐制作人'?'制作人':t.name}</span>
      <span class="trait-faces">${t.members.slice(0,3).map(n=>face(n,21)).join('')}</span>
    </button>`).join('')||'<p class="muted">尚未激活</p>'}</div>
    <button class="trait-more subtle" data-action="traits">查看全部羁绊 ${ico('arrow',14)}</button>
  </div>`;
}

function lineupText(arr,kind){
  return arr.length?`<span class="changes ${kind}" title="${arr.join('、')}"><b>${kind==='gain'?'上':'下'}</b>${arr.map(shortName).join('、')}</span>`:'';
}
function transition(view){
  const {o,level,plan,row,after,report}=view;
  const replacing=plan.after;
  const message=!replacing?'必上或合奏限制了替换位置。解锁后可放宽一项限制，再换入史密奇。':
    `<div class="swap-line"><span>${after?'本轮换人':'解锁后'}</span>${face(plan.out,25)}<b>${shortName(plan.out)}</b>
       ${ico('next',17)}${face('史密奇',25)}<b class="accent">史密奇</b></div>`;
  let hint=message;
  if(level===6)hint=`<span class="step-tip">${report.collab>=3?'三合奏过渡，优先保住连胜':o.pool.length?'先上高星牌稳血，合奏齐三再切':'先用成对羁绊稳血，优先拿主 C 散件'}</span>`;
  else if(level<9)hint=lineupText(row.drop,'lose')+lineupText(row.add,'gain');
  return `<div class="route">
    <div class="steps" role="group" aria-label="过渡与换人">
    ${[6,7,8,9,10].map(n=>`<button data-level="${n}" aria-pressed="${level===n}" ${n===10&&!replacing?'disabled':''}>${n<9?n+'级':n===9?'9级解锁':'上史密奇'}</button>`).join('')}</div>
    <div class="route-info">${hint}</div>
    <button class="subtle path-btn" data-action="route" title="六至九级换人明细">${ico('trail',17)}过渡路线</button>
  </div>`;
}
const equipIcon=(name,size=35)=>`<span class="equip-icon" style="--s:${size}px" title="${labelItem(name)}">${img(items[name],G.label(name))}</span>`;
const labelItem=n=>G.label(n)+(items[n].parts.length?' · '+items[n].parts.map(G.label).join(' + '):'');
function gearHTML(view){
  const {gear,o,level,row}=view;
  const earlier=level<9&&!!row;
  const list=gear;
  return `<section id="gear" class="panel">
  <div class="section-title"><h2>${ico('gear',20)}${earlier?'装备过渡':'出装推荐'}</h2>
    <button class="subtle" data-action="equipment">合成与替换 ${ico('arrow',14)}</button></div>
  <div class="gear-row">${list.map((g,i)=>{
    const tokens=R.attached(g.name,o).map(t=>t+'纹章');
    return `<button class="build-card" data-gear="${i}">
      <span class="carrier">${face(g.name,39)}<span><strong>${shortName(g.name)}</strong>
      <small class="${g.role.includes('坦')?'tint-blue':'tint-gold'}">${earlier&&g.target!==g.name?'转给'+shortName(g.target):g.role}</small></span></span>
      <span class="item-group">${[...tokens,...g.items].slice(0,3).map(it=>`<span class="item-wrap">${equipIcon(it)}<small>${G.short(it)}</small></span>`).join('')}</span>
    </button>`;
  }).join('')}${earlier?transferCard(row,view.plan):''}</div></section>`;
}
function transferCard(row,plan){
  const waits=row.reserve.filter(t=>t.items.length);
  const needs=row.holders.filter(g=>g.needsRemover);
  const next=plan.route[row.level-5];
  let headline='先留下一轮需要的牌',copy=next?.add.map(shortName).join('、')||'先合成主力的核心装备';
  if(needs.length){
    headline='转装需要拆卸器';
    copy=needs.map(h=>shortName(h.name)+' → '+shortName(h.target)).join('、')+'。没有时先留在原卡。';
  }
  if(waits.length){
    headline='先留装备';
    copy=waits.map(t=>shortName(t.name)+'留'+t.items.map(G.short).join('、')).join('。');
  }
  return `<button class="handoff" data-action="route"><b>${ico('swap',15)}${headline}</b><span>${copy}</span></button>`;
}
function failure(view){
  const {solution,report}=view;
  const missing=report.pending.filter(t=>t.next-t.count===1).slice(0,6);
  const fix=solution.repair;
  const pick=view.o.keep&&view.o.pool.length<3;
  const replaced=fix?view.board.filter(n=>!fix.board.includes(n)&&!fix.remove.includes(n)):[];
  return `<div class="problem">${ico('warn',21)}<div><strong>${solution.reason}</strong>
  ${missing.length?`<p>还差 1 点可开　${missing.map(t=>t.name+' '+t.count+'/'+t.next).join(' · ')}</p>`:''}
  ${fix?`<p>可取消必上「${fix.remove.join('、')}」${replaced.length?'，同时下场'+replaced.join('、'):''}，换入${fix.add.join('、')}。</p>`:''}</div>
  <button class="btn" data-action="${fix?'repair':pick?'choose-pool':'manage'}">${fix?'采用调整':pick?'选择合奏':'调整选择'}</button></div>`;
}
function schemeLabel(p,i,o){
  if(p.custom)return '自选换牌';
  if(i===0)return '战力优先';
  if(i===1&&p.board.every(n=>units[n].cost<5||o.lock.includes(n)||o.have.includes(n)))return '平滑备选';
  return i===1?'备选二':'备选三';
}
function result(view){
  const {o,solution,idx,level,plan}=view;
  const specs=solution.plans;
  return `<section class="panel main-panel">
    <div class="result-head">
      <h2>${ico('board',20)}阵容推荐</h2>
      <div class="plan-tabs">${specs.map((p,i)=>`<button class="scheme" data-plan="${i}" aria-pressed="${i===idx}" title="${p.fives?'需找 '+p.fives+' 张高费牌':'不等新五费'}">${schemeLabel(p,i,o)}</button>`).join('')}</div>
      <button class="btn copy" data-action="copy" aria-label="复制阵容" ${!plan?'disabled':''}>${ico('copy',16)}<span>复制阵容</span></button>
    </div>
    ${!plan?failure(view):''}
    <div class="board-layout">${boardHTML(view)}${traitHTML(view)}</div>
    ${plan?transition(view):''}
  </section>
  ${view.board.length?gearHTML(view):''}
  ${plan?`<section id="next-step" class="panel note">${ico('wand',18)}<span>${note(view)}</span>${specs.length>1?
    `<button class="subtle" data-action="compare">方案对比 ${ico('arrow',14)}</button>`:''}</section>`:''}`;
}
function note(view){
  const {o,level,after,plan,row,report}=view;
  if(level<9){
    const next=plan.route[level-5];
    if(report.slots<level)return '可用过渡牌不足，先用其他高星牌补位，或放宽排除条件。';
    return `升 ${level+1} 级前，先留${next.add.join('、')||'高质量前排'}。${next.drop.length?'到牌后再下'+next.drop.join('、')+'。':'现有阵容可以直接保留。'}`;
  }
  if(after){
    const before=R.inspect(plan.board,o);
    const add=report.active.filter(t=>!before.active.some(a=>a.name===t.name));
    return '已换上史密奇，解锁后无需保留 9 羁绊。'+(add.length?'新开'+add.map(t=>t.name).join('、')+'。':'优先把主坦和主 C 升到二星。');
  }
  const last=plan.route[3];
  const need=last.transfers.filter(t=>t.needsRemover).map(t=>shortName(t.from)+' → '+shortName(t.to));
  const fresh=plan.board.filter(n=>units[n].cost>=5&&!o.have.includes(n)&&!o.lock.includes(n));
  const text=o.pool.length&&report.collab<3?'这一步可拆合奏，想继续叠灵光可开启「保留 3 合奏」。':
    need.length?need.join('、')+' 转装需拆卸器，没有时先让原卡穿着。':
    fresh.length?'缺'+fresh.map(shortName).join('、')+'时，可点头像检查单卡替换。':'确认解锁提示后再换人。';
  return `<b>8 → 9 级</b>　${last.drop.length?'下'+last.drop.map(shortName).join('、')+'，':''}补${last.add.map(shortName).join('、')}。${text}`;
}
module.exports={setup,esc,attr,img,face,shortName,traitIcon,starIcons,modes,tags,renderPool,selection,tabs,costs,grid,pickerFoot,
  modeButton,planView,result,equipIcon,labelItem,lineupText,schemeLabel};
