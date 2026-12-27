'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const R=require('../src/rules.js');
const D=require('../src/data.js');
const {units,pools,items}=D;
const P=fs.existsSync(__dirname+'/../src/planner.js')?require('../src/planner.js'):{};
const solve=(o)=>P.solve(o);

function valid(plan,options={}){
  const o=R.normalize(options);
  const b=plan.board;
  assert.ok(R.inspect(b,o).canUnlock,b.join());
  assert.equal(b.length,new Set(b).size);
  assert.equal(R.slots(b),9);
  assert.ok(o.lock.every(n=>b.includes(n)));
  assert.ok(b.every(n=>R.candidates(o).includes(n)));
  if(o.keep) assert.ok(R.inspect(b,o).collab>=3);
  const a=plan.after;
  if(a){
    assert.ok(a.includes('史密奇'));
    assert.equal(new Set(a).size,a.length);
    assert.ok(o.lock.every(n=>a.includes(n)));
    assert.ok(R.slots(a)<=9);
    assert.ok(a.filter(n=>!b.includes(n)).length===1);
  }
  for(const [i,row] of plan.route.entries()){
    assert.equal(row.level,i+6);
    assert.ok(R.slots(row.board)<=row.level);
    if(!o.ban.length) assert.equal(R.slots(row.board),row.level);
    assert.equal(row.board.length,new Set(row.board).size);
    assert.ok(row.board.every(n=>R.candidates(o).includes(n)));
    if(i>0){
      const prior=plan.route[i-1].board;
      assert.deepEqual(row.add,row.board.filter(n=>!prior.includes(n)));
      assert.deepEqual(row.drop,prior.filter(n=>!row.board.includes(n)));
    }
    if(i===0)assert.ok(row.board.every(n=>units[n].cost<=3 || o.have.includes(n)));
  }
  assert.deepEqual(plan.route.at(-1).board,b);
  assert.equal(plan.route.length,4);
}
test('power-first nine, distinct alternatives, one-step swap and tier route',()=>{
  assert.equal(typeof P.solve,'function');
  const s=solve({});
  assert.equal(s.status,'ok');
  assert.ok(s.plans.length>=2);
  assert.equal(s.plans.length,new Set(s.plans.map(p=>[...p.board].sort().join())).size);
  for(const p of s.plans)valid(p);
  const b=s.plans[0].board;
  assert.ok(b.filter(n=>units[n].cost>=4).length>=3);
  assert.ok(b.some(n=>units[n].role.includes('坦克')&&units[n].cost>=4));
  assert.ok(b.some(n=>units[n].range>=3 && units[n].cost>=4));
});
test('changing the pool affects the actual route, optional Collab preservation changes the unlock board',()=>{
  for(const index of [0,2,13,20,31,35,39]){
    const o={pool:pools[index],keep:true};
    const s=solve(o);
    assert.equal(s.status,'ok','pool '+(index+1));
    valid(s.plans[0],o);
    const r=s.plans[0].route;
    assert.ok(R.inspect(r[0].board,o).collab>=3,JSON.stringify(r[0].board));
    assert.ok(r[3].drop.length<=3);
  }
});
test('locks are hard, owned pieces are preferred, bans are global, and quests require confirmation',()=>{
  const o={pool:pools[18],lock:['金克丝','希瓦娜'],have:['加里奥','卢锡安','贾克斯'],ban:['巴德','梅尔'],stars:{金克丝:2,卢锡安:2}};
  const s=solve(o);
  assert.equal(s.status,'ok');
  for(const p of s.plans)valid(p,o);
  assert.ok(s.plans[0].route[0].board.filter(n=>o.have.includes(n)).length>=2);
  assert.ok(!R.candidates({pool:pools[18]}).includes('金克丝'));
  assert.ok(!R.candidates({allow:R.playerNames}).includes('娑娜'));
  assert.ok(!R.candidates({allow:R.playerNames}).includes('史密奇'));
});
test('a full valid lock stays intact even after the unlock',()=>{
  const lock=['俄洛伊','加里奥','卢锡安','悠米','奎桑提','贾克斯','巴德','赛娜','梅尔'];
  const s=solve({lock});
  assert.equal(s.status,'ok');
  assert.equal(s.plans.length,1);
  valid(s.plans[0],{lock});
  assert.equal(s.plans[0].after,null);
});
test('a full invalid lock gives a non-qualifying preview and a real actionable correction',()=>{
  const lock=['俄洛伊','加里奥','卢锡安','悠米','奎桑提','贾克斯','巴德','赛娜','阿狸'];
  const s=solve({lock});
  assert.equal(s.status,'short');
  assert.deepEqual(new Set(s.preview),new Set(lock));
  assert.equal(R.inspect(s.preview).deficit,1);
  assert.ok(s.repair && s.repair.remove.length===1);
  assert.ok(R.inspect(s.repair.board).canUnlock);
  assert.equal(s.plans.length,0);
});
test('budget, unavailable pool members, contradictory forms, 2-slot limit, and no-candidate cases are explicit',()=>{
  const o={pool:pools[30],noFive:true,keep:true};
  const s=solve(o);
  assert.equal(s.status,'ok');
  valid(s.plans[0],o);
  assert.ok(s.plans[0].board.every(n=>units[n].cost<=4));
  assert.notEqual(solve({pool:['提伯斯','金克丝','伊芙琳'],keep:true}).status,'ok');
  assert.notEqual(solve({lock:R.AKALI}).status,'ok');
  assert.notEqual(solve({lock:['纳什男爵',...R.playerNames.slice(0,8)]}).status,'ok');
  assert.notEqual(solve({ban:R.playerNames}).status,'ok');
});
test('emblem holders are retained and same-unit duplicate traits never inflate the total',()=>{
  const o={emblems:{梅尔:['法师','爵士乐','爵士乐'],阿狸:['护卫']}};
  assert.deepEqual(R.attached('梅尔',o),['爵士乐']);
  const s=solve(o);
  assert.equal(s.status,'ok');
  valid(s.plans[0],o);
  assert.ok(s.plans[0].board.includes('梅尔'));
  assert.ok(s.plans[0].board.includes('阿狸'));
});
test('recommendations use present heroes and real equipment, reserve emblem slots, and give Smeech a fight build',()=>{
  assert.equal(typeof P.gear,'function');
  const o={lock:['泽丽','蒙多医生'],emblems:{泽丽:['爵士乐']},stars:{泽丽:2}};
  const plan=solve(o).plans[0];
  for(const b of [plan.board,plan.after]){
    const gear=P.gear(b,o);
    assert.equal(new Set(gear.map(g=>g.name)).size,gear.length);
    assert.ok(gear.length>=2);
    for(const g of gear){
      assert.ok(b.includes(g.name));
      assert.equal(g.items.length+R.attached(g.name,o).length,3);
      assert.ok(g.items.every(n=>items[n].parts.length===2));
    }
    if(b.includes('史密奇'))assert.ok(gear.some(g=>g.name==='史密奇' && g.items.includes('饮血剑')));
  }
  assert.ok(P.gear(plan.board,o).find(g=>g.name==='泽丽').items.includes('无尽之刃'));
});
test('smooth transition favors the actual pool and includes a non-legendary backup',()=>{
  const o={pool:pools[3]};
  const s=solve(o);
  assert.ok(s.plans[0].route[3].drop.length<=2);
  assert.ok(s.plans.some(p=>p.board.every(n=>units[n].cost<5)));
  assert.ok(s.plans[0].route[2].board.every(n=>units[n].cost<5));
});
test('five-costs already owned are allowed while leveling, mandatory ones survive budget backup',()=>{
  const o={pool:pools[31],have:['泽丽'],lock:['泽丽'],noFive:true};
  const s=solve(o);
  valid(s.plans[0],o);
  assert.ok(s.plans.every(p=>p.board.filter(n=>units[n].cost>=5).join()==='泽丽'));
});
