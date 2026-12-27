const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const data = fs.existsSync(path.join(root,'src/data.js')) ? require('../src/data.js') : {};
const rules = fs.existsSync(path.join(root,'src/rules.js')) ? require('../src/rules.js') : {};

test('S19 has 94 distinct positive-cost cards, 32 tasks, both Akalis, and the real cost curve',()=>{
  assert.equal(Object.keys(data.units||{}).length,94);
  const units=Object.values(data.units);
  assert.deepEqual([1,2,3,4,5,7].map(c=>units.filter(u=>u.cost===c).length),[15,18,16,22,19,4]);
  assert.equal(units.filter(u=>u.quest).length,32);
  assert.equal(units.filter(u=>u.name.includes('阿卡丽')).length,2);
  assert.equal(data.units['纳什男爵'].slots,2);
  assert.ok(units.every(u=>u.traits.every(t=>data.traits[t])));
  assert.equal(data.traits['R&B'].unique,false);
  assert.equal(data.traits['节奏大师'].unique,true);
  assert.equal(data.traits['心之钢'].unique,false);
  assert.equal(data.traits['电子舞曲'].unique,false);
  assert.ok(data.items['蓝霸符'].parts.every(p=>p==='女神之泪'));
  assert.equal(data.items['蓝霸符'].parts.length,2);
});

test('40 different Collab pools use real season cards, without a pre-unlocked Sona',()=>{
  assert.equal(data.pools?.length,40);
  assert.equal(new Set(data.pools.map(p=>[...p].sort().join())).size,40);
  for(const pool of data.pools) {
    assert.ok(pool.length>=5 && pool.length<=6 && pool.length===new Set(pool).size);
    assert.ok(pool.every(n=>data.units[n]?.cost<=5));
  }
  assert.ok(data.pools[0].includes('提伯斯'));
  assert.ok(data.pools[39].includes('阿狸'));
});

test('all card, trait and item images are available offline',()=>{
  assert.ok(data.units);
  for(const collection of [data.units,data.items,data.traits]){
    for (const e of Object.values(collection)) {
      const f=path.join(root,'assets',e.icon);
      assert.ok(fs.existsSync(f),f);
      assert.equal(fs.readFileSync(f).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    }
  }
});

test('solo traits do not count, shared one-piece traits count and upgraded tiers count once',()=>{
  assert.equal(typeof rules.inspect,'function');
  const report=rules.inspect(['梅尔','芮尔','奎桑提','蕾欧娜','蒙多医生','莉莉娅','凯南']);
  assert.equal(report.active.length,4);
  assert.deepEqual(report.active.map(t=>t.name).sort(),['R&B','心之钢','护卫','经纪人'].sort());
  assert.equal(report.active.find(t=>t.name==='护卫').count,4);
  assert.equal(report.active.find(t=>t.name==='护卫').tier,4);
  assert.ok(report.solo.some(t=>t.name==='唱片大亨'));
});
test('K/DA uses combined stars and a duplicate never counts twice',()=>{
  const names=['蕾欧娜','阿狸','蕾欧娜'];
  assert.equal(rules.inspect(names).active.length,0);
  const r=rules.inspect(names,{stars:{阿狸:2}});
  assert.equal(r.active.length,1);
  assert.equal(r.active[0].name,'K/DA');
  assert.equal(r.active[0].count,3);
  assert.equal(r.slots,2);
});
test('only fielded members of this game contribute, minimum 3',()=>{
  const names=['莉莉娅','芸阿娜','伊泽瑞尔','加里奥','盖伦'];
  const a=rules.inspect(names,{pool:names.slice(0,2)});
  const b=rules.inspect(names,{pool:names});
  assert.equal(b.active.length,a.active.length+1);
  assert.equal(b.active.find(t=>t.name==='合奏').tier,5);
  assert.equal(rules.inspect(names.slice(0,3),{pool:names}).active[0].tier,3);
});
test('a real nine-trait board qualifies only from level 9, Smeech cannot count towards himself',()=>{
  const board=['俄洛伊','加里奥','卢锡安','悠米','奎桑提','贾克斯','巴德','赛娜','梅尔'];
  assert.equal(rules.inspect(board,{level:8}).canUnlock,false);
  assert.equal(rules.inspect(board).active.length,9);
  assert.equal(rules.inspect(board).canUnlock,true);
  assert.equal(rules.inspect([...board.slice(0,8),'史密奇']).canUnlock,false);
  assert.equal(rules.inspect([...board,'阿狸']).canUnlock,false);
});
