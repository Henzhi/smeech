'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {matches,filterGrid,filterPools,aliases}=require('../src/catalog.js');
const {units,pools}=require('../src/data.js');

test('names, initials, spacing, nicknames, professions and pinyin all find the same card',()=>{
  assert.deepEqual(Object.keys(aliases).sort(),Object.keys(units).sort());
  const checks=[
    ['佛耶戈','fyg'],['金克丝','jks'],['泽丽','zl'],['史密奇','smq'],['蕾欧娜','lon'],
    ['史密奇','鼠鼠'],['泽丽','ze li'],['史密奇','爵士乐'],['阿卡丽·K/DA','akl'],['蕾欧娜','女坦'],
    ['阿利斯塔','alst'],['阿狸','ali'],['希瓦娜','龙女'],['纳什男爵','nsnj'],['娑娜','sn']
  ];
  for(const [name,q] of checks)assert.ok(matches(name,q),name+' / '+q);
  assert.equal(matches('弗拉基米尔','zl'),false);
  assert.equal(filterGrid('info',0,'',[]).length,94);
  assert.ok(!filterGrid('pool',0,'',[]).includes('娑娜'));
});

test('partial grouping, number lookup and known members stay consistent',()=>{
  for(const [i,pool]of pools.entries()){
    assert.deepEqual(filterPools('#'+(i+1)),[i]);
    assert.ok(filterPools(pool.slice(0,2).join(' 、 '),[pool[2]]).includes(i));
  }
  assert.deepEqual(filterPools('不存在的弈子'),[]);
});
