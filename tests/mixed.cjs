'use strict';
// Optional, deterministic mixed-constraint stress test.
const assert=require('node:assert/strict');
const P=require('../src/planner.js');
const R=require('../src/rules.js');
const V=require('../src/view.js');
const {pools,units}=require('../src/data.js');
let seed=20261227;
function rand(n){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed/4294967296*n);
}
function sample(i){
  const deck=R.playerNames.filter(n=>R.eligible(n)&&n!==R.AKALI[i%2]);
  const draw=n=>Array.from({length:n},()=>deck.splice(rand(deck.length),1)[0]);
  const lock=draw(rand(10)),have=draw(rand(7)),allow=draw(rand(7)),ban=draw(rand(16));
  const stars=Object.fromEntries(have.map(n=>[n,rand(3)+1])),emblems={};
  if(i%2===0&&lock.length){
    emblems[lock[0]]=Array.from({length:rand(3)+1},()=>R.emblems[rand(R.emblems.length)]);
  }
  return R.normalize({pool:pools[i%40],lock,have,ban,stars,emblems,allow,noFive:i%3===1,keep:i%4===0});
}
const stat={ok:0,blocked:0,short:0,repairs:0,substitutions:0,routes:0};
for(let i=0;i<130;i++){
  const o=sample(i),cards=R.candidates(o);
  const s=P.solve(o);
  const prefix='Sample '+i+' '+JSON.stringify(o);
  stat[s.status]++;
  if(s.repair){
    stat.repairs++;
    const next={...o,lock:o.lock.filter(n=>!s.repair.remove.includes(n))};
    assert.ok(P.customPlan(s.repair.board,next),prefix);
  }
  if(s.status!=='ok'){
    assert.equal(s.plans.length,0,prefix);
    assert.ok(s.reason,prefix);
    continue;
  }
  for(const [idx,p] of s.plans.entries()){
    stat.routes++;
    assert.ok(R.inspect(p.board,o).canUnlock&&R.slots(p.board)===9,prefix);
    for(const board of [p.board,p.after].filter(Boolean)){
      assert.ok(o.lock.every(n=>board.includes(n)),prefix);
      assert.ok(!o.keep||R.inspect(board,o).collab>=3,prefix);
      assert.ok(!o.ban.some(n=>board.includes(n)),prefix);
    }
    const gone=new Set();
    for(const r of p.route){
      assert.ok(r.board.every(n=>cards.includes(n)&&units[n].minLevel<=r.level),prefix);
      assert.equal(R.slots(r.board),r.level,prefix);
      if(r.level>6)r.drop.forEach(n=>gone.add(n));
      assert.ok(!r.board.some(n=>gone.has(n)),prefix);
      const v=V.planView(o,s,idx,r.level);
      for(const h of v.gear){
        assert.ok(r.board.includes(h.name),prefix);
        assert.ok(h.items.length+R.attached(h.name,o).length<=3,prefix);
      }
    }
  }
  const p=s.plans[0];
  for(const n of p.board){
    const alt=P.replacements(p.board,n,o)[0];
    if(!alt)continue;
    assert.ok(!o.lock.includes(n)&&alt.board.every(u=>cards.includes(u)),prefix);
    assert.ok(R.inspect(alt.board,o).canUnlock&&R.slots(alt.board)===9,prefix);
    assert.ok(o.lock.every(u=>alt.board.includes(u)),prefix);
    stat.substitutions++;
  }
}
console.log('130 mixed inputs passed',stat);
