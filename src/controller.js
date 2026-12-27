'use strict';
const D=require('./data.js');
const P=require('./planner.js');
const R=require('./rules.js');
const G=require('./loadouts.js');
const V=require('./view.js');
const M=require('./dialogs.js');
const ico=require('./icons.js');
const $=selector=>document.querySelector(selector);
const STORE='smeech.cn.s19-19.2d.v1';
const compact=()=>matchMedia('(max-width: 900px)').matches;
const remove=(arr,n)=>arr.filter(x=>x!==n);
const insert=(arr,n)=>arr.includes(n)?arr:[...arr,n];

function start(images,workerSource){
  V.setup(images);
  for(const e of document.querySelectorAll('[data-ico]'))e.outerHTML=ico(e.dataset.ico);
  let o=R.empty(),mode='pool',cost=0,level=9,idx=0;
  let solution=null,view=null,focusName='',limitPools=false,prior=null,toastTimer=0;
  let worker=null,seq=0,kick=0,lastForm='',savedBoard=null;
  let working=false,queued=0;
  const search=$('#search'),modal=$('#dialog'),result=$('#result'),grid=$('#grid');
  try{
    const saved=JSON.parse(localStorage.getItem(STORE)||'null');
    if(saved&&typeof saved==='object'){
      o=R.normalize(saved);
      if(Array.isArray(saved.custom)&&saved.custom.length<=9&&saved.custom.every(n=>typeof n==='string'&&R.eligible(n)))savedBoard=saved.custom;
    }
  }catch{}
  function save(){
    try{localStorage.setItem(STORE,JSON.stringify({...o,custom:savedBoard}));}catch{}
  }
  function toast(text,undo=false){
    clearTimeout(toastTimer);
    const bar=$('#notice');
    if(modal.open){
      let spot=modal.querySelector('.feedback');
      if(!spot){spot=document.createElement('div');spot.className='feedback';modal.append(spot);}
      spot.textContent=text;
      toastTimer=setTimeout(()=>spot.remove(),2800);
      return;
    }
    bar.innerHTML=V.esc(text)+(undo?`<button data-action="undo">${ico('undo',15)}撤销</button>`:'');
    bar.classList.add('show');
    toastTimer=setTimeout(()=>{bar.classList.remove('show');bar.replaceChildren();prior=null;},undo?6800:2800);
  }
  function updateGrid(reset=false){
    const previous=reset?0:grid.scrollTop;
    const out=V.grid(o,mode,cost,search.value.trim());
    grid.innerHTML=out.html;
    grid.scrollTop=previous;
    $('#shown').textContent=out.count+' 张';
    $('#costs').innerHTML=V.costs(cost);
    $('#modes').innerHTML=V.tabs(o,mode);
    $('[data-mode="info"]').setAttribute('aria-pressed',mode==='info');
    $('#picker-foot').innerHTML=V.pickerFoot(mode);
    $('#picker').dataset.mode=mode;
    if(!compact())$('#picker').removeAttribute('inert');
  }
  function filters(reset=false){
    $('#pool').innerHTML=V.renderPool(o);
    $('#selection').innerHTML=V.selection(o);
    updateGrid(reset);
  }
  function render(){
    if(!solution)return;
    if(!solution.plans[idx])idx=0;
    if(!solution.plans.length||level===10&&!solution.plans[idx]?.after)level=9;
    view=V.planView(o,solution,idx,level);
    result.innerHTML=V.result(view);
    result.setAttribute('aria-busy','false');
    $('#live').textContent=solution.status==='ok'?
      `${level===10?'史密奇上场':level+'级'}，${view.report.active.length} 种有效羁绊。${view.board.join('，')}`:solution.reason;
  }
  function computed(id,s){
    if(id!==seq)return;
    solution=s;
    if(savedBoard){
      // A manual lineup may sit outside the bounded automatic search. Check
      // it in full rather than discarding it when automatic search misses.
      if(!applyCustom(savedBoard)){savedBoard=null;save();}
    }
    render();
    if(lastForm==='detail'&&modal.open)refreshModal();
  }
  function applyCustom(board){
    const p=P.customPlan(board,o);
    if(!p)return false;
    if(solution.status!=='ok')solution={status:'ok',plans:[],preview:null,reason:'',repair:null};
    idx=solution.plans.findIndex(z=>z.board.length===board.length&&z.board.every(n=>board.includes(n)));
    if(idx===-1){
      idx=Math.min(solution.plans.length,2);
      solution.plans[idx]=p;
    }
    level=9;savedBoard=board;save();
    return true;
  }
  function useMain(id){
    if(id!==seq)return;
    try{computed(id,P.solve(o));}
    catch(e){
      console.error(e);
      result.innerHTML='<section class="panel problem"><strong>计算未完成</strong><button class="btn" data-action="retry">重新计算</button></section>';
      result.setAttribute('aria-busy','false');
    }
  }
  function createWorker(){
    if(!window.Worker)return;
    try{
      const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
      worker=new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage=e=>{
        const {id,result,error}=e.data;
        working=false;
        // A busy worker only needs the newest pending selection.
        if(queued===seq){dispatch(queued);return;}
        if(id!==seq)return;
        if(error)useMain(id);else computed(id,result);
      };
      worker.onerror=e=>{
        e.preventDefault();worker?.terminate();worker=null;working=false;queued=0;clearTimeout(kick);useMain(seq);
      };
    }catch{worker=null;}
  }
  function dispatch(id){
    if(id!==seq)return;
    if(!worker){useMain(id);return;}
    if(working){queued=id;return;}
    queued=0;working=true;
    worker.postMessage({id,options:o});
  }
  function recalculate(now=false){
    const id=++seq;
    queued=0;
    result.setAttribute('aria-busy','true');
    $('#live').textContent='正在重新配阵';
    if(result.querySelector('.main-panel')&&!result.querySelector('.calculating'))
      result.insertAdjacentHTML('afterbegin','<div class="calculating"><span class="spinner"></span>正在重新配阵…</div>');
    clearTimeout(kick);
    kick=setTimeout(()=>dispatch(id),now?0:65);
  }
  function change(reset=false,custom=null){
    o=R.normalize(o);level=9;idx=0;savedBoard=custom;
    filters(reset);
    save();
    recalculate();
  }
  function show(html,form='',preserve=false){
    const scroll=preserve?$('.modal-body')?.scrollTop:0;
    lastForm=form;
    modal.innerHTML=html;
    if(!modal.open)modal.showModal();
    document.body.classList.add('dialog-open');
    if(scroll&&$('.modal-body'))$('.modal-body').scrollTop=scroll;
  }
  function close(){
    if(modal.open)modal.close();
    document.body.classList.remove('dialog-open');
    lastForm='';
  }
  modal.addEventListener('close',()=>{
    if(!modal.open){
      document.body.classList.remove('dialog-open');
      modal.replaceChildren();lastForm='';
    }
  });
  function detail(n,stay=false){
    focusName=n;
    show(M.detail(o,n,view),'detail',stay);
  }
  function refreshModal(){
    if(lastForm==='detail')detail(focusName,true);
    else if(lastForm==='manage')show(M.manage(o),'manage',true);
  }
  function setMode(k){
    mode=k;search.value='';cost=0;updateGrid(true);
  }
  function openPicker(k=mode){
    if(compact()){
      document.body.classList.add('picking');
      $('#picker-shade').hidden=false;
      $('#picker').removeAttribute('inert');
      $('.app-head').inert=true;
      $('#pool').inert=true;
      $('#selection').inert=true;
      result.inert=true;
      $('.page-foot').inert=true;
    }
    if(k!==mode)setMode(k);
    if(compact())$('#picker [data-action="close-picker"]').focus({preventScroll:true});
  }
  function closePicker(){
    document.body.classList.remove('picking');
    $('#picker-shade').hidden=true;
    for(const sel of ['.app-head','#pool','#selection','#result','.page-foot'])$(sel).inert=false;
    $('#picker').inert=compact();
  }
  matchMedia('(max-width: 900px)').addEventListener('change',closePicker);
  function toggleMark(n,k){
    if(!R.eligible(n)){detail(n);return false;}
    const was=o[k].includes(n),adding=!was;
    if(k==='pool' && adding && (o.pool.length>=6||D.units[n].cost>5)){
      toast('本局最多选择 6 张一至五费合奏弈子');return false;
    }
    if(k==='lock' && adding && R.slots(o.lock)+D.units[n].slots>9){
      toast('必上已超过九人口，请先移除一张');return false;
    }
    if(k==='lock'&&was&&R.attached(n,o).length||k==='ban'&&adding&&R.attached(n,o).length){
      toast('请先在弈子详情中取下纹章');return false;
    }
    if(adding&&['have','lock','allow'].includes(k)&&R.AKALI.includes(n)&&
      R.AKALI.some(x=>x!==n&&(o.have.includes(x)||o.lock.includes(x)||o.allow.includes(x)))){
      toast('本局只能解锁一种阿卡丽形态');return false;
    }
    if(k==='ban'&&adding&&o.lock.includes(n)){
      toast('这张牌已设必上，请先取消必上');return false;
    }
    if(adding&&['have','lock','allow'].includes(k))o.ban=remove(o.ban,n);
    if(adding&&k==='ban'){
      o.have=remove(o.have,n);
      delete o.stars[n];
    }
    o[k]=adding?insert(o[k],n):remove(o[k],n);
    change();return true;
  }
  function clearUnit(n){
    for(const k of ['lock','ban','have','pool','allow'])o[k]=remove(o[k],n);
    delete o.emblems[n];delete o.stars[n];change();
  }
  function pickPool(i){
    const group=D.pools[i];
    if(!group)return;
    o.pool=group.slice();close();closePicker();search.value='';cost=0;change(true);
  }
  function poolResults(){
    $('#pool-results').innerHTML=M.poolRows(o,$('#pool-search').value,limitPools);
    $('#pool-results').scrollTop=0;
  }
  function exportText(){
    const {board,report,plan,level}=view;
    const line=names=>names.map(n=>n+(R.star(n,o)>1?R.star(n,o)+'星':'')).join('、');
    const gear=level<9?view.row.holders:view.gear;
    return [
      '金铲铲 S19 · '+(level===10?'史密奇上场':level===9?'九级解锁':level+'级过渡'),
      o.pool.length?'本局合奏　'+o.pool.join('、'):'',
      '上场　'+line(board),
      '有效羁绊　'+report.active.map(t=>t.count+t.name).join('、'),
      ...gear.map(g=>g.role+' '+g.name+'　'+[...R.attached(g.name,o).map(t=>t+'纹章'),...g.items.map(G.label)].join(' / ')),
      ...board.filter(n=>R.attached(n,o).length).map(n=>n+'　'+R.attached(n,o).map(t=>t+'纹章').join('、')),
      plan.out?'解锁后　'+plan.out+' → 史密奇，预留 7 金币':'',
      ...plan.route.map(r=>r.level+'级　'+line(r.board))
    ].filter(Boolean).join('\n');
  }
  async function copy(){
    const text=exportText();
    try{await navigator.clipboard.writeText(text);toast('已复制阵容、出装与过渡路线');}
    catch{
      show(M.frame('复制阵容',M.content(`<textarea class="copy-text" readonly>${V.esc(text)}</textarea><p class="muted">已选中全部，长按或按 Ctrl+C 复制。</p>`)));
      $('.copy-text').select();
    }
  }
  const actions={
    'substitutes':()=>show(M.substitutes(view,focusName),'substitutes'),
    'back-detail':()=>detail(focusName),
    'exclude-focus':()=>{if(toggleMark(focusName,'ban'))close();},
    'choose-pool':()=>{
      const ids=R.matchPools(o.pool);
      limitPools=!!o.pool.length&&ids.some(i=>D.pools[i].length>o.pool.length)&&!ids.some(i=>D.pools[i].length===o.pool.length);
      show(M.poolBox(o,limitPools),'groups');
    },
    'filter-pools':()=>{
      limitPools=!limitPools;
      const q=$('#pool-search').value;
      show(M.poolBox(o,limitPools),'groups');
      $('#pool-search').value=q;poolResults();
    },
    'all-pools':()=>{limitPools=false;show(M.poolBox(o,false),'groups');},
    'clear-pool':()=>{o.pool=[];o.keep=false;close();change(true);},
    'close-picker':closePicker,close,
    'traits':()=>show(M.traitsBox(view),'traits'),
    'route':()=>show(M.routeBox(view),'route'),
    'equipment':()=>show(M.equipment(view),'equipment'),
    'compare':()=>show(M.compare(view),'compare'),
    'manage':()=>show(M.manage(o),'manage'),
    'help':()=>show(M.help(),'help'),
    'sources':()=>show(M.sources(),'sources'),
    reset:()=>{
      prior=JSON.stringify({...o,custom:savedBoard});
      o=R.empty();mode='pool';cost=0;search.value='';
      close();closePicker();change(true);
      toast('已重置本局选择',true);
    },
    undo:()=>{
      if(!prior)return;
      const previous=JSON.parse(prior);prior=null;
      o=R.normalize(previous);
      change(true,previous.custom);toast('已恢复之前的选择');
    },
    repair:()=>{
      if(!solution?.repair)return;
      prior=JSON.stringify({...o,custom:savedBoard});
      const {remove:out,board}=solution.repair;
      for(const n of out)o.lock=remove(o.lock,n);
      change(false,board);toast('已取消必上　'+out.join('、'),true);
    },
    copy,retry:()=>recalculate(true)
  };
  search.addEventListener('input',()=>updateGrid(true));
  modal.addEventListener('input',e=>{if(e.target.id==='pool-search')poolResults();});
  modal.addEventListener('change',e=>{
    if(e.target.id!=='emblem'||!e.target.value)return;
    const n=focusName,trait=e.target.value;
    if(!o.lock.includes(n)&&!toggleMark(n,'lock')){e.target.value='';return;}
    o.emblems[n]=insert(R.attached(n,o),trait);
    change();refreshModal();
  });
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('button,[data-action]');
    if(!button||button.disabled)return;
    if(result.contains(button)&&result.getAttribute('aria-busy')==='true')return;
    const a=button.dataset;
    if(a.action){actions[a.action]?.();return;}
    if(a.mode)setMode(a.mode);
    else if(a.openMode)openPicker(a.openMode);
    else if(a.cost){cost=+a.cost;updateGrid(true);}
    else if(a.card){
      if(mode==='info'||!R.eligible(a.card))detail(a.card);
      else toggleMark(a.card,mode);
    }
    else if(a.toggle){o[a.toggle]=!o[a.toggle];change();}
    else if(a.pickPool!=null)pickPool(+a.pickPool);
    else if(a.removePool)toggleMark(a.removePool,'pool');
    else if(a.unitMode){if(toggleMark(focusName,a.unitMode))refreshModal();}
    else if(a.setStar){
      if(+a.setStar===1)delete o.stars[focusName];
      else o.stars[focusName]=+a.setStar;
      change();refreshModal();
    }
    else if(a.removeEmblem){o.emblems[focusName]=remove(R.attached(focusName,o),a.removeEmblem);change();refreshModal();}
    else if(a.clearUnit){clearUnit(a.clearUnit);refreshModal();}
    else if(a.detail)detail(a.detail);
    else if(a.trait)show(M.traitsBox(view,a.trait),'traits');
    else if(a.plan!=null||a.choosePlan!=null){
      idx=+(a.plan??a.choosePlan);
      level=9;
      savedBoard=solution.plans[idx].custom?solution.plans[idx].board:null;
      if(a.choosePlan!=null)close();
      save();render();
      if(a.choosePlan!=null&&result.getBoundingClientRect().top<0)result.scrollIntoView({block:'start'});
    }
    else if(a.substitute){
      const board=view.board.map(n=>n===focusName?a.substitute:n);
      if(applyCustom(board)){close();render();toast(focusName+' → '+a.substitute+'，其他弈子已保留');}
    }
    else if(a.level||a.linkLevel){
      level=+(a.level||a.linkLevel);close();render();
      if(compact()&&result.getBoundingClientRect().top<0)result.scrollIntoView({block:'start'});
    }
    else if(a.gear!=null)show(M.equipment(view,+a.gear),'equipment');
  });
  grid.addEventListener('contextmenu',e=>{
    const card=e.target.closest('[data-card]');
    if(!card)return;e.preventDefault();detail(card.dataset.card);
  });
  document.addEventListener('keydown',e=>{
    if(modal.open)return;
    if(e.key==='Escape'&&document.body.classList.contains('picking')){closePicker();return;}
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&document.activeElement!==search){
      e.preventDefault();openPicker();search.focus();search.select();
    }
  });
  function highlight(t){
    const members=view?.report.active.find(x=>x.name===t)?.members;
    for(const el of result.querySelectorAll('.piece')){
      el.classList.toggle('dim',!!members&&!members.includes(el.dataset.name));
      el.classList.toggle('match',!!members&&members.includes(el.dataset.name));
    }
  }
  result.addEventListener('pointerover',e=>{
    const btn=e.target.closest('.active-trait');if(btn&&e.pointerType==='mouse')highlight(btn.dataset.trait);
  });
  result.addEventListener('pointerout',e=>{
    const btn=e.target.closest('.active-trait');
    if(btn&&!btn.contains(e.relatedTarget))highlight('');
  });
  closePicker();filters();createWorker();recalculate(true);
}
module.exports={start};
