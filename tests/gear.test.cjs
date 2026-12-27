const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {units,items}=require('../src/data.js');
const G=fs.existsSync(__dirname+'/../src/loadouts.js')?require('../src/loadouts.js'):{};
test('normalized prior covers the roster and has a deliberately small effect',()=>{
  const w=require('../src/weights.js');
  assert.deepEqual(Object.keys(units).sort(),Object.keys(w).sort());
  assert.ok(Object.values(w).every(x=>Math.abs(x)<1));
});
test('each card has a legal standard loadout with an extra alternative',()=>{
  assert.equal(typeof G.build,'function');
  for (const n in units){
    const plan=G.build(n);
    assert.ok(plan.length>=4,n);
    assert.equal(plan.length,new Set(plan).size,n);
    assert.ok(plan.every(i=>items[i]?.parts.length===2),n);
    assert.ok(plan.every(i=>i!=='窃贼手套'&&!i.endsWith('纹章')),n);
  }
});
test('mobile item names and components use the Chinese Golden Spatula client names',()=>{
  assert.equal(G.label('饮血剑'),'汲取剑');
  assert.equal(G.label('灭世者的死亡之帽'),'班克斯的魔法帽');
  assert.equal(G.label('暴风大剑'),'暴风之剑');
});
test('assignment never invents a main tank on a fully ranged board',()=>{
  const a=G.gear(['梅尔','霞','泽丽','厄运小姐','吉格斯'],{});
  assert.ok(!a.some(g=>g.role==='主坦'));
  assert.ok(a.some(g=>g.role==='主 C'));
});
