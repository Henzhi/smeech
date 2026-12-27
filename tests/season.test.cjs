'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../src/data.js');
const R=require('../src/rules.js');
const P=require('../src/planner.js');
const S=require('../src/search.js');
const V=require('../src/view.js');
const {units,pools,traits}=D;

// Cross-check using a fresh direct count, avoiding both the fast masks and inspect().
function count(board,o){
  const tally={};
  for(const n of new Set(board)){
    const parts=new Set([...units[n].traits,...(o.emblems?.[n]||[])]);
    if(o.pool?.includes(n))parts.add('合奏');
    for(const t of parts)if(!traits[t].unique)tally[t]=(tally[t]||0)+(t==='K/DA'?(o.stars?.[n]||1):1);
  }
  return Object.keys(tally).filter(t=>tally[t]>=traits[t].levels[0]).length;
}
test('all 40 pools give valid boards and smooth early Collab routes',t=>{
  const info={keeps:0,swapTotal:[0,0,0],mostSwaps:0,backups:0,carries:{}};
  for(const [i,pool] of pools.entries()){
    const o={pool};
    const result=P.solve(o);
    assert.equal(result.status,'ok','pool '+(i+1));
    const p=result.plans[0];
    for(const [index,alt] of result.plans.entries()){
      assert.ok(count(alt.board,o)>=9);
      assert.ok(alt.board.length===9 && !alt.board.some(n=>units[n].quest));
      assert.ok(alt.after.includes('史密奇'));
      assert.ok(alt.after.filter(n=>alt.board.includes(n)).length===8);
      const pre=V.planView(o,result,index,9),post=V.planView(o,result,index,10);
      for(const g of pre.gear.filter(g=>['主 C','主坦'].includes(g.role))){
        if(post.board.includes(g.name))assert.deepEqual(post.gear.find(t=>t.role===g.role),g);
      }
      assert.ok(alt.route.every(r=>r.board.length===r.level));
      const gone=new Set();
      for(const step of alt.route){
        assert.ok(step.board.every(n=>!gone.has(n)),'sell and rebuy, pool '+(i+1));
        assert.ok(step.board.every(n=>units[n].minLevel<=step.level));
        step.drop.forEach(n=>gone.add(n));
        assert.ok(step.holders.every(h=>step.board.includes(h.name)));
        assert.equal(step.holders.length,new Set(step.holders.map(h=>h.name)).size);
      }
    }
    for(const row of p.route.slice(0,3)){
      assert.ok(row.board.filter(n=>pool.includes(n)).length>=3,'early Collab pool '+(i+1));
      assert.ok(row.board.every(n=>units[n].cost<=(row.level===6?3:4)));
    }
    if(p.poolNow>=3)info.keeps++;
    if(result.plans.some(a=>a.fives===0))info.backups++;
    p.route.slice(1).forEach((r,j)=>{
      info.swapTotal[j]+=r.drop.length;
      info.mostSwaps=Math.max(info.mostSwaps,r.drop.length);
    });
    const carry=P.gear(p.board,o)[0].name;
    info.carries[carry]=(info.carries[carry]||0)+1;
  }
  t.diagnostic(JSON.stringify(info));
  assert.equal(info.backups,40);
  assert.ok(info.keeps>=36);
  assert.ok(info.swapTotal[2]<=48);
  assert.ok(info.mostSwaps<=2);
});
test('all 40 pools work with strict 3 Collab and no new five-costs',()=>{
  for(const [i,pool] of pools.entries()){
    const o={pool,keep:true,noFive:true};
    const s=P.solve(o);
    assert.equal(s.status,'ok','pool #'+(i+1));
    for(const p of s.plans){
      assert.ok(p.board.filter(n=>pool.includes(n)).length>=3);
      assert.ok(p.board.every(n=>units[n].cost<=4));
      assert.ok(count(p.board,o)>=9);
    }
  }
});
test('5,000 random boards agree on contributed stars, emblems, solo traits and first thresholds',()=>{
  let seed=1902;
  function rand(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);}
  for(let i=0;i<50;i++){
    const o=R.normalize({pool:pools[i%40],stars:{莉莉娅:3,妮蔻:2,阿狸:1+rand(3),梅尔:2},
      emblems:{梅尔:['K/DA','安可','爵士乐'],盖伦:['护卫'],芮尔:['心之钢']}});
    const v=S.prepare(o);
    const table=new Map(v.map(u=>[u.n,u]));
    for(let j=0;j<100;j++){
      const set=new Set();
      while(set.size<9)set.add(v[rand(v.length)].n);
      const board=[...set], c=count(board,{...o,emblems:{梅尔:['K/DA','爵士乐'],盖伦:['护卫'],芮尔:['心之钢']}});
      assert.equal(S.quick(board,table).active,c);
      assert.equal(R.inspect(board,o).active.length,c);
    }
  }
});
