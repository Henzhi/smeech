'use strict';

const {units}=require('./data.js');
const R=require('./rules.js');
const G=require('./loadouts.js');
const S=require('./search.js');
const diff=(a,b)=>a.filter(n=>!b.includes(n));
const key=b=>b.slice().sort().join('|');
const uniqueByBoard=rows=>[...new Map(rows.map(row=>[key(row.board),row])).values()];
const HERO='史密奇';

function context(o){
  const cards=S.prepare(o);
  const byName=new Map([...cards,...S.prepare(o,[HERO])].map(v=>[v.n,v]));
  return {o,cards,byName};
}

// These are relative planning scores. The game supplies neither calibrated win
// probabilities nor the opponent's items, so no percentage is shown to the user.
function value(board,ctx,state){
  const {byName}=ctx;
  const x=state||S.quick(board,byName);
  const jazz=x.jazz<2?0:(x.jazz===2?5.1:8.4)+Math.min(x.active,11)*0.61;
  const presence=Math.min(x.front,4)*2.1 +Math.min(x.tank,2)*2.5 +Math.min(x.ranged,3)*1.4;
  const balance=Math.max(0,3-x.front)*8+Math.max(0,x.front-6)*5+
    Math.max(0,2-x.ranged)*6+(!x.tank?12:0);
  let q=0,held=0,links=0;
  for(const n of board){
    const v=byName.get(n);
    q+=v.q;
    held+=v.held;
    if(v.cost>=4&&n!==HERO) {
      const connected=v.one&x.group;
      links+=connected?1.05: -1.45;
      if(connected&(connected-1))links+=0.6;
    }
  }
  const power=q+x.carry*1.15+x.wall*0.88+presence-balance+jazz+x.active*1.65+S.extraTiers(x)*1.85+
    (x.collab>=5?6.8:x.collab>=3?4.25:0)+Math.min(x.collab,3)*0.42;
  const expensive=x.fives-(board.includes(HERO)?1:0);
  const burden=Math.max(0,expensive-2)*4.7+Math.max(0,expensive-3)*5.5+expensive*0.74;
  return power+held*4.2-burden+links;
}

function swap(board,ctx){
  let best=null;
  for(const n of board){
    if(ctx.o.lock.includes(n))continue;
    const after=board.map(x=>x===n?HERO:x);
    const state=S.quick(after,ctx.byName);
    if(ctx.o.keep && state.collab<3)continue;
    const score=value(after,ctx,state)+(state.jazz>=2?3.2:0)+
      (state.collab>=3?1.25:0)-(R.star(n,ctx.o)-1)*2;
    if(!best || score>best.score)best={after,out:n,score};
  }
  return best;
}
function scoreBoard(board,ctx){
  const pre=value(board,ctx);
  const change=swap(board,ctx);
  const after=change?.after||null, out=change?.out||'';
  const poolNow=board.filter(n=>ctx.o.pool.includes(n)).length;
  const kept=board.filter(n=>ctx.o.have.includes(n)).length;
  const fives=board.filter(n=>units[n].cost>=5&&!ctx.o.have.includes(n)).length;
  // Estimate how many units must leave the 8-board to reach this 9-board.
  // Hold at least three available Collab members before moving to level 9.
  const earlyCollab=ctx.cards.filter(v=>v.collab&&(v.held||v.cost<5)).length;
  const shared=board.filter(n=>ctx.o.pool.includes(n)&&(units[n].cost<5||ctx.o.have.includes(n))).length;
  const misses=earlyCollab>=3?Math.max(0,3-shared):0;
  const forcedDrops=Math.max(0,fives-1,misses);
  const score=pre*0.58+(change?.score??pre)*0.42-Math.max(0,forcedDrops-1)*3.25-
    forcedDrops*0.85-Math.max(0,forcedDrops-2)*2.8;
  return {score,board,after,out,kept,fives,poolNow};
}

function passes(state,keep){
  return state.active>=R.TARGET && (!keep||state.collab>=3);
}

// Polish a few very different seeds by trying every one-unit substitution.
function improve(results,ctx){
  const {cards,byName,o}=ctx;
  const keys=new Set(results.map(r=>key(r.board)));
  const seeds=[];
  for(const row of results){
    if(seeds.every(prev=>diff(prev.board,row.board).length>=2))seeds.push(row);
    if(seeds.length>=6)break;
  }
  for(const {board} of seeds)for(let i=0;i<board.length;i++){
    if(o.lock.includes(board[i]))continue;
    const old=units[board[i]];
    for(const card of cards){
      if(card.slots!==old.slots||board.includes(card.n))continue;
      const b=board.slice();
      b[i]=card.n;
      const state=S.quick(b,byName);
      if(state.ak>1 || !passes(state,o.keep))continue;
      const sig=key(b);
      if(keys.has(sig))continue;
      keys.add(sig);
      results.push(scoreBoard(b,ctx));
    }
  }
  results.sort((a,b)=>b.score-a.score);
}

function choices(results){
  const pick=[results[0]];
  const smooth=r=>r.score+r.kept*4.6-r.fives*3.8+
    (r.poolNow>=3?6.7:r.poolNow*0.75)+r.board.filter(n=>units[n].cost===3).length*0.9;
  const cheap=Math.min(...results.map(r=>r.fives));
  for(let i=1;i<3;i++){
    let best=null,worth=-Infinity;
    for(const r of results){
      const distance=Math.min(...pick.map(x=>diff(r.board,x.board).length));
      if(!distance)continue;
      const merit=(i===1?smooth(r)+(r.fives===cheap?100:0):r.score-0.8*r.fives)+Math.min(distance,4)*(i===1?1.5:2.5);
      if(merit>worth){best=r;worth=merit;}
    }
    if(best)pick.push(best);
  }
  return pick;
}

function stageBoard(ctx,next,level,plan,targets){
  const {o,cards}=ctx;
  const usable=cards.filter(v=>units[v.n].minLevel<=level&&(v.held||v.cost<=(level===6?3:4)));
  const playable=usable.filter(v=>v.collab);
  const limitHigh=level===8?1:level===7?2:6;
  const low=playable.filter(v=>v.held||v.cost<(level===7?4:5)).length;
  const feasible=low+Math.min(limitHigh,playable.length-low)>=3;
  const fit=new Map();
  // Give the levelling search a small incentive to include a temporary
  // same-damage-type holder when a late carry is unavailable at this level.
  const need=targets.filter(g=>g.items.length && !usable.some(v=>v.n===g.name));
  for(const v of usable){
    if(!plan.board.includes(v.n)&&need.some(t=>!G.isTank(t.name)&&compatible(v.n,t,o))){
      const sameRange=need.some(t=>compatible(v.n,t,o)&&G.isRanged(t.name)===G.isRanged(v.n));
      fit.set(v.n,sameRange?(v.cost<=3?4.9:2.3):0.35);
    }
    if(plan.board.includes(v.n)&&!next.includes(v.n))fit.set(v.n,-14);
  }
  const opts={level,width:115,keep:feasible,prefer:next,sticky:o.lock,fit};
  let b=S.beam(usable,opts);
  if(!b.length)b=S.beam(usable,{...opts,keep:false,strict:false});
  let best=-Infinity,chosen=[];
  for(const candidate of b){
    const names=S.materialize(candidate);
    // The next row already has one more slot. Charge only for actual
    // departures, especially a multi-unit pivot while rolling at nine.
    const sales=diff(names,next).length;
    let score=candidate.rank-sales*1.25-Math.max(0,sales-1)*2.8-Math.max(0,sales-2)*8;
    for(const t of targets){
      if(names.includes(t.name))score+=2;
      else if(t.items.length){
        const options=names.filter(n=>compatible(n,t,o));
        if(!options.length)score-=10;
        else{
          const sellable=options.filter(n=>!plan.board.includes(n));
          if(sellable.length)score+=3;
          const matching=options.filter(n=>G.isRanged(n)===G.isRanged(t.name));
          if(!matching.length)score-=6.5;
          else if(matching.some(n=>!plan.board.includes(n)&&units[n].cost<=3))score+=2.8;
          // Prefer a holder present both before and after the next roll-down.
          if(!next.includes(t.name)&&options.some(n=>next.includes(n)))score+=3;
        }
      }
    }
    if(score>best){best=score;chosen=names;}
  }
  return chosen;
}

function compatible(n,t,o){
  if(n===t.name)return true;
  if(R.attached(n,o).length)return false;
  if(G.isTank(t.name))return G.isTank(n);
  return !G.isTank(n)&&G.physical(n)===G.physical(t.name);
}

function planTransfers(rows,targets,o) {
  for(const r of rows){r.holders=[];r.reserve=[];r.transfers=[];}
  for(const t of targets){
    let prev=null;
    for(const [i,r] of rows.entries()){
      const goal=t.name;
      const options=r.board.filter(n=>compatible(n,t,o)&&!r.holders.some(h=>h.name===n)
        && (n===goal||!targets.some(g=>g.name===n)));
      function rank(n){
        if(n===goal)return 1000;
        if(n===prev?.name)return 500;
        const fit=G.build(n).slice(0,4).filter(it=>t.items.includes(it)).length;
        const future=rows.slice(i+1);
        const until=future.findIndex(s=>!s.board.includes(n)||s.board.includes(goal));
        const last=future[until];
        const transfer=last&&!last.board.includes(n);
        return G.quality(n,o)+fit*2.5+(G.isRanged(n)===G.isRanged(goal)?4.5:0)
          + (transfer?10:0) + (transfer&&last.board.includes(goal)?5:0)+Math.max(0,until)*2;
      }
      const holder=options.sort((a,b)=>rank(b)-rank(a))[0];
      if(!holder||!t.items.length){
        r.reserve.push(t);
        prev=null;
        continue;
      }
      if(prev&&prev.name!==holder){
        const needsRemover=r.board.includes(prev.name);
        r.transfers.push({from:prev.name,to:holder,needsRemover});
        if(needsRemover){
          for(let j=i-1;j>=0;j--){
            const earlier=rows[j].holders.find(h=>h.name===prev.name && h.target===goal);
            if(!earlier)break;
            earlier.needsRemover=true;
          }
        }
      }
      prev={name:holder,target:goal,role:t.role,items:t.items,needsRemover:false};
      r.holders.push(prev);
    }
  }
}

function route(plan,ctx){
  const rows=[{level:9,board:plan.board}];
  const targets=G.gear(plan.board,ctx.o).slice(0,2);
  for(let lvl=8;lvl>=6;lvl--)rows.unshift({level:lvl,board:stageBoard(ctx,rows[0].board,lvl,plan,targets)});
  for(const [i,row] of rows.entries()){
    const prior=i?rows[i-1].board:ctx.o.have;
    row.add=diff(row.board,prior);
    row.drop=diff(prior,row.board);
  }
  planTransfers(rows,targets,ctx.o);
  return rows;
}

// Only suggest a release. Never mutate the caller's locks or count its
// hypothetical repaired team as the current solution.
function correction(board,ctx){
  const {o,cards}=ctx;
  const releasable=o.lock.filter(n=>!R.attached(n,o).length);
  if(!releasable.length)return null;
  const targets=S.beam(cards,{width:950,keep:o.keep,releasable});
  let best=null;
  for(const x of targets){
    const b=S.materialize(x),remove=diff(o.lock,b);
    const rep=R.inspect(b,o);
    if(!remove.length||!rep.canUnlock||o.keep&&rep.collab<3)continue;
    const score=value(b,ctx,x);
    if(!best||score>best.score)best={board:b,remove,add:diff(b,board),score};
  }
  return best;
}
function solve(options={}){
  const o=R.normalize(options), ctx=context(o);
  const {cards}=ctx;
  const fail=(reason,preview=o.lock)=>({status:'blocked',plans:[],reason,preview,repair:null});
  if(R.slots(o.lock)>9)return fail('必上弈子超过 9 人口，纳什男爵占两个位置。');
  if(R.AKALI.every(n=>o.lock.includes(n)||o.have.includes(n)||o.allow.includes(n)))return fail('两种阿卡丽互斥，请只保留本局解锁的形态。');
  const open=9-R.slots(o.lock);
  const playable=cards.filter(v=>v.collab).length;
  if(o.keep && playable<3)return fail('可用合奏不足 3 人。请补选本局合奏、确认任务卡可用，或关闭保留合奏。');
  if(o.keep && o.lock.filter(n=>o.pool.includes(n)).length+open<3)
    return fail('必上占用的位置太多，留不出 3 个合奏位置。请减少必上或关闭保留合奏。');
  if(cards.reduce((s,v)=>s+v.slots,0)<9)return fail('候选不足 9 人口，请恢复部分已排除的弈子。');
  const orders=open>=5?[0,2]:[0];
  const rows=orders.flatMap(order=>S.beam(cards,{keep:o.keep,order,width:order?690:960}));
  if(!o.keep && playable>=3 && o.lock.filter(n=>o.pool.includes(n)).length+open>=3){
    // Retain the same Collab search depth as the explicit switch. Its
    // better mid-game lines must also be visible in power-first mode.
    for(const order of orders)rows.push(...S.beam(cards,{keep:true,order,width:order?690:960}));
    rows.push(...S.beam(cards,{keep:true,width:520,order:1}));
  }
  // Independent backup search, not just the next expensive solution in the same frontier.
  if(!o.noFive && open>0){
    const available=cards.filter(v=>v.cost<=4||v.forced||v.held);
    rows.push(...S.beam(available,{keep:o.keep,width:480,order:2}));
  }
  let valid=rows.filter(x=>passes(x,o.keep));
  if(!valid.length){
    const fallback=S.fallback(cards,o.keep);
    if(fallback.best)rows.push(fallback.best);
    valid=fallback.answers;
  }
  if(!valid.length){
    rows.sort((a,b)=>b.active-a.active||b.rank-a.rank);
    if(!rows.length)return fail('现有条件无法排满九级阵容，请检查必上和排除。');
    const preview=S.materialize(rows[0]);
    return {status:'short',reason:'当前条件下未找到达标阵容',plans:[],preview,repair:correction(preview,ctx)};
  }
  let ranked=uniqueByBoard(valid.map(x=>({board:S.materialize(x)}))).map(x=>scoreBoard(x.board,ctx));
  ranked.sort((a,b)=>b.score-a.score);
  if(open>0)improve(ranked,ctx);
  // Verify the fast mask calculation against the full, human-readable count.
  ranked=ranked.filter(row=>{
    const r=R.inspect(row.board,o);
    return r.canUnlock && (!o.keep || r.collab>=3);
  });
  if(!ranked.length)return fail('没有通过羁绊复核的阵容，请调整条件。');
  const plans=choices(ranked);
  for(const p of plans)p.route=route(p,ctx);
  return {status:'ok',plans,preview:null,reason:'',repair:null};
}
function customPlan(board,options={}){
  if(!Array.isArray(board))return null;
  const o=R.normalize(options),ctx=context(o);
  if(board.some(n=>!ctx.byName.has(n)||n===HERO)||!o.lock.every(n=>board.includes(n)))return null;
  const r=R.inspect(board,o);
  if(!r.canUnlock||r.slots!==9||new Set(board).size!==board.length||(o.keep&&r.collab<3))return null;
  const plan=scoreBoard(board.slice(),ctx);
  plan.route=route(plan,ctx);
  plan.custom=true;
  return plan;
}

function replacements(board,old,options={}){
  const o=R.normalize(options);
  if(o.lock.includes(old)||!board.includes(old)||!R.inspect(board,o).canUnlock)return [];
  const ctx=context(o);
  const prior=R.inspect(board,o).active.map(t=>t.name);
  const changes=[];
  for(const v of ctx.cards){
    if(v.slots!==units[old].slots||board.includes(v.n))continue;
    const next=board.map(n=>n===old?v.n:n);
    const report=R.inspect(next,o);
    if(!report.canUnlock||(o.keep&&report.collab<3))continue;
    const after=report.active.map(t=>t.name);
    const {score}=scoreBoard(next,ctx);
    changes.push({name:v.n,board:next,score,gain:diff(after,prior),loss:diff(prior,after),total:after.length});
  }
  return changes.sort((a,b)=>b.score-a.score);
}
module.exports={solve,gear:G.gear,diff,customPlan,replacements};
