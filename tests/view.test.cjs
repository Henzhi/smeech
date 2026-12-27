'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../src/rules.js');
const P=require('../src/planner.js');
const V=require('../src/view.js');
const M=require('../src/dialogs.js');
const {pools,units}=require('../src/data.js');
V.setup({});

test('a known five-member game does not show an empty sixth selection',()=>{
  const o=R.normalize({pool:pools[31]});
  assert.equal(o.pool.length,5);
  assert.doesNotMatch(V.renderPool(o),/slot empty/);
  assert.match(V.renderPool({...o,pool:o.pool.slice(0,2)}),/slot empty/);
});

test('side-by-side options explain the buys, sell-offs, class core, and item moves',()=>{
  const o=R.normalize({pool:pools[31],lock:['蕾欧娜','泽丽']});
  const sol=P.solve(o);
  const view=V.planView(o,sol,0,9);
  assert.match(V.result(view),/data-action="compare"/);
  const html=M.compare(view);
  assert.match(html,/战力优先/);
  for(const [i,plan] of sol.plans.entries()){
    const final=plan.route[3];
    const cost=R.price(final.add.filter(n=>!o.have.includes(n)));
    assert.ok(html.includes('data-choose-plan="'+i+'"'));
    assert.ok(html.includes('买牌 '+cost+' 金币'));
    assert.ok(html.includes('换下 '+final.drop.length+' 张'));
    assert.ok(html.includes('保留 '+plan.poolNow+' 名合奏'));
    assert.ok(html.includes('主 C '+P.gear(plan.board,o)[0].name));
    for(const n of final.add)assert.ok(html.includes(n));
  }
});

test('reserve recommendations and recipes for Smeech are visible before making the swap',()=>{
  const o=R.empty(),s=P.solve(o);
  const pre=V.planView(o,s,0,9);
  assert.match(M.equipment(pre),/给史密奇留装/);
  assert.match(M.equipment(pre),/汲取剑/);
  assert.doesNotMatch(M.equipment(V.planView(o,s,0,10)),/给史密奇留装/);
  assert.ok(pre.plan.after.includes('史密奇'));
  assert.equal(units['史密奇'].cost,7);
});

test('moving Smeech in preserves the equipment and roles of both surviving cores',()=>{
  const o=R.normalize({pool:pools[3]});
  const sol=P.solve(o);
  const before=V.planView(o,sol,0,9);
  const after=V.planView(o,sol,0,10);
  for(const setup of before.gear.slice(0,2)){
    assert.ok(after.board.includes(setup.name));
    assert.deepEqual(after.gear.find(g=>g.role===setup.role),setup);
  }
});
test('intermediate handoff advice identifies both the transfer and natural sale levels',()=>{
  const o=R.normalize({pool:pools[17]});
  const sol=P.solve(o);
  const view=V.planView(o,sol,1,6);
  const html=M.equipment(view);
  assert.ok(html.includes('7 级交接')&&html.includes('8 级下场'));
  assert.ok(!html.includes('九级还在场'));
});
test('a star-only marker cannot claim ownership or quest access',()=>{
  const options=R.normalize({stars:{金克丝:2}});
  const html=V.selection(options);
  assert.ok(!html.includes('已解锁')&&!html.includes('mini-hero have'));
  assert.ok(html.includes('金克丝')&&html.includes('2 星'));
  assert.ok(!R.candidates(options).includes('金克丝'));
});

test('a reserve-only early stage does not suggest unrelated three-item builds',()=>{
  const G=require('../src/loadouts.js');
  const o=R.normalize({lock:['泽丽','蒙多医生'],stars:{泽丽:2,蒙多医生:2},
    emblems:{蒙多医生:['心之钢'],泽丽:['爵士乐']},
    ban:R.playerNames.filter(n=>units[n].cost<=3&&(G.physical(n)||G.isTank(n)))});
  const s=P.solve(o);
  assert.equal(s.status,'ok');
  const view=V.planView(o,s,0,6);
  assert.equal(view.row.holders.length,0);
  assert.equal(view.row.reserve.length,2);
  assert.equal(view.gear.length,0);
  assert.ok(V.result(view).includes('先留装备'));
  const html=M.equipment(view);
  assert.ok(html.includes('泽丽')&&html.includes('蒙多医生'));
  assert.ok(!html.includes('巴德'));
});
