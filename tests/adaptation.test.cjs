'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../src/planner.js');
const R=require('../src/rules.js');
const {units,pools}=require('../src/data.js');

test('no new legendary shopping still allows held five-cost carries',()=>{
  assert.ok(R.candidates({have:['泽丽'],noFive:true}).includes('泽丽'));
  assert.ok(!R.candidates({allow:['莫德凯撒'],noFive:true}).includes('莫德凯撒'));
});

test('the same item set stays on its holder until the holder leaves or the intended target comes',()=>{
  for(const i of [1,4,6,23,32]){
    const opt={pool:pools[i]};
    const p=P.solve(opt).plans[0];
    const targets=P.gear(p.board,opt).slice(0,2);
    for(const [j,row] of p.route.entries()){
      for(const t of targets){
        const holder=row.holders.find(h=>h.target===t.name);
        const holdBack=row.reserve.find(g=>g.name===t.name);
        assert.ok(!!holder!==!!holdBack);
        if(holder){
          assert.ok(row.board.includes(holder.name));
          assert.deepEqual(holder.items,t.items);
          if(row.board.includes(t.name))assert.equal(holder.name,t.name);
        }
        if(!j)continue;
        const prior=p.route[j-1].holders.find(h=>h.target===t.name);
        if(prior && row.board.includes(prior.name) && prior.name!==holder?.name){
          assert.equal(holder?.name,t.name);
          assert.ok(prior.needsRemover);
          assert.ok(row.transfers.find(x=>x.from===prior.name&&x.to===t.name)?.needsRemover);
        }
      }
    }
  }
});

test('owned quest units do not appear on the historical route before their required level',()=>{
  for(const [name,level] of [['洛',8],['金克丝',7],['弗拉基米尔',8],['凯尔',7]]){
    const o={have:[name],lock:[name]};
    const s=P.solve(o);
    assert.equal(s.status,'ok');
    for(const p of s.plans)for(const row of p.route){
      assert.ok(row.level>=level||!row.board.includes(name),row.level+'级不能提前上'+name);
    }
  }
  for(const [n,u] of Object.entries(units)){
    const level=Number(u.quest.match(/^(\d+) 级起/)?.[1]||1);
    assert.equal(u.minLevel,level,n);
  }
});

test('suggested releases preserve most of a difficult locked board and are replayable',()=>{
  const lock='韦鲁斯 卢锡安 约里克 雷克顿 德莱文 崔斯特 贾克斯 泽丽 伊莉丝'.split(' ');
  const answer=P.solve({lock});
  assert.equal(answer.status,'short');
  const r=answer.repair;
  assert.ok(r?.remove.length<=4,JSON.stringify(r));
  const kept=lock.filter(n=>!r.remove.includes(n));
  assert.ok(kept.every(n=>r.board.includes(n)));
  assert.ok(P.customPlan(r.board,{lock:kept}));
  assert.deepEqual(new Set([...kept,...r.add]),new Set(r.board));
});
test('repairs honor emblems and do not exclude required five-costs when shopping is disabled',()=>{
  const o={lock:'韦鲁斯 卢锡安 约里克 雷克顿 德莱文 崔斯特 贾克斯 泽丽 伊莉丝'.split(' '),
    noFive:true,emblems:{泽丽:['护卫']},ban:['梅尔']};
  const s=P.solve(o);
  assert.equal(s.status,'short');
  const r=s.repair;
  assert.ok(r&&!r.remove.includes('泽丽'));
  assert.ok(r.board.includes('泽丽'));
  assert.ok(r.add.every(n=>units[n].cost<5&&n!=='梅尔'));
  assert.ok(P.customPlan(r.board,{...o,lock:o.lock.filter(n=>!r.remove.includes(n))}));
});

test('power search considers strong Collab lines even without the forced setting',()=>{
  for(const idx of [16,27]){
    const pool=pools[idx],strict=P.solve({pool,keep:true});
    const defaultPlan=P.solve({pool}).plans[0];
    const comparison=P.customPlan(strict.plans[0].board,{pool});
    assert.ok(defaultPlan.score>=comparison.score-1e-8,'missed stronger squad, pool '+(idx+1));
  }
});
test('higher breakpoints strengthen a team without inflating the unlock count',()=>{
  const S=require('../src/search.js');
  const o=R.normalize({stars:{阿狸:3,莉莉娅:2}});
  const book=new Map(S.prepare(o).map(v=>[v.n,v]));
  const estimate=b=>S.extraTiers(S.quick(b,book));
  assert.equal(estimate(['梅尔','阿狸']),0);
  assert.equal(estimate(['梅尔','芮尔','阿狸','莉莉娅']),2);
  assert.equal(estimate(['斯维因','希瓦娜','加里奥','瑟提']),1);
  assert.equal(R.inspect(['梅尔','芮尔','阿狸','莉莉娅'],o).active.length,2);
});

test('legal one-card replacements keep the other eight and respect all player conditions',()=>{
  assert.equal(typeof P.replacements,'function');
  const opt={pool:pools[31],lock:['蕾欧娜'],keep:true,ban:['崔斯特']};
  const a=P.solve(opt).plans[0];
  let size=0;
  for(const old of a.board){
    const changes=P.replacements(a.board,old,opt);
    if(old==='蕾欧娜')assert.equal(changes.length,0);
    for(const change of changes){
      const alt=P.customPlan(change.board,opt);
      assert.ok(alt);
      size++;
      assert.equal(alt.board.filter(n=>a.board.includes(n)).length,8);
      assert.ok(!alt.board.includes(old));
      assert.ok(!alt.board.includes('崔斯特'));
      assert.ok(alt.board.includes('蕾欧娜'));
      assert.ok(R.inspect(alt.board,opt).canUnlock);
      assert.ok(R.inspect(alt.board,opt).collab>=3);
      assert.deepEqual(alt.route[3].board,alt.board);
      if(alt.after)assert.ok(alt.after.includes('蕾欧娜'));
    }
  }
  assert.ok(size>0);
  assert.equal(P.customPlan(['史密奇',...a.board.slice(1)],opt),null);
  assert.equal(P.customPlan(a.board,{...opt,ban:[a.board.find(n=>n!=='蕾欧娜')]}),null);
  assert.equal(P.customPlan(a.board.slice(0,6),opt),null);
});
test('strict 3 Collab also keeps it after the one-unit swap if possible',()=>{
  const o={pool:pools[1],keep:true};
  const plans=P.solve(o).plans;
  for(const p of plans)assert.ok(R.inspect(p.after,o).collab>=3);
});
test('default leveling holds a proper ranged bridge without repeated AD equipment swaps',()=>{
  const plan=P.solve().plans[0];
  const carry=P.gear(plan.board)[0];
  const get=r=>r.holders.find(h=>h.target===carry.name)?.name;
  const active=plan.route.filter(r=>get(r)).map(get);
  assert.ok(new Set(active).size<=3,active.join(' → '));
  assert.ok(active.every(n=>units[n].range>=3),active.join(' → '));
});
test('separate forced and impossible input with restricted shops gives useful next steps',()=>{
  const bad=P.solve({lock:['纳什男爵','洛','萨勒芬妮','阿木木','阿利斯塔','厄斐琉斯','崔斯特','迦娜']});
  assert.equal(bad.status,'short');
  assert.ok(bad.repair);
  assert.ok(bad.repair.remove.length>1);
  assert.ok(R.inspect(bad.repair.board).canUnlock);
});
test('no confirmed access to an unselected quest hero in a five-cost alternative',()=>{
  const o={pool:pools[18],keep:true,have:['加里奥','卢锡安']};
  for(const p of P.solve(o).plans){
    for(const n of p.board){
      const opt=P.replacements(p.board,n,o);
      assert.ok(!opt.some(x=>!!units[x.name].quest));
    }
  }
});
